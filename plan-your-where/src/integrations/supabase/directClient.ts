/**
 * Direct REST API client that bypasses PostgREST schema cache issues
 * This is a workaround for schema cache problems
 */

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  throw new Error('Missing Supabase credentials');
}

/**
 * Direct REST API call to Supabase
 * Bypasses schema cache by using raw HTTP requests
 */
export async function directQuery<T = any>(
  table: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    body?: any;
    query?: string;
    headers?: Record<string, string>;
  } = {}
): Promise<{ data: T | null; error: any }> {
  const { method = 'GET', body, query, headers = {} } = options;

  try {
    let url = `${SUPABASE_URL}/rest/v1/${table}`;
    if (query) {
      url += `?${query}`;
    }

    const response = await fetch(url, {
      method,
      headers: {
        'apikey': SUPABASE_KEY,
        'Authorization': `Bearer ${SUPABASE_KEY}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=representation',
        ...headers,
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      const errorText = await response.text();
      let error;
      try {
        error = JSON.parse(errorText);
      } catch {
        error = { message: errorText, code: response.status };
      }
      return { data: null, error };
    }

    if (method === 'DELETE' || response.status === 204) {
      return { data: null, error: null };
    }

    const data = await response.json();
    return { data, error: null };
  } catch (error: any) {
    return { data: null, error: { message: error.message, code: 'NETWORK_ERROR' } };
  }
}

/**
 * Insert data directly
 */
export async function directInsert<T = any>(
  table: string,
  data: any
): Promise<{ data: T | null; error: any }> {
  return directQuery<T>(table, {
    method: 'POST',
    body: data,
  });
}

/**
 * Select data directly
 */
export async function directSelect<T = any>(
  table: string,
  select = '*',
  filters?: Record<string, any>
): Promise<{ data: T[] | null; error: any }> {
  let query = `select=${select}`;
  
  if (filters) {
    Object.entries(filters).forEach(([key, value]) => {
      query += `&${key}=eq.${encodeURIComponent(value)}`;
    });
  }

  const result = await directQuery<T[]>(table, { query });
  return result;
}

/**
 * Update data directly
 */
export async function directUpdate<T = any>(
  table: string,
  data: any,
  filters?: Record<string, any>
): Promise<{ data: T | null; error: any }> {
  let query = '';
  if (filters) {
    Object.entries(filters).forEach(([key, value], index) => {
      query += `${index > 0 ? '&' : ''}${key}=eq.${encodeURIComponent(value)}`;
    });
  }

  return directQuery<T>(table, {
    method: 'PATCH',
    body: data,
    query,
  });
}

/**
 * Delete data directly
 */
export async function directDelete(
  table: string,
  filters: Record<string, any>
): Promise<{ error: any }> {
  let query = '';
  Object.entries(filters).forEach(([key, value], index) => {
    query += `${index > 0 ? '&' : ''}${key}=eq.${encodeURIComponent(value)}`;
  });

  const result = await directQuery(table, {
    method: 'DELETE',
    query,
  });

  return { error: result.error };
}

