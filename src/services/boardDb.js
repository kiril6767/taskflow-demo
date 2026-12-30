import { openDB } from 'idb';

const database = openDB('taskflow-board-v12', 1, {
  upgrade(db) {
    // Останній підтверджений сервером список карток кожного власника.
    db.createObjectStore('snapshots');
    // Наміри користувача, які сервер ще не підтвердив.
    db.createObjectStore('outbox', { keyPath: ['owner', 'taskId'] });
  },
});

const ownerRange = (owner) => IDBKeyRange.bound([owner], [owner, []]);

export async function readBoard(owner) {
  const db = await database;
  const tx = db.transaction(['snapshots', 'outbox']);
  const [cards, pending] = await Promise.all([
    tx.objectStore('snapshots').get(owner),
    tx.objectStore('outbox').getAll(ownerRange(owner)),
  ]);

  await tx.done;
  return { cards: cards ?? [], pending };
}

// add() відхиляє другу незавершену зміну для тієї самої картки.
export async function enqueue(owner, card, status) {
  const db = await database;

  await db.add('outbox', {
    owner,
    taskId: card.id,
    title: card.title,
    status,
    version: card.status_version,
    key: crypto.randomUUID(),
    issue: null,
  });
}

// Знімок і рішення щодо черги записуються однією транзакцією.
export async function settle(owner, decisions, cards) {
  const db = await database;
  const tx = db.transaction(['snapshots', 'outbox'], 'readwrite');
  const outbox = tx.objectStore('outbox');

  for (const { edit, issue, issueStatus } of decisions) {
    const current = await outbox.get([owner, edit.taskId]);

    // Ключ захищає новішу зміну тієї самої картки.
    if (current?.key !== edit.key) continue;

    if (issue) await outbox.put({ ...current, issue, issueStatus });
    else await outbox.delete([owner, edit.taskId]);
  }

  await tx.objectStore('snapshots').put(cards, owner);
  await tx.done;
}

export async function discard(edit) {
  const db = await database;
  const tx = db.transaction('outbox', 'readwrite');
  const id = [edit.owner, edit.taskId];
  const current = await tx.store.get(id);

  if (current?.key === edit.key) await tx.store.delete(id);
  await tx.done;
}
