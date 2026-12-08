import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { splitTextIntoChunks } from '@/lib/utils';

const ALLOWED_TYPES = [
  'text/plain',
  'text/markdown',
  'application/pdf',
  'application/json',
  'text/csv',
];

export async function POST(request: Request) {
  try {
    const supabase = createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const courseId = (formData.get('courseId') as string | null) || null;
    const manualText = (formData.get('manualText') as string | null) || '';

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    if (file.size > 15 * 1024 * 1024) {
      return NextResponse.json({ error: 'File size exceeds 15MB limit' }, { status: 400 });
    }

    if (!ALLOWED_TYPES.includes(file.type) && !file.name.endsWith('.md') && !file.name.endsWith('.txt')) {
      return NextResponse.json(
        { error: 'Unsupported file type. Upload PDF, TXT, MD, CSV, or JSON.' },
        { status: 400 }
      );
    }

    const storagePath = `${user.id}/documents/${Date.now()}_${file.name}`;
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    await supabase.storage.from('smartstudy-files').upload(storagePath, buffer, {
      contentType: file.type || 'application/octet-stream',
    });

    let extractedText = manualText.trim();
    if (!extractedText) {
      if (file.type === 'application/pdf') {
        // Extract readable ASCII/UTF-8 text segments from PDF stream fallback
        const raw = buffer.toString('latin1');
        const matches = raw.match(/\(([^()]{3,})\)/g) || [];
        extractedText = matches
          .map((m) => m.slice(1, -1))
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();
      } else {
        extractedText = buffer.toString('utf-8');
      }
    }

    const chunks = splitTextIntoChunks(extractedText || `Uploaded document: ${file.name}`);

    const { data: docRecord, error } = await supabase
      .from('documents')
      .insert({
        user_id: user.id,
        course_id: courseId || null,
        file_name: file.name,
        file_path: storagePath,
        file_size: file.size,
        mime_type: file.type || 'text/plain',
        extracted_text: extractedText,
        chunks,
      })
      .select('*')
      .single();

    if (error) throw error;

    return NextResponse.json({ document: docRecord });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Document upload failed' },
      { status: 500 }
    );
  }
}
