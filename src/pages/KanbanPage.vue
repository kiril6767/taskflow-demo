<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { discard, enqueue, readBoard } from '../services/boardDb.js';
import { session } from '../services/secureApi.js';
import { isStatusConflict } from '../services/statusConflict.js';
import { syncBoard } from '../services/syncBoard.js';

const props = defineProps({ owner: { type: String, required: true } });

const columns = [
  { status: 'todo', name: 'Нові' },
  { status: 'in_progress', name: 'У роботі' },
  { status: 'done', name: 'Виконано' },
];
const columnName = (status) =>
  columns.find((column) => column.status === status)?.name;

const cards = ref([]);
const pending = ref([]);
const online = ref(navigator.onLine);
const syncing = ref(false);
const message = ref('');
const channel = new BroadcastChannel('taskflow-board-v12');
let repeat = false;

// Намір користувача накладається поверх підтвердженого знімка.
const board = computed(() =>
  cards.value.map((card) => {
    const edit = pending.value.find((item) => item.taskId === card.id);

    if (!edit) return card;
    if (edit.issue) return { ...card, mark: 'Конфлікт' };
    return { ...card, status: edit.status, mark: 'Очікує' };
  }),
);
const issues = computed(() => pending.value.filter((edit) => edit.issue));
// Записи з кодом 404 лишаються в черзі, але конфліктами не вважаються.
const conflictCount = computed(
  () => pending.value.filter(isStatusConflict).length,
);

async function refresh() {
  const state = await readBoard(props.owner);
  cards.value = state.cards;
  pending.value = state.pending;
}

async function changed() {
  await refresh();
  // Інші вкладки цього профілю перечитають IndexedDB.
  channel.postMessage(props.owner);
}

async function sync() {
  if (!navigator.onLine) return;

  if (syncing.value) {
    repeat = true;
    return;
  }

  syncing.value = true;
  message.value = '';

  try {
    do {
      repeat = false;
      await syncBoard(props.owner, session.get());
    } while (repeat);
  } catch (error) {
    if (error.status !== 401) {
      message.value = `${error.message}. Зміни залишаються в черзі.`;
    }
  } finally {
    syncing.value = false;
    await changed();
  }
}

async function move(card, status) {
  if (status === card.status) return;

  try {
    await enqueue(props.owner, card, status);
  } catch {
    message.value = 'Попередню зміну цієї картки ще не узгоджено.';
  }

  await changed();
  sync();
}

async function accept(edit) {
  await discard(edit);
  await changed();
  sync();
}

function connection() {
  online.value = navigator.onLine;
  sync();
}

channel.onmessage = ({ data }) => {
  if (data === props.owner) refresh();
};

onMounted(async () => {
  window.addEventListener('online', connection);
  window.addEventListener('offline', connection);
  await refresh();
  sync();
});

onUnmounted(() => {
  window.removeEventListener('online', connection);
  window.removeEventListener('offline', connection);
  channel.close();
});
</script>

<template>
  <f7-block class="board">
    <p class="state" role="status">
      {{ online ? 'Онлайн' : 'Офлайн' }} · У черзі: {{ pending.length }} ·
      Конфліктів: {{ conflictCount }}
    </p>

    <f7-button outline :disabled="syncing || !online" @click="sync">
      {{ syncing ? 'Синхронізація...' : 'Синхронізувати' }}
    </f7-button>

    <p v-if="message" class="error" role="alert">{{ message }}</p>

    <div v-for="edit in issues" :key="edit.key" class="issue" role="alert">
      <p><b>{{ edit.title }}</b> · {{ edit.issue }}</p>
      <p>Ваш вибір: {{ columnName(edit.status) }}.</p>
      <button class="button button-fill" type="button" @click="accept(edit)">
        Прийняти стан сервера
      </button>
    </div>

    <div class="columns">
      <section
        v-for="column in columns"
        :key="column.status"
        :data-column="column.status"
      >
        <h3>{{ column.name }}</h3>

        <template v-for="card in board" :key="card.id">
          <article v-if="card.status === column.status">
            <b>{{ card.title }}</b>
            <small v-if="card.mark">{{ card.mark }}</small>
            <label>
              Статус
              <select
                :value="card.status"
                :disabled="Boolean(card.mark)"
                @change="move(card, $event.target.value)"
              >
                <option
                  v-for="item in columns"
                  :key="item.status"
                  :value="item.status"
                >
                  {{ item.name }}
                </option>
              </select>
            </label>
          </article>
        </template>

        <p v-if="!board.some((card) => card.status === column.status)">
          Немає карток
        </p>
      </section>
    </div>
  </f7-block>
</template>

<style scoped>
.state {
  margin: 0 0 10px;
}

.error {
  color: #c62828;
}

.issue {
  margin-top: 14px;
  padding: 12px;
  border-radius: 8px;
  background: #fff0cc;
  color: #4d3800;
}

.issue p {
  margin: 0 0 10px;
}

.columns {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 14px;
  margin-top: 14px;
}

section {
  padding: 12px;
  border-radius: 8px;
  background: #e8eff5;
  color: #1d2b36;
}

h3 {
  margin: 0 0 10px;
}

article {
  display: grid;
  gap: 6px;
  margin-bottom: 10px;
  padding: 12px;
  border-radius: 8px;
  background: #fff;
}

small {
  color: #8a5300;
}

select {
  display: block;
  width: 100%;
  margin-top: 4px;
  padding: 8px;
  border: 1px solid #999;
  border-radius: 6px;
  appearance: auto;
  background: #fff;
  color: inherit;
  font: inherit;
}

select:disabled {
  opacity: 0.6;
}
</style>
