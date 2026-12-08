import React from 'react';
import { redirect } from 'next/navigation';
import { createServerSupabaseClient, isServerSupabaseConfigured } from '@/lib/supabase/server';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import type { Profile } from '@/types/database';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  if (!isServerSupabaseConfigured()) {
    return (
      <DashboardShell profile={null}>
        <div className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <strong>Setup Required:</strong> Supabase credentials are not configured yet. Please add{' '}
          <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
          <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in{' '}
          <code className="font-mono">.env.local</code> to enable database &amp; authentication.
        </div>
        {children}
      </DashboardShell>
    );
  }

  const supabase = createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  return <DashboardShell profile={(profile as Profile) || null}>{children}</DashboardShell>;
}
