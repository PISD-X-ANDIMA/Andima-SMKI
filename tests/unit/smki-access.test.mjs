import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const IT_DEPARTMENT_ID = '8113ab6f-d5cc-4c94-bbf6-e08047931fab';
const OTHER_DEPARTMENT_ID = '00000000-0000-0000-0000-000000000001';
const DIRECTOR = '0ec333af-8737-413f-adab-841a3067e485';
const GENERAL_DIRECTOR = '4acac2d4-8441-4cd8-bcd3-cf3ce4ca0ee0';
const IT_POSITION = '265c9357-105c-437c-a244-6897122f17c1';
const STAFF_POSITION = '00000000-0000-0000-0000-000000000002';

function load(path, imports) {
  const code = ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exports = {};
  runInNewContext(code, { exports, require: (name) => imports[name] });
  return exports;
}

const destination = load('../../lib/loginDestination.ts', { '@/lib/activity': { IT_DEPARTMENT_ID } });
const reportAccess = load('../../lib/report-access.ts', { 'server-only': {}, '@/lib/loginDestination': destination });

function client(profile) {
  return {
    auth: { getUser: async () => ({ data: { user: { id: 'user' } }, error: null }) },
    from() {
      const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: profile, error: null }) };
      return query;
    },
  };
}

test('akun jabatan MID tidak bisa masuk SMKI, walaupun departemennya IT', () => {
  for (const position of [DIRECTOR, GENERAL_DIRECTOR]) {
    assert.equal(destination.canAccessSmki(position, IT_DEPARTMENT_ID), false);
    assert.equal(destination.canAccessSmki(position, OTHER_DEPARTMENT_ID), false);
  }
});

test('akun IT tetap bisa masuk SMKI', () => {
  assert.equal(destination.canAccessSmki(IT_POSITION, IT_DEPARTMENT_ID), true);
  assert.equal(destination.canAccessSmki(IT_POSITION, OTHER_DEPARTMENT_ID), true);
  assert.equal(destination.canAccessSmki(STAFF_POSITION, IT_DEPARTMENT_ID), true);
});

test('akun di luar IT tidak bisa masuk SMKI', () => {
  assert.equal(destination.canAccessSmki(STAFF_POSITION, OTHER_DEPARTMENT_ID), false);
  assert.equal(destination.canAccessSmki(null, null), false);
});

test('API SMKI menolak akun MID dengan status 403', async () => {
  const check = (profile) => reportAccess.checkReportAccess(client(profile), 'token', 'SMKI');
  assert.equal(await check({ position_id: DIRECTOR, departement_id: IT_DEPARTMENT_ID, is_active: true }), 403);
  assert.equal(await check({ position_id: GENERAL_DIRECTOR, departement_id: OTHER_DEPARTMENT_ID, is_active: true }), 403);
  assert.equal(await check({ position_id: IT_POSITION, departement_id: IT_DEPARTMENT_ID, is_active: true }), 200);
  assert.equal(await check({ position_id: IT_POSITION, departement_id: IT_DEPARTMENT_ID, is_active: false }), 403);
});
