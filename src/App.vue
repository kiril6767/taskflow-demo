<script setup>
import { onMounted, onUnmounted, ref } from 'vue';
import { useAuthStore } from './stores/auth.js';
import AuthPage from './pages/AuthPage.vue';
import KanbanPage from './pages/KanbanPage.vue';
import SecureWorkspace from './pages/SecureWorkspace.vue';

const auth = useAuthStore();
const view = ref('board');
const error = ref('');
const logoutError = ref('');
const unauthorized = () => auth.expire();

// Приватні дані показуються лише після перевірки сесії сервером.
async function restore() {
  error.value = '';
  auth.ready = false;

  try {
    await auth.restore();
  } catch (e) {
    error.value = e.message;
  }
}

async function logout() {
  logoutError.value = '';

  try {
    await auth.logout();
    view.value = 'board';
  } catch (e) {
    logoutError.value = e.message;
  }
}

onMounted(() => {
  window.addEventListener('taskflow:unauthorized', unauthorized);
  restore();
});

onUnmounted(() => {
  window.removeEventListener('taskflow:unauthorized', unauthorized);
});
</script>

<template>
  <f7-app name="TaskFlow" theme="auto">
    <f7-view main>
      <f7-page>
        <f7-navbar title="TaskFlow" />

        <f7-block v-if="!auth.ready">Перевірка сесії...</f7-block>

        <f7-block v-else-if="error" strong inset>
          <p>{{ error }}. Дошка відкриється після перевірки сесії.</p>
          <f7-button fill @click="restore">Повторити</f7-button>
        </f7-block>

        <template v-else-if="auth.authenticated">
          <f7-block class="account">
            <b>{{ auth.user.email }}</b>
            <f7-button small tonal @click="logout">Вийти</f7-button>
          </f7-block>
          <f7-block v-if="logoutError" class="logout-error" role="alert">
            {{ logoutError }}. Сесію не завершено.
          </f7-block>
          <f7-block>
            <f7-segmented strong>
              <f7-button :active="view === 'board'" @click="view = 'board'">
                Дошка
              </f7-button>
              <f7-button :active="view === 'data'" @click="view = 'data'">
                Завдання і проєкти
              </f7-button>
            </f7-segmented>
          </f7-block>

          <KanbanPage
            v-if="view === 'board'"
            :key="auth.user.id"
            :owner="auth.user.id"
          />
          <SecureWorkspace v-else :key="`data-${auth.user.id}`" />
        </template>

        <AuthPage v-else />
      </f7-page>
    </f7-view>
  </f7-app>
</template>

<style scoped>
.account {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0;
}

.logout-error {
  color: #c62828;
}
</style>
