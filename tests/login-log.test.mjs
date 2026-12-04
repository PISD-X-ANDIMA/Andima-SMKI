import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';

function loadTracking(result) {
  const calls = [];
  const query = {
    select(value) { calls.push(['select', value]); return this; },
    eq(column, value) { calls.push(['eq', column, value]); return this; },
    order(column, options) { calls.push(['order', column, options.ascending]); return this; },
    then(resolve, reject) { return Promise.resolve(result).then(resolve, reject); },
  };
  const client = { from(table) { calls.push(['from', table]); return query; } };
  const source = readFileSync(new URL('../query/tracklog.ts', import.meta.url), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const testModule = { exports: {} };
  const require = createRequire(import.meta.url);
  runInNewContext(code, {
    module: testModule, exports: testModule.exports, console,
    require: (id) => id === '@/lib/supabaseClient' ? { supabase: client } : require(id),
  });
  return { tracking: testModule.exports, calls };
}

test('filters login history in the database and orders newest first', async () => {
  const { tracking, calls } = loadTracking({ data: [{ id: '1' }], error: null });
  const rows = await tracking.fetchLoginLogs('2026-12-04');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, '1');
  assert.deepEqual(calls.filter(([operation]) => operation !== 'select'), [
    ['from', 'b3_log_login'],
    ['eq', 'tanggal', '2026-12-04'],
    ['order', 'tanggal', false],
    ['order', 'waktu_login', false],
  ]);
});

test('does not turn database failures into empty login history', async () => {
  const { tracking } = loadTracking({ data: null, error: { message: 'database unavailable' } });
  await assert.rejects(tracking.fetchLoginLogs(), /Gagal mengambil riwayat login/);
});
