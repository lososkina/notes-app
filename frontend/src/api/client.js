// Тонкая обёртка над fetch: относительный /api, Bearer-токен, единый формат ошибок.
const TOKEN_KEY = 'notes.token';
const ENV_API = import.meta.env.VITE_API_URL;
const API_BASE = ENV_API ? String(ENV_API).replace(/\/+$/, '') : '/api';

let unauthorizedHandler = null;

// Вызывается при любом ответе 401: контекст авторизации разлогинивает и уводит на /login.
export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

// Токен держим и в памяти: если браузер не даёт писать в localStorage
// (приватный режим, «Блокировать все cookie», WebView), запросы всё равно уходят с Bearer,
// и приложение не разлогинивает сразу после входа.
let memoryToken = null;

export function getToken() {
  if (memoryToken) return memoryToken;
  try {
    memoryToken = window.localStorage.getItem(TOKEN_KEY);
  } catch {
    memoryToken = null;
  }
  return memoryToken;
}

export function setToken(token) {
  memoryToken = token;
  try {
    window.localStorage.setItem(TOKEN_KEY, token);
  } catch {
    /* хранилище недоступно — токен живёт до перезагрузки страницы */
  }
}

export function clearToken() {
  memoryToken = null;
  try {
    window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
}

export class ApiError extends Error {
  constructor(status, { code, message, fields } = {}) {
    super(message || 'Не удалось выполнить запрос');
    this.name = 'ApiError';
    this.status = status;
    this.code = code || null;
    this.fields = fields || null;
  }
}

const DEFAULT_MESSAGES = {
  400: 'Проверьте введённые данные.',
  401: 'Сессия истекла. Войдите снова.',
  404: 'Запись не найдена.',
  409: 'Такая запись уже существует.',
  500: 'Внутренняя ошибка сервера. Попробуйте позже.',
};

function buildQuery(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    search.set(key, String(value));
  });
  const query = search.toString();
  return query ? `?${query}` : '';
}

async function request(path, { method = 'GET', body, signal } = {}) {
  const headers = { Accept: 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  // Свой таймаут: без него при молчащем сервере скелетоны висят до ошибки браузера.
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, 30000);
  const abortFromCaller = () => controller.abort();
  if (signal?.aborted) controller.abort();
  else signal?.addEventListener('abort', abortFromCaller);

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    if (timedOut) {
      throw new ApiError(0, {
        code: 'TIMEOUT',
        message: 'Сервер не ответил за 30 секунд. Проверьте подключение и попробуйте снова.',
      });
    }
    if (error.name === 'AbortError') throw error;
    throw new ApiError(0, {
      code: 'NETWORK',
      message: 'Сервер недоступен. Проверьте подключение и попробуйте снова.',
    });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abortFromCaller);
  }

  if (response.status === 204) return null;

  const contentType = response.headers.get('content-type') || '';
  const payload = contentType.includes('application/json') ? await response.json().catch(() => null) : null;

  if (!response.ok) {
    const error = payload && payload.error ? payload.error : {};
    if (response.status === 401) {
      clearToken();
      if (unauthorizedHandler) unauthorizedHandler();
    }
    throw new ApiError(response.status, {
      code: error.code,
      message: error.message || DEFAULT_MESSAGES[response.status] || `Ошибка запроса (${response.status})`,
      fields: error.fields,
    });
  }

  return payload;
}

export const api = {
  auth: {
    login: (email, password) => request('/auth/login', { method: 'POST', body: { email, password } }),
    register: (name, email, password) =>
      request('/auth/register', { method: 'POST', body: { name, email, password } }),
    me: (options) => request('/auth/me', options),
    changePassword: (currentPassword, newPassword) =>
      request('/auth/password', { method: 'POST', body: { currentPassword, newPassword } }),
  },

  categories: {
    list: (options) => request('/categories', options),
    create: (data) => request('/categories', { method: 'POST', body: data }),
    update: (id, data) => request(`/categories/${id}`, { method: 'PATCH', body: data }),
    remove: (id) => request(`/categories/${id}`, { method: 'DELETE' }),
  },

  notes: {
    list: (params, options) => request(`/notes${buildQuery(params)}`, options),
    get: (id, options) => request(`/notes/${id}`, options),
    create: (data) => request('/notes', { method: 'POST', body: data }),
    update: (id, data) => request(`/notes/${id}`, { method: 'PATCH', body: data }),
    remove: (id) => request(`/notes/${id}`, { method: 'DELETE' }),
    restore: (id) => request(`/notes/${id}/restore`, { method: 'POST' }),
    hardRemove: (id) => request(`/notes/${id}/hard`, { method: 'DELETE' }),
    clearTrash: () => request('/notes/trash/clear', { method: 'POST' }),
  },

  uploads: {
    // dataUrl — строка вида data:image/png;base64,...; сервер вернёт абсолютный URL
    create: (dataUrl) => request('/uploads', { method: 'POST', body: { dataUrl } }),
  },

  tags: {
    list: (options) => request('/tags', options),
  },
};
