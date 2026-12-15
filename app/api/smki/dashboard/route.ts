import { NextResponse } from 'next/server';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { useNeonActivityReads } from '@/lib/mid-data-source';
import { readNeon } from '@/lib/neon';
import { checkReportAccess } from '@/lib/report-access';

export const runtime = 'nodejs';
const NO_STORE = { 'Cache-Control': 'private, no-store' };
const registeredFields = 'id, employee_id, full_name, email, departement_id, position_id, is_active, created_at';
const candidateFields = 'application_id, generated_user_id, full_name, email, phone_number, position_title, employment_type, employment_type_label';
const candidateFieldsFallback = 'application_id, full_name, email, phone_number, position_title, employment_type, employment_type_label';
type Row = Record<string, unknown>;

// Supabase defines the visible and current rows; an equivalent Neon copy may be used.
function combineRows(current: Row[], mirrored: Row[], key: string, fields: string[]) {
  const byId = new Map(mirrored.map((row) => [String(row[key]), row]));
  return current.map((row) => {
    const copy = byId.get(String(row[key]));
    const equal = copy && fields.every((field) => {
      if (field === 'created_at') return Date.parse(String(row[field])) === Date.parse(String(copy[field]));
      return (row[field] ?? null) === (copy[field] ?? null);
    });
    return equal ? copy : row;
  });
}

function normalizeEmail(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function mapGeneratedUserIdToEmployeeId(registered: Row[], accepted: Row[]): Row[] {
  const byEmail = new Map<string, string>();
  for (const acc of accepted) {
    const email = normalizeEmail(acc.email);
    const genId = typeof acc.generated_user_id === 'string' ? acc.generated_user_id.trim() : '';
    if (email && genId && !byEmail.has(email)) {
      byEmail.set(email, genId);
    }
  }

  return registered.map((row) => {
    const email = normalizeEmail(row.email);
    const mappedId = email ? byEmail.get(email) : undefined;
    return {
      ...row,
      employee_id: mappedId || row.employee_id || null,
    };
  });
}

async function fetchAcceptedWithOptionalGenId(client: SupabaseClient) {
  const primary = await client.from('d2_accepted_employees').select(candidateFields);
  if (!primary.error) return primary;
  return client.from('d2_accepted_employees').select(candidateFieldsFallback);
}

export async function GET(request: Request) {
  const token = request.headers.get('authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!token) return new Response(null, { status: 401, headers: NO_STORE });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return new Response(null, { status: 503, headers: NO_STORE });
  try {
    const client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const status = await checkReportAccess(client, token, 'SMKI');
    if (status !== 200) return new Response(null, { status, headers: NO_STORE });
    if (useNeonActivityReads) {
      const raw = await readNeon(async (tx) => ({
        registered: await tx.$queryRaw<Row[]>`
          SELECT id, employee_id, full_name, email, departement_id, position_id, is_active, created_at::text
          FROM public.b2_register ORDER BY created_at DESC NULLS LAST
        `,
        accepted: await tx.$queryRaw<Row[]>`
          SELECT application_id, generated_user_id, full_name, email, phone_number, position_title, employment_type::text, employment_type_label
          FROM public.d2_accepted_employees
        `.catch(() => tx.$queryRaw<Row[]>`
          SELECT application_id, full_name, email, phone_number, position_title, employment_type::text, employment_type_label
          FROM public.d2_accepted_employees
        `),
      }));
      return NextResponse.json({
        registered: mapGeneratedUserIdToEmployeeId(raw.registered, raw.accepted),
        accepted: raw.accepted,
      }, { headers: NO_STORE });
    }
    const [registered, accepted] = await Promise.all([
      client.from('b2_register').select(registeredFields).order('created_at', { ascending: false }),
      fetchAcceptedWithOptionalGenId(client),
    ]);
    if (registered.error || accepted.error) throw new Error('Gagal membaca sumber data SMKI.');
    const [neonRegistered, neonAccepted] = await Promise.all([
      readNeon((tx) => tx.$queryRaw<Row[]>`
        SELECT id, employee_id, full_name, email, departement_id, position_id, is_active, created_at::text
        FROM public.b2_register ORDER BY created_at DESC NULLS LAST
      `).catch(() => []),
      readNeon((tx) => tx.$queryRaw<Row[]>`
        SELECT application_id, generated_user_id, full_name, email, phone_number, position_title, employment_type::text, employment_type_label
        FROM public.d2_accepted_employees
      `.catch(() => tx.$queryRaw<Row[]>`
        SELECT application_id, full_name, email, phone_number, position_title, employment_type::text, employment_type_label
        FROM public.d2_accepted_employees
      `)).catch(() => []),
    ]);
    const mergedRegistered = combineRows(registered.data as Row[], neonRegistered, 'id', registeredFields.split(', '));
    const mergedAccepted = combineRows(accepted.data as Row[], neonAccepted, 'application_id', candidateFieldsFallback.split(', '));
    return NextResponse.json({
      registered: mapGeneratedUserIdToEmployeeId(mergedRegistered, mergedAccepted),
      accepted: mergedAccepted,
    }, { headers: NO_STORE });
  } catch (error) {
    console.error('Gagal membaca dashboard SMKI:', error);
    return NextResponse.json({ error: 'Gagal mengambil data dashboard SMKI.' }, { status: 503, headers: NO_STORE });
  }
}