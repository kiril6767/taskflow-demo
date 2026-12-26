<script setup>
import { onMounted, ref } from 'vue';
import { api } from '../services/secureApi.js';
import { useAuthStore } from '../stores/auth.js';

const statusNames = { todo: 'Нове', in_progress: 'У процесі', done: 'Виконано' };
const priorityNames = { low: 'Низький', medium: 'Середній', high: 'Високий' };

const auth = useAuthStore();
const kind = ref('tasks');
const rows = ref([]);
const projects = ref([]);
const editing = ref(null);
const title = ref('');
const description = ref('');
const status = ref('todo');
const priority = ref('medium');
const projectId = ref(null);
const error = ref('');
const busy = ref(false);

function reset() {
  editing.value = null;
  title.value = '';
  description.value = '';
  status.value = 'todo';
  priority.value = 'medium';
  projectId.value = null;
}

async function load() {
  projects.value = await api('/projects');
  rows.value =
    kind.value === 'projects' ? projects.value : await api('/tasks');
}

async function run(action) {
  if (busy.value) return;

  busy.value = true;
  error.value = '';

  try {
    await action();
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}

function changeKind() {
  reset();
  rows.value = [];
  run(load);
}

function edit(row) {
  editing.value = row.id;
  title.value = row.title ?? row.name;
  description.value = row.description ?? '';
  status.value = row.status ?? 'todo';
  priority.value = row.priority ?? 'medium';
  projectId.value = row.projectId ?? null;
}

function save() {
  return run(async () => {
    const data =
      kind.value === 'projects'
        ? { name: title.value, description: description.value }
        : {
            title: title.value,
            description: description.value,
            status: status.value,
            priority: priority.value,
            projectId: projectId.value,
          };
    const base = `/${kind.value}`;
    const isNew = editing.value === null;

    await api(
      isNew ? base : `${base}/${editing.value}`,
      isNew ? 'POST' : 'PUT',
      data,
    );
    reset();
    await load();
  });
}

function remove(id) {
  return run(async () => {
    await api(`/${kind.value}/${id}`, 'DELETE');
    reset();
    await load();
  });
}

function details(row) {
  if (kind.value === 'projects') return row.description;

  const project = projects.value.find((item) => item.id === row.projectId);

  return [
    statusNames[row.status],
    `пріоритет: ${priorityNames[row.priority]}`,
    project?.name,
  ]
    .filter(Boolean)
    .join(' · ');
}

onMounted(() => run(load));
</script>

<template>
  <f7-block strong inset>
    <div class="account">
      <span>{{ auth.user.email }}</span>
      <f7-button small tonal :disabled="busy" @click="run(() => auth.logout())">
        Вийти
      </f7-button>
    </div>

    <label>
      Розділ
      <select v-model="kind" :disabled="busy" @change="changeKind">
        <option value="tasks">Завдання</option>
        <option value="projects">Проєкти</option>
      </select>
    </label>
  </f7-block>

  <f7-block-title>
    {{ editing === null ? 'Новий запис' : 'Редагування' }}
  </f7-block-title>
  <f7-block strong inset>
    <form @submit.prevent="save">
      <fieldset :disabled="busy">
        <label>
          Назва
          <input
            v-model="title"
            name="title"
            required
            :maxlength="kind === 'projects' ? 100 : 150"
          />
        </label>

        <label>
          Опис
          <textarea v-model="description" name="description" maxlength="2000" />
        </label>

        <template v-if="kind === 'tasks'">
          <label>
            Статус
            <select v-model="status" name="status">
              <option v-for="(name, value) in statusNames" :key="value" :value="value">
                {{ name }}
              </option>
            </select>
          </label>

          <label>
            Пріоритет
            <select v-model="priority" name="priority">
              <option v-for="(name, value) in priorityNames" :key="value" :value="value">
                {{ name }}
              </option>
            </select>
          </label>

          <label>
            Проєкт
            <select v-model="projectId" name="projectId">
              <option :value="null">Без проєкту</option>
              <option v-for="p in projects" :key="p.id" :value="p.id">
                {{ p.name }}
              </option>
            </select>
          </label>
        </template>

        <div class="actions">
          <button class="button button-fill" type="submit">
            {{ editing === null ? 'Створити' : 'Зберегти' }}
          </button>
          <button class="button" type="button" @click="reset">Скасувати</button>
        </div>
      </fieldset>
    </form>

    <p v-if="error" class="error" role="alert">{{ error }}</p>
  </f7-block>

  <f7-block-title>
    {{ kind === 'projects' ? 'Мої проєкти' : 'Мої завдання' }}
  </f7-block-title>
  <f7-block v-if="!rows.length" strong inset>
    {{ busy ? 'Завантаження...' : 'Немає записів' }}
  </f7-block>
  <f7-list v-else strong inset dividers>
    <f7-list-item
      v-for="row in rows"
      :key="row.id"
      :title="row.title ?? row.name"
      :footer="details(row)"
    >
      <template #after>
        <f7-button small :disabled="busy" @click="edit(row)">Ред.</f7-button>
        <f7-button small color="red" :disabled="busy" @click="remove(row.id)">
          Вид.
        </f7-button>
      </template>
    </f7-list-item>
  </f7-list>
</template>

<style scoped>
.account,
.actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.account {
  margin-bottom: 14px;
  font-weight: 600;
}

fieldset {
  display: grid;
  gap: 12px;
  margin: 0;
  padding: 0;
  border: 0;
}

input,
select,
textarea {
  display: block;
  width: 100%;
  margin-top: 4px;
  padding: 8px;
  border: 1px solid #999;
  border-radius: 6px;
  box-sizing: border-box;
  background: transparent;
  color: inherit;
  font: inherit;
}

select {
  appearance: auto;
}

.error {
  margin: 14px 0 0;
  color: #c62828;
}
</style>
