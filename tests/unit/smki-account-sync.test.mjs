import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const SELF = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';

function loadRoute({ smkiStatus }) {
  const calls = { upserts: [], deletes: 0 };
  const client = {
    auth: { getUser: async () => ({ data: { user: { id: SELF } }, error: null }) },
    from() {
      const query = {
        select: () => query, eq: () => query, delete: () => query,
        maybeSingle: async () => ({ data: { id: SELF, full_name: 'Baru', is_active: true }, error: null }),
      };
      return query;
    },
  };
  const database = {
    $executeRawUnsafe: async (sql, ...values) => { calls.upserts.push(values[0]); },
    $transaction: async () => { calls.deletes++; },
  };
  const imports = {
    '@supabase/supabase-js': { createClient: () => client },
    '@/lib/mid-data-source': { useNeonActivityEvents: true },
    '@/lib/neon': { getNeonDatabase: () => database },
    '@/lib/report-access': { checkReportAccess: async () => smkiStatus },
  };
  const code = ts.transpileModule(readFileSync(new URL('../../app/api/smki/accounts/sync/route.ts', import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exports = {};
  runInNewContext(code, {
    exports, require: (name) => imports[name], Response,
    process: { env: { NEXT_PUBLIC_SUPABASE_URL: 'https://example.test', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'test' } },
  });
  return { route: exports, calls };
}

const request = (method, id) => new Request('http://localhost/api/smki/accounts/sync', {
  method, headers: { authorization: 'Bearer token', 'content-type': 'application/json' }, body: JSON.stringify({ id }),
});

test('akun baru (bukan IT) bisa menyalin akunnya sendiri ke Aiven', async () => {
  const { route, calls } = loadRoute({ smkiStatus: 403 });
  assert.equal((await route.POST(request('POST', SELF))).status, 200);
  assert.deepEqual(calls.upserts, [SELF]);
});

test('akun bukan IT tidak bisa menyalin akun orang lain', async () => {
  const { route, calls } = loadRoute({ smkiStatus: 403 });
  assert.equal((await route.POST(request('POST', OTHER))).status, 403);
  assert.equal(calls.upserts.length, 0);
});

test('hapus akun tetap khusus IT, termasuk untuk akun sendiri', async () => {
  const { route, calls } = loadRoute({ smkiStatus: 403 });
  assert.equal((await route.DELETE(request('DELETE', SELF))).status, 403);
  assert.equal(calls.deletes, 0);
});

test('akun IT tetap bisa menyalin akun lain', async () => {
  const { route, calls } = loadRoute({ smkiStatus: 200 });
  assert.equal((await route.POST(request('POST', OTHER))).status, 200);
  assert.equal(calls.upserts.length, 1);
});
