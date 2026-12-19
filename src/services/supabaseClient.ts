import { supabase } from './supabase'

// ============================================
// Supabase Database Client (PostgREST / RPC)
// ============================================

export interface QueryResult<T> {
  data: T | T[] | null
  error: { message: string; code?: string } | null
}

export const db = {
  from<T = Record<string, unknown>>(table: string) {
    return {
      select(columns = '*') {
        return supabase.from(table).select(columns) as any
      },
      insert(data: Partial<T> | Partial<T>[], options?: { returning?: boolean }) {
        const payload = Array.isArray(data) ? data : [data]
        const query = supabase.from(table).insert(payload as any)
        if (options?.returning === false) {
          return query as any
        }
        return query.select() as any
      },
      upsert(data: Partial<T> | Partial<T>[], options?: { returning?: boolean }) {
        const payload = Array.isArray(data) ? data : [data]
        const query = supabase.from(table).upsert(payload as any)
        if (options?.returning === false) {
          return query as any
        }
        return query.select() as any
      },
      update(data: Partial<T>) {
        return supabase.from(table).update(data as any) as any
      },
      delete() {
        return supabase.from(table).delete() as any
      },
    }
  },

  rpc(fnName: string, params?: Record<string, unknown>) {
    return supabase.rpc(fnName, params)
  },

  client: supabase,
}

export default db
