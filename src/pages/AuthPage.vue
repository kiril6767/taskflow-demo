<script setup>
import { computed, ref } from 'vue';
import { useAuthStore } from '../stores/auth.js';

const auth = useAuthStore();
const mode = ref('login');
const email = ref('');
const password = ref('');
const error = ref('');
const busy = ref(false);

const isLogin = computed(() => mode.value === 'login');

const submitText = computed(() => {
  if (busy.value) return 'Зачекайте...';
  return isLogin.value ? 'Увійти' : 'Створити акаунт';
});

function toggle() {
  mode.value = isLogin.value ? 'register' : 'login';
  error.value = '';
}

async function submit() {
  error.value = '';
  busy.value = true;

  try {
    await auth.authenticate(mode.value, email.value, password.value);
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
    password.value = '';
  }
}
</script>

<template>
  <f7-block-title>{{ isLogin ? 'Вхід' : 'Реєстрація' }}</f7-block-title>
  <f7-block strong inset>
    <p v-if="auth.notice" class="notice" role="status">{{ auth.notice }}</p>

    <form @submit.prevent="submit">
      <label>
        Email
        <input
          v-model="email"
          type="email"
          name="email"
          autocomplete="email"
          required
          maxlength="254"
        />
      </label>

      <label>
        Пароль (не менше 12 символів)
        <input
          v-model="password"
          type="password"
          name="password"
          :autocomplete="isLogin ? 'current-password' : 'new-password'"
          required
          minlength="12"
          maxlength="128"
        />
      </label>

      <p v-if="error" class="error" role="alert">{{ error }}</p>

      <button class="button button-fill" :disabled="busy" type="submit">
        {{ submitText }}
      </button>
    </form>

    <f7-button :disabled="busy" @click="toggle">
      {{ isLogin ? 'Реєстрація' : 'Вже маю акаунт' }}
    </f7-button>
  </f7-block>
</template>

<style scoped>
form {
  display: grid;
  gap: 14px;
  margin-bottom: 10px;
}

input {
  display: block;
  width: 100%;
  margin-top: 4px;
  padding: 8px;
  border: 1px solid #999;
  border-radius: 6px;
  box-sizing: border-box;
}

.error {
  margin: 0;
  color: #c62828;
}

.notice {
  margin: 0 0 14px;
  padding: 10px;
  border-radius: 6px;
  background: #fff3cd;
  color: #664d03;
}
</style>
