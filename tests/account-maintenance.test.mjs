import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const source = readFileSync(new URL('../app/dashboard/page.tsx', import.meta.url), 'utf8');
const ast = ts.createSourceFile('page.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
let handler;
function visit(node) {
  if (ts.isVariableDeclaration(node) && node.name.getText(ast) === 'handleConfirmToggleStatus') handler = node.initializer.getText(ast);
  ts.forEachChild(node, visit);
}
visit(ast);
assert.ok(handler);
const code = ts.transpileModule(`const run = ${handler};`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;

async function attempt(result) {
  const state = { employees: [{ id: 'a', isActive: true }], alerts: [], success: false, closed: false, column: '', value: '' };
  const query = {
    update(value) { assert.equal(value.is_active, false); return this; },
    eq(column, value) { state.column = column; state.value = value; return this; },
    async select() { return result; },
  };
  await runInNewContext(`${code}\nrun();`, {
    statusConfirmEmployee: { id: 'a', email: 'a@example.test', name: 'A', isActive: true },
    supabase: { from() { return query; } },
    alert: message => state.alerts.push(message),
    setEmployees: update => { state.employees = update(state.employees); },
    setSuccessEmployeeName() {},
    setIsSuccessModalOpen: value => { state.success = value; },
    setStatusConfirmEmployee: value => { state.closed = value === null; },
  });
  return state;
}

test('status berubah hanya jika database mengonfirmasi akun yang tepat', async () => {
  const state = await attempt({ data: [{ id: 'a', is_active: false }], error: null });
  assert.equal(state.column, 'id');
  assert.equal(state.value, 'a');
  assert.equal(state.employees[0].isActive, false);
  assert.equal(state.success, true);
});

for (const data of [[], [{ id: 'b', is_active: false }], [{ id: 'a', is_active: true }]]) {
  test('status tetap sama jika hasil pembaruan tidak terkonfirmasi', async () => {
    const state = await attempt({ data, error: null });
    assert.equal(state.employees[0].isActive, true);
    assert.equal(state.success, false);
    assert.equal(state.alerts.length, 1);
  });
}
