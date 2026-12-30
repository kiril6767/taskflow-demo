const key = 'taskflow.session';

export const session = {
  get: () => sessionStorage.getItem(key),
  set: (token) => sessionStorage.setItem(key, token),
  clear: () => sessionStorage.removeItem(key),
};

// Зрозумілі повідомлення для відомих помилок сервера.
const messages = {
  'Invalid credentials': 'Неправильний email або пароль',
  'Email already registered': 'Цей email уже зареєстровано',
  'Invalid email or password': 'Перевірте email і пароль (12–128 символів)',
  'Too many login attempts': 'Забагато спроб входу. Повторіть через 15 хвилин',
  'Project is not empty': 'Спочатку видаліть завдання цього проєкту',
  'Project not found': 'Проєкт не знайдено',
  'Not found': 'Запис не знайдено',
  'Task not found': 'Завдання не знайдено',
  'Status changed on the server': 'Статус уже змінено на сервері',
  'Invalid text': 'Перевірте довжину та наявність тексту',
  Unauthorized: 'Потрібно увійти',
};

export async function api(
  path,
  method = 'GET',
  data,
  token = session.get(),
) {
  const response = await fetch(`/api${path}`, {
    method,
    cache: 'no-store',
    headers: {
      Accept: 'application/json',
      ...(data !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(data !== undefined ? { body: JSON.stringify(data) } : {}),
  }).catch(() => {
    // Запит не дійшов до сервера, тому коду HTTP немає.
    throw new Error('Немає зв’язку із сервером');
  });

  // Якщо Worker не запущено, proxy повертає відповідь без JSON.
  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(
      messages[result.error] ?? result.error ?? 'Сервер недоступний',
    );
    error.status = response.status;

    // Реагуємо лише на 401 для токена, який досі є поточним.
    if (
      response.status === 401 &&
      !path.startsWith('/auth/login') &&
      token === session.get()
    ) {
      session.clear();
      window.dispatchEvent(new Event('taskflow:unauthorized'));
    }

    throw error;
  }

  return result;
}
