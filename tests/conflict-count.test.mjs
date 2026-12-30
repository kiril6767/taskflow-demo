import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isStatusConflict } from '../src/services/statusConflict.js';

const conflict = 'Статус змінився в іншій вкладці.';
const missing = 'Завдання більше недоступне.';
const count = (outbox) => outbox.filter(isStatusConflict).length;

test('новий запис: конфліктом є лише код 409', () => {
  assert.equal(isStatusConflict({ issue: conflict, issueStatus: 409 }), true);
  assert.equal(isStatusConflict({ issue: missing, issueStatus: 404 }), false);
});

test('раніше збережений запис розпізнається за текстом', () => {
  assert.equal(isStatusConflict({ issue: conflict }), true);
  assert.equal(isStatusConflict({ issue: missing }), false);
});

test('офлайн-зміна без відповіді сервера не є конфліктом', () => {
  assert.equal(isStatusConflict({ issue: null }), false);
  assert.equal(isStatusConflict({ issue: null, issueStatus: null }), false);
});

test('лічильник зменшується після кожного рішення', () => {
  const outbox = [
    { taskId: 'a', issue: conflict, issueStatus: 409 },
    { taskId: 'b', issue: conflict, issueStatus: 409 },
    { taskId: 'c', issue: missing, issueStatus: 404 },
  ];

  assert.equal(count(outbox), 2);
  assert.equal(count(outbox.filter((edit) => edit.taskId !== 'a')), 1);
  assert.equal(count(outbox.filter((edit) => edit.taskId === 'c')), 0);
});
