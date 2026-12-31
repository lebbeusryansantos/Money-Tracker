import { supabase } from './supabase';
import { Expense, SupabaseExpenseRow, expenseToRow, rowToExpense } from './types';

export interface ServiceError extends Error {
  code?: string;
}

export interface ServiceResult<T> {
  data: T | null;
  error: ServiceError | null;
}

function toServiceError(err: unknown): ServiceError {
  if (err instanceof Error) {
    return err as ServiceError;
  }
  if (typeof err === 'object' && err !== null && 'message' in err) {
    const e = new Error(String((err as { message?: unknown }).message || 'Unknown error')) as ServiceError;
    if ('code' in err && (err as { code?: unknown }).code) {
      e.code = String((err as { code?: unknown }).code);
    }
    return e;
  }
  return new Error(String(err));
}

/**
 * Fetch all expenses from Supabase public.expenses without user_id filter
 */
export async function fetchCloudExpenses(): Promise<ServiceResult<Expense[]>> {
  try {
    const { data, error } = await supabase
      .from('expenses')
      .select('*')
      .order('date', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) {
      return { data: null, error: toServiceError(error) };
    }

    const expenses: Expense[] = (data as SupabaseExpenseRow[]).map(rowToExpense);
    return { data: expenses, error: null };
  } catch (err: unknown) {
    return { data: null, error: toServiceError(err) };
  }
}

// Backward-compatible alias
export const fetchUserExpenses = fetchCloudExpenses;

/**
 * Insert a single new expense into Supabase public.expenses
 */
export async function createExpenseInCloud(
  expense: Expense
): Promise<ServiceResult<Expense>> {
  try {
    const row = expenseToRow(expense);
    const { data, error } = await supabase
      .from('expenses')
      .insert(row)
      .select()
      .single();

    if (error) {
      return { data: null, error: toServiceError(error) };
    }

    return { data: rowToExpense(data as SupabaseExpenseRow), error: null };
  } catch (err: unknown) {
    return { data: null, error: toServiceError(err) };
  }
}

/**
 * Update an existing expense in Supabase public.expenses
 */
export async function updateExpenseInCloud(
  expense: Expense
): Promise<ServiceResult<Expense>> {
  try {
    const row = expenseToRow(expense);
    const { data, error } = await supabase
      .from('expenses')
      .update({
        date: row.date,
        description: row.description,
        category: row.category,
        amount: row.amount,
        created_at: row.created_at,
      })
      .eq('id', expense.id)
      .select()
      .single();

    if (error) {
      return { data: null, error: toServiceError(error) };
    }

    return { data: rowToExpense(data as SupabaseExpenseRow), error: null };
  } catch (err: unknown) {
    return { data: null, error: toServiceError(err) };
  }
}

/**
 * Delete an expense from Supabase public.expenses by id
 */
export async function deleteExpenseFromCloud(
  id: string
): Promise<ServiceResult<boolean>> {
  try {
    const { error } = await supabase
      .from('expenses')
      .delete()
      .eq('id', id);

    if (error) {
      return { data: null, error: toServiceError(error) };
    }

    return { data: true, error: null };
  } catch (err: unknown) {
    return { data: null, error: toServiceError(err) };
  }
}

/**
 * Bulk insert expenses (for CSV/JSON import or initial mock data seed)
 */
export async function bulkInsertExpensesInCloud(
  expenses: Expense[]
): Promise<ServiceResult<Expense[]>> {
  try {
    if (expenses.length === 0) {
      return { data: [], error: null };
    }

    const rows = expenses.map((exp) => expenseToRow(exp));

    const { data, error } = await supabase
      .from('expenses')
      .insert(rows)
      .select();

    if (error) {
      return { data: null, error: toServiceError(error) };
    }

    const inserted: Expense[] = (data as SupabaseExpenseRow[]).map(rowToExpense);
    return { data: inserted, error: null };
  } catch (err: unknown) {
    return { data: null, error: toServiceError(err) };
  }
}

/**
 * Wipe all expenses from Supabase public.expenses
 */
export async function clearAllExpensesInCloud(): Promise<ServiceResult<boolean>> {
  try {
    const { error } = await supabase
      .from('expenses')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000');

    if (error) {
      return { data: null, error: toServiceError(error) };
    }

    return { data: true, error: null };
  } catch (err: unknown) {
    return { data: null, error: toServiceError(err) };
  }
}

// Backward-compatible alias
export const clearAllUserExpensesInCloud = clearAllExpensesInCloud;

export interface DailyStatusRecord {
  date: string;
  status: 'no_spend' | 'spent' | string;
  total_spent: number;
  tx_count: number;
  pinged_at: string;
}

/**
 * Fetches the most recent daily keep-alive heartbeat row from public.daily_status.
 */
export async function fetchLatestDailyStatus(): Promise<ServiceResult<DailyStatusRecord | null>> {
  try {
    const { data, error } = await supabase
      .from('daily_status')
      .select('date, status, total_spent, tx_count, pinged_at')
      .order('pinged_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      return { data: null, error: toServiceError(error) };
    }

    return { data: (data as DailyStatusRecord | null) ?? null, error: null };
  } catch (err: unknown) {
    return { data: null, error: toServiceError(err) };
  }
}
