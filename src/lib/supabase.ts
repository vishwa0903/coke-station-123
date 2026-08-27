import { createClient, type User } from '@supabase/supabase-js'
import { projectId, publicAnonKey } from '../../utils/supabase/info'

export type AuthenticatedStudent = {
  id: string
  name: string
  phone: string
}

export const supabase = createClient(
  `https://${projectId}.supabase.co`,
  publicAnonKey,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: 'coke-station-student-session',
    },
  },
)

export function studentFromUser(user: User): AuthenticatedStudent {
  const metadata = user.user_metadata ?? {}
  const phone = String(metadata.phone || user.phone || '').replace(/^\+91/, '')
  return {
    id: user.id,
    name: String(metadata.full_name || metadata.name || `Student ${phone.slice(-4)}`),
    phone,
  }
}
