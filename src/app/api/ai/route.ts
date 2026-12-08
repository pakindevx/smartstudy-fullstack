import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { aiRequestSchema } from '@/lib/validations';
import { retrieveTopChunks } from '@/lib/utils';

// Simple in-memory rate limit per user (20 requests / minute)
const rateMap = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(userId: string): boolean {
  const now = Date.now();
  const entry = rateMap.get(userId);
  if (!entry || entry.resetAt < now) {
    rateMap.set(userId, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 20) return false;
  entry.count += 1;
  return true;
}

export async function POST(request: Request) {
  try {
    const supabase = createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!checkRateLimit(user.id)) {
      return NextResponse.json(
        { error: 'Rate limit exceeded. Please wait a minute before sending more AI requests.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = aiRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || 'Invalid request payload' },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey.includes('your-gemini-api-key')) {
      return NextResponse.json(
        {
          error:
            'AI API Key is not configured on the server. Please add GEMINI_API_KEY in .env.local to activate SmartStudy AI.',
        },
        { status: 503 }
      );
    }

    const { mode, prompt, conversationId, courseId, documentId, difficulty, questionCount } =
      parsed.data;

    let docContext = '';
    if (documentId) {
      const { data: doc } = await supabase
        .from('documents')
        .select('file_name, extracted_text, chunks')
        .eq('id', documentId)
        .eq('user_id', user.id)
        .single();

      if (doc) {
        const chunks = Array.isArray(doc.chunks) ? doc.chunks : [];
        const relevant = retrieveTopChunks(chunks, prompt, 4);
        if (relevant.length > 0) {
          docContext = relevant
            .map((c) => `[Source: ${doc.file_name} — Section ${c.index}]
${c.content}`)
.join('\n\n');
        } else if (doc.extracted_text) {
          docContext = `[Source: ${doc.file_name}]
${doc.extracted_text.slice(0, 6000)}`;
        }
      }
    }

    const systemPrompts: Record<string, string> = {
      tutor:
        'You are SmartStudy AI Tutor, a clear, encouraging university teaching assistant. Explain concepts step-by-step with concrete examples and formatting in Markdown.',
      summarizer:
        'You are SmartStudy AI Summarizer. Produce a structured academic summary with: 1) Executive Summary, 2) Key Points, 3) Important Concepts & Definitions, and 4) Study Takeaways.',
      quiz: `You are SmartStudy AI Quiz Generator. Generate ${questionCount} ${difficulty}-difficulty practice questions based on the user input. Return STRICT valid JSON only with structure: {"title":"...","questions":[{"question_type":"multiple_choice","question_text":"...","options":["A","B","C","D"],"correct_answer":"...","explanation":"..."}]}`,
      flashcards: `You are SmartStudy AI Flashcard Generator. Generate ${questionCount} active-recall flashcards based on the user input. Return STRICT valid JSON only with structure: {"deck_title":"...","cards":[{"question":"...","answer":"..."}]}`,
      planner:
        'You are SmartStudy AI Study Planner. Build a realistic, prioritized university study schedule broken down by day and time blocks. Recommend specific study techniques.',
      doc_qa:
        'You are SmartStudy AI Document Q&A Assistant. Answer strictly using the provided document excerpts when possible. Clearly distinguish between facts found in the document (citing [Source: filename — Section X]) and general background knowledge. Never fabricate citations. If the document does not contain enough information, state so clearly.',
    };

    const fullUserPrompt = docContext
      ? `DOCUMENT EXCERPTS:
${docContext}

USER QUESTION / REQUEST:
${prompt}`
      : prompt;

    const model = process.env.AI_MODEL || 'gemini-2.5-flash';
    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompts[mode] }] },
          contents: [{ role: 'user', parts: [{ text: fullUserPrompt }] }],
          generationConfig:
            mode === 'quiz' || mode === 'flashcards'
              ? { responseMimeType: 'application/json', temperature: 0.4 }
              : { temperature: 0.6 },
        }),
      }
    );

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      return NextResponse.json(
        { error: `AI provider returned ${geminiRes.status}: ${errText.slice(0, 200)}` },
        { status: 502 }
      );
    }

    const geminiJson = await geminiRes.json();
    const replyText: string =
      geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text || 'No response generated.';

    // Persist conversation & messages
    let activeConvId = conversationId || null;
    if (!activeConvId) {
      const { data: conv } = await supabase
        .from('ai_conversations')
        .insert({
          user_id: user.id,
          title: prompt.slice(0, 60),
          mode,
          course_id: courseId || null,
          document_id: documentId || null,
        })
        .select('id')
        .single();
      activeConvId = conv?.id || null;
    }

    if (activeConvId) {
      await supabase.from('ai_messages').insert([
        {
          conversation_id: activeConvId,
          user_id: user.id,
          role: 'user',
          content: prompt,
        },
        {
          conversation_id: activeConvId,
          user_id: user.id,
          role: 'assistant',
          content: replyText,
          metadata: { mode },
        },
      ]);
    }

    return NextResponse.json({
      reply: replyText,
      conversationId: activeConvId,
      mode,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal AI server error' },
      { status: 500 }
    );
  }
}
