import { connection, NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getManilaYesterdayDateISO } from '@/lib/dateUtils';
import { roundCurrency } from '@/lib/utils';

export async function GET(request: NextRequest) {
  // Next.js 16 replacement for `export const dynamic = 'force-dynamic'` under `cacheComponents: true`
  await connection();
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = request.headers.get('authorization');
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
    }
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.json(
      { ok: false, error: 'Missing Supabase environment variables' },
      { status: 500 }
    );
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  const date = getManilaYesterdayDateISO();

  const { data: expenseRows, error: fetchError } = await supabase
    .from('expenses')
    .select('amount')
    .eq('date', date);

  if (fetchError) {
    return NextResponse.json(
      { ok: false, error: `Failed to query expenses: ${fetchError.message}` },
      { status: 500 }
    );
  }

  const tx_count = expenseRows?.length ?? 0;
  const total_spent = roundCurrency(
    (expenseRows ?? []).reduce((sum, row) => sum + Number(row.amount || 0), 0)
  );
  const status = tx_count === 0 ? 'no_spend' : 'spent';
  const pinged_at = new Date().toISOString();

  const { error: upsertError } = await supabase
    .from('daily_status')
    .upsert(
      {
        date,
        status,
        total_spent,
        tx_count,
        pinged_at,
      },
      { onConflict: 'date' }
    );

  if (upsertError) {
    return NextResponse.json(
      { ok: false, error: `Failed to upsert daily_status: ${upsertError.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      date,
      status,
      total_spent,
      tx_count,
      pinged_at,
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
      },
    }
  );
}
