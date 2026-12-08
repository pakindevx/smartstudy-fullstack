import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export async function POST() {
  try {
    const supabase = createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const sampleCourses = [
      {
        user_id: user.id,
        course_code: 'CS101',
        course_name: 'Introduction to Programming',
        instructor: 'Dr. Alan Turing',
        credit: 3,
        semester: '1',
        academic_year: '2026',
        room: 'ENG-101',
        color: '#6366F1',
        current_grade: 'A',
        score_percentage: 91,
        is_sample: true,
      },
      {
        user_id: user.id,
        course_code: 'CS202',
        course_name: 'Database Systems',
        instructor: 'Dr. Edgar Codd',
        credit: 3,
        semester: '1',
        academic_year: '2026',
        room: 'IT-304',
        color: '#8B5CF6',
        current_grade: 'A-',
        score_percentage: 87,
        is_sample: true,
      },
      {
        user_id: user.id,
        course_code: 'CS205',
        course_name: 'Web Development',
        instructor: 'Prof. Tim Berners',
        credit: 3,
        semester: '1',
        academic_year: '2026',
        room: 'LAB-202',
        color: '#10B981',
        current_grade: 'A',
        score_percentage: 93,
        is_sample: true,
      },
      {
        user_id: user.id,
        course_code: 'CS310',
        course_name: 'Computer Networks',
        instructor: 'Dr. Vint Cerf',
        credit: 3,
        semester: '1',
        academic_year: '2026',
        room: 'IT-401',
        color: '#0EA5E9',
        current_grade: 'B+',
        score_percentage: 84,
        is_sample: true,
      },
      {
        user_id: user.id,
        course_code: 'MA102',
        course_name: 'Mathematics',
        instructor: 'Prof. Emmy Noether',
        credit: 3,
        semester: '1',
        academic_year: '2026',
        room: 'SCI-210',
        color: '#F59E0B',
        current_grade: 'B+',
        score_percentage: 82,
        is_sample: true,
      },
      {
        user_id: user.id,
        course_code: 'IT100',
        course_name: 'Information Technology',
        instructor: 'Dr. Grace Hopper',
        credit: 3,
        semester: '1',
        academic_year: '2026',
        room: 'IT-105',
        color: '#EC4899',
        current_grade: 'A',
        score_percentage: 90,
        is_sample: true,
      },
    ];

    const { data: insertedCourses, error: cErr } = await supabase
      .from('courses')
      .insert(sampleCourses)
      .select('*');

    if (cErr) throw cErr;

    const byCode = Object.fromEntries((insertedCourses || []).map((c) => [c.course_code, c.id]));

    await supabase.from('schedules').insert([
      {
        user_id: user.id,
        course_id: byCode['CS101'],
        day_of_week: 'Monday',
        start_time: '09:00',
        end_time: '11:00',
        room: 'ENG-101',
      },
      {
        user_id: user.id,
        course_id: byCode['CS202'],
        day_of_week: 'Tuesday',
        start_time: '13:00',
        end_time: '15:00',
        room: 'IT-304',
      },
      {
        user_id: user.id,
        course_id: byCode['CS205'],
        day_of_week: 'Wednesday',
        start_time: '10:00',
        end_time: '12:00',
        room: 'LAB-202',
      },
    ]);

    const now = Date.now();
    await supabase.from('assignments').insert([
      {
        user_id: user.id,
        course_id: byCode['CS101'],
        title: 'Programming Lab',
        description: 'Implement object-oriented classes and unit tests.',
        due_date: new Date(now + 2 * 86400000).toISOString(),
        priority: 'High',
        status: 'In Progress',
        is_sample: true,
      },
      {
        user_id: user.id,
        course_id: byCode['CS202'],
        title: 'Database Project',
        description: 'Design ER diagram and normalized 3NF schema.',
        due_date: new Date(now + 5 * 86400000).toISOString(),
        priority: 'High',
        status: 'To Do',
        is_sample: true,
      },
      {
        user_id: user.id,
        course_id: byCode['CS205'],
        title: 'Web Design Report',
        description: 'Document responsive UI accessibility audit.',
        due_date: new Date(now + 7 * 86400000).toISOString(),
        priority: 'Medium',
        status: 'To Do',
        is_sample: true,
      },
    ]);

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Seed failed' },
      { status: 500 }
    );
  }
}
