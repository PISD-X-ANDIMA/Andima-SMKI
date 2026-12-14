import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { canAccessSmki, getLoginDestination } from '@/lib/loginDestination';

export async function checkReportAccess(client: SupabaseClient, token: string, system: 'MID' | 'SMKI') {
  const { data: { user }, error } = await client.auth.getUser(token);
  if (error || !user) return 401;

  const { data: profile, error: profileError } = await client
    .from('b2_register')
    .select('position_id, departement_id, is_active')
    .eq('id', user.id)
    .maybeSingle();
  if (profileError) return 503;
  if (!profile || profile.is_active === false) return 403;

  const allowed = system === 'MID'
    ? getLoginDestination(profile.position_id) === '/dashboard'
    : canAccessSmki(profile.position_id, profile.departement_id);
  return allowed ? 200 : 403;
}
