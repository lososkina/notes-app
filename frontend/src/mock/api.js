// Имитация REST API приложения «Заметки».
//
// Настоящего сервера нет: данные лежат в localStorage, запросы выполняются
// в браузере с небольшой задержкой, чтобы интерфейс показывал загрузку,
// ошибки и пустые состояния как с реальным API. Токенов нет: после входа
// в localStorage хранится только идентификатор пользователя.

import {
  ApiError,
  conflict,
  notFound,
  storageFull,
  unauthorized,
  validationError,
} from './errors.js';
import { createSeedDatabase, DEMO_ACCOUNTS } from './seed.js';
import {
  NOTE_BODY_MAX,
  NOTE_TITLE_MAX,
  htmlToText,
  makePreview,
  matchesQuery,
  normalizeTags,
  sanitizeHtml,
} from './utils.js';

const DB_KEY = 'notes.demo.db.v1';
const SESSION_KEY = 'notes.demo.session.v1';
const DB_VERSION = 3;
const LATENCY = 140;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

function detectStorage() {
  try {
    if (typeof window === 'undefined') return null;
    const storage = window.localStorage;
    const probe = '__notes_probe__';
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    return storage;
  } catch {
    return null;
  }
}

const storage = detectStorage();
let memoryDb = null;
let memorySession = null;

function loadDb() {
  if (!storage) {
    if (!memoryDb) memoryDb = createSeedDatabase();
    return memoryDb;
  }
  try {
    const raw = storage.getItem(DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.version === DB_VERSION && Array.isArray(parsed.notes)) return parsed;
      // Версия 2 — один аккаунт. Добавляем пустой, не теряя заметки и категории.
      if (parsed && parsed.version === 2 && Array.isArray(parsed.notes) && Array.isArray(parsed.users)) {
        const emptyAccount = DEMO_ACCOUNTS.find((item) => item.role === 'Пустой');
        const fresh = createSeedDatabase();
        const emptyUser = emptyAccount
          ? fresh.users.find((item) => item.email === emptyAccount.email)
          : null;
        if (emptyUser && !parsed.users.some((item) => item.email === emptyUser.email)) {
          parsed.users.push(emptyUser);
        }
        parsed.version = DB_VERSION;
        saveDb(parsed);
        return parsed;
      }
    }
  } catch {
    // повреждённое или старое хранилище — начинаем с заложенного набора
  }
  const fresh = createSeedDatabase();
  saveDb(fresh);
  return fresh;
}

function saveDb(db) {
  if (!storage) {
    memoryDb = db;
    return;
  }
  try {
    storage.setItem(DB_KEY, JSON.stringify(db));
  } catch {
    throw storageFull();
  }
}

function readSession() {
  if (!storage) return memorySession;
  try {
    return storage.getItem(SESSION_KEY);
  } catch {
    return memorySession;
  }
}

function writeSession(userId) {
  memorySession = userId || null;
  if (!storage) return;
  try {
    if (userId) storage.setItem(SESSION_KEY, userId);
    else storage.removeItem(SESSION_KEY);
  } catch {
    // сессия остаётся в памяти до перезагрузки
  }
}

function wait(signal) {
  return new Promise((resolve, reject) => {
    if (signal && signal.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    const timer = setTimeout(() => {
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve();
    }, LATENCY);
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
  });
}

function nowIso() {
  return new Date().toISOString();
}

function createId() {
  try {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  } catch {
    // старый браузер без crypto.randomUUID
  }
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

function serializeUser(user) {
  return { id: user.id, email: user.email, name: user.name };
}

function serializeCategory(db, category) {
  const count = db.notes.filter(
    (note) => note.categoryId === category.id && !note.deletedAt,
  ).length;
  return { id: category.id, name: category.name, color: category.color, count };
}

function serializeNote(db, note) {
  const category = note.categoryId
    ? db.categories.find((item) => item.id === note.categoryId)
    : null;
  return {
    id: note.id,
    title: note.title,
    body: note.body,
    preview: makePreview(note.body),
    category: category
      ? { id: category.id, name: category.name, color: category.color }
      : null,
    tags: [...(note.tags || [])].sort(),
    pinned: Boolean(note.pinned),
    deletedAt: note.deletedAt || null,
    createdAt: new Date(note.createdAt).toISOString(),
    updatedAt: new Date(note.updatedAt).toISOString(),
  };
}

function requireUser(db) {
  const sessionId = readSession();
  const user = sessionId ? db.users.find((item) => item.id === sessionId) : null;
  if (!user) throw unauthorized('Сессия не найдена. Войдите снова.');
  return user;
}

function normalizeEmail(value) {
  return String(value ?? '').trim().toLowerCase();
}

function checkEmail(email) {
  if (!email) throw validationError('E-mail обязателен', { email: 'E-mail обязателен' });
  if (!EMAIL_RE.test(email)) throw validationError('Некорректный e-mail', { email: 'Некорректный e-mail' });
}

function checkPassword(password, { allowEmpty = false } = {}) {
  if (!password && allowEmpty) return;
  if (!password) throw validationError('Пароль обязателен', { password: 'Пароль обязателен' });
  if (password.length < 8) {
    throw validationError('Пароль должен быть не короче 8 символов', {
      password: 'Минимум 8 символов',
    });
  }
  if (password.length > 72) {
    throw validationError('Пароль должен быть не длиннее 72 символов', {
      password: 'Максимум 72 символа',
    });
  }
}

function checkName(name) {
  const value = String(name ?? '').trim();
  if (value.length < 2) throw validationError('Имя должно быть не короче 2 символов', { name: 'Минимум 2 символа' });
  if (value.length > 80) throw validationError('Имя должно быть не длиннее 80 символов', { name: 'Максимум 80 символов' });
  return value;
}

function cleanTitle(value) {
  if (typeof value !== 'string') {
    throw validationError('Заголовок обязателен', { title: 'Заголовок обязателен' });
  }
  const title = value.trim();
  if (!title) throw validationError('Заголовок обязателен', { title: 'Заголовок обязателен' });
  if (title.length > NOTE_TITLE_MAX) {
    throw validationError('Заголовок не длиннее 120 символов', { title: 'Максимум 120 символов' });
  }
  return title;
}

function cleanBody(value) {
  if (value === null || value === undefined) return '';
  if (typeof value !== 'string') {
    throw validationError('Текст заметки должен быть строкой', { body: 'Некорректный текст' });
  }
  if (value.length > NOTE_BODY_MAX) {
    throw validationError('Текст заметки не длиннее 20000 символов', { body: 'Максимум 20000 символов' });
  }
  return sanitizeHtml(value);
}

function parseBoolean(value) {
  if (value === true || value === 1) return true;
  if (value === false || value === 0 || value === '' || value === null || value === undefined) return false;
  const text = String(value).toLowerCase();
  if (['1', 'true', 'yes'].includes(text)) return true;
  if (['0', 'false', 'no'].includes(text)) return false;
  return false;
}

function resolveCategoryId(db, userId, value) {
  if (value === undefined || value === null || value === '') return null;
  const category = db.categories.find((item) => item.id === value && item.userId === userId);
  if (!category) throw notFound('Категория не найдена');
  return category.id;
}

function checkCategoryName(value) {
  const name = String(value ?? '').trim();
  if (!name) throw validationError('Название обязательно', { name: 'Название обязательно' });
  if (name.length > 60) throw validationError('Название не длиннее 60 символов', { name: 'Максимум 60 символов' });
  return name;
}

function checkColor(value) {
  const color = String(value ?? '').trim();
  if (!COLOR_RE.test(color)) {
    throw validationError('Цвет должен быть в формате #RRGGBB', { color: 'Формат #RRGGBB' });
  }
  return color;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Не удалось прочитать изображение'));
    image.src = src;
  });
}

async function prepareUpload(dataUrl) {
  if (typeof dataUrl !== 'string') {
    throw validationError('Не передан файл изображения', { dataUrl: 'Обязательное поле' });
  }
  const match = dataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) {
    throw validationError('Ожидается data URL изображения', { dataUrl: 'Некорректный формат' });
  }
  const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
  const base64 = match[2].replace(/\s/g, '');
  const size = Math.floor((base64.length * 3) / 4);
  if (!size) throw validationError('Пустой файл', { file: 'Файл пустой' });
  if (size > MAX_UPLOAD_BYTES) {
    throw validationError('Файл больше 5 МБ', { file: 'Максимальный размер — 5 МБ' });
  }

  const normalized = 'data:' + mimeType + ';base64,' + base64;
  if (mimeType === 'image/gif' || typeof document === 'undefined') {
    return { url: normalized, size, mimeType };
  }
  if (size <= 250 * 1024) return { url: normalized, size, mimeType };

  // Сжимаем большие растровые картинки: localStorage не резиновый.
  try {
    const image = await loadImage(normalized);
    const maxSide = 1280;
    const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext('2d');
    if (!context) return { url: normalized, size, mimeType };
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const compressed = canvas.toDataURL('image/jpeg', 0.82);
    const compressedSize = Math.floor(((compressed.split(',')[1] || '').length * 3) / 4);
    if (compressedSize > 0 && compressedSize < size) {
      return { url: compressed, size: compressedSize, mimeType: 'image/jpeg' };
    }
  } catch {
    // не смогли пережать — сохраняем как есть, если хватает места
  }
  return { url: normalized, size, mimeType };
}

export const api = {
  auth: {
    login: async (email, password, options = {}) => {
      await wait(options.signal);
      const normalizedEmail = normalizeEmail(email);
      checkEmail(normalizedEmail);
      if (!password) throw validationError('Пароль обязателен', { password: 'Пароль обязателен' });

      const db = loadDb();
      const user = db.users.find((item) => item.email === normalizedEmail);
      if (!user || user.password !== password) {
        throw unauthorized('Неверный e-mail или пароль');
      }
      writeSession(user.id);
      return { user: serializeUser(user) };
    },

    register: async (name, email, password, options = {}) => {
      await wait(options.signal);
      const cleanName = checkName(name);
      const normalizedEmail = normalizeEmail(email);
      checkEmail(normalizedEmail);
      checkPassword(password);

      const db = loadDb();
      if (db.users.some((item) => item.email === normalizedEmail)) {
        throw conflict('Пользователь с таким e-mail уже зарегистрирован', { email: 'E-mail уже занят' });
      }
      const user = {
        id: createId(),
        email: normalizedEmail,
        password,
        name: cleanName,
        createdAt: nowIso(),
      };
      db.users.push(user);
      saveDb(db);
      writeSession(user.id);
      return { user: serializeUser(user) };
    },

    me: async (options = {}) => {
      await wait(options.signal);
      const db = loadDb();
      const user = requireUser(db);
      return { user: serializeUser(user) };
    },

    changePassword: async (currentPassword, newPassword, options = {}) => {
      await wait(options.signal);
      const db = loadDb();
      const user = requireUser(db);
      if (user.password !== currentPassword) {
        throw validationError('Проверьте текущий пароль', { currentPassword: 'Текущий пароль неверен' });
      }
      checkPassword(newPassword);
      if (currentPassword === newPassword) {
        throw validationError('Новый пароль совпадает с текущим', { newPassword: 'Придумайте другой пароль' });
      }
      user.password = newPassword;
      saveDb(db);
      return null;
    },

    logout: async () => {
      writeSession(null);
      return null;
    },
  },

  categories: {
    list: async (options = {}) => {
      await wait(options.signal);
      const db = loadDb();
      const user = requireUser(db);
      return db.categories
        .filter((item) => item.userId === user.id)
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
        .map((item) => serializeCategory(db, item));
    },

    create: async (data, options = {}) => {
      await wait(options.signal);
      const db = loadDb();
      const user = requireUser(db);
      const name = checkCategoryName(data && data.name);
      const color = checkColor(data && data.color);
      if (db.categories.some((item) => item.userId === user.id && item.name === name)) {
        throw conflict('Категория с таким названием уже существует', { name: 'Название уже занято' });
      }
      const category = { id: createId(), userId: user.id, name, color, createdAt: nowIso() };
      db.categories.push(category);
      saveDb(db);
      return serializeCategory(db, category);
    },

    update: async (id, data, options = {}) => {
      await wait(options.signal);
      const db = loadDb();
      const user = requireUser(db);
      const category = db.categories.find((item) => item.id === id && item.userId === user.id);
      if (!category) throw notFound('Категория не найдена');

      const nextName = data && data.name !== undefined ? checkCategoryName(data.name) : category.name;
      const nextColor = data && data.color !== undefined ? checkColor(data.color) : category.color;
      if (nextName !== category.name) {
        const duplicate = db.categories.some(
          (item) => item.userId === user.id && item.name === nextName && item.id !== id,
        );
        if (duplicate) throw conflict('Категория с таким названием уже существует', { name: 'Название уже занято' });
      }
      category.name = nextName;
      category.color = nextColor;
      saveDb(db);
      return serializeCategory(db, category);
    },

    remove: async (id, options = {}) => {
      await wait(options.signal);
      const db = loadDb();
      const user = requireUser(db);
      const category = db.categories.find((item) => item.id === id && item.userId === user.id);
      if (!category) throw notFound('Категория не найдена');
      db.categories = db.categories.filter((item) => item.id !== id);
      db.notes.forEach((note) => {
        if (note.categoryId === id) note.categoryId = null;
      });
      saveDb(db);
      return null;
    },
  },

  notes: {
    list: async (params = {}, options = {}) => {
      await wait(options.signal);
      const db = loadDb();
      const user = requireUser(db);
      const trash = parseBoolean(params.trash);
      let items = db.notes.filter(
        (note) => note.userId === user.id && (trash ? Boolean(note.deletedAt) : !note.deletedAt),
      );

      if (params.categoryId) {
        items = items.filter((note) => note.categoryId === params.categoryId);
      }
      if (params.pinned !== undefined && params.pinned !== null && params.pinned !== '') {
        const pinned = parseBoolean(params.pinned);
        items = items.filter((note) => Boolean(note.pinned) === pinned);
      }
      if (params.q && String(params.q).trim()) {
        items = items.filter((note) => matchesQuery(note, String(params.q).trim()));
      }

      items.sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return new Date(b.updatedAt) - new Date(a.updatedAt);
      });

      return { items: items.map((note) => serializeNote(db, note)), total: items.length };
    },

    get: async (id, options = {}) => {
      await wait(options.signal);
      const db = loadDb();
      const user = requireUser(db);
      const note = db.notes.find((item) => item.id === id && item.userId === user.id);
      if (!note) throw notFound('Заметка не найдена');
      return serializeNote(db, note);
    },

    create: async (data, options = {}) => {
      await wait(options.signal);
      const db = loadDb();
      const user = requireUser(db);
      const title = cleanTitle(data && data.title);
      const body = cleanBody(data && data.body);
      const categoryId = resolveCategoryId(db, user.id, data && data.categoryId);
      const tags = normalizeTags(data && data.tags);
      const timestamp = nowIso();
      const note = {
        id: createId(),
        userId: user.id,
        title,
        body,
        categoryId,
        tags,
        pinned: Boolean(data && data.pinned),
        deletedAt: null,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      db.notes.push(note);
      saveDb(db);
      return serializeNote(db, note);
    },

    update: async (id, data, options = {}) => {
      await wait(options.signal);
      const db = loadDb();
      const user = requireUser(db);
      const note = db.notes.find((item) => item.id === id && item.userId === user.id);
      if (!note) throw notFound('Заметка не найдена');

      const hasTitle = data && data.title !== undefined;
      const hasBody = data && data.body !== undefined;
      const hasCategory = data && data.categoryId !== undefined;
      const hasTags = data && data.tags !== undefined;
      const hasPinned = data && data.pinned !== undefined;

      if (!hasTitle && !hasBody && !hasCategory && !hasTags && !hasPinned) {
        throw validationError('Нет полей для обновления', { _: 'Передайте хотя бы одно поле' });
      }

      if (hasTitle) note.title = cleanTitle(data.title);
      if (hasBody) note.body = cleanBody(data.body);
      if (hasCategory) note.categoryId = resolveCategoryId(db, user.id, data.categoryId);
      if (hasTags) note.tags = normalizeTags(data.tags);
      if (hasPinned) note.pinned = Boolean(data.pinned);
      note.updatedAt = nowIso();
      saveDb(db);
      return serializeNote(db, note);
    },

    remove: async (id, options = {}) => {
      await wait(options.signal);
      const db = loadDb();
      const user = requireUser(db);
      const note = db.notes.find((item) => item.id === id && item.userId === user.id);
      if (!note) throw notFound('Заметка не найдена');
      note.deletedAt = nowIso();
      saveDb(db);
      return null;
    },

    restore: async (id, options = {}) => {
      await wait(options.signal);
      const db = loadDb();
      const user = requireUser(db);
      const note = db.notes.find((item) => item.id === id && item.userId === user.id);
      if (!note) throw notFound('Заметка не найдена');
      note.deletedAt = null;
      note.updatedAt = nowIso();
      saveDb(db);
      return serializeNote(db, note);
    },

    hardRemove: async (id, options = {}) => {
      await wait(options.signal);
      const db = loadDb();
      const user = requireUser(db);
      const note = db.notes.find((item) => item.id === id && item.userId === user.id);
      if (!note) throw notFound('Заметка не найдена');
      db.notes = db.notes.filter((item) => item.id !== id);
      saveDb(db);
      return null;
    },

    clearTrash: async (options = {}) => {
      await wait(options.signal);
      const db = loadDb();
      const user = requireUser(db);
      db.notes = db.notes.filter((note) => !(note.userId === user.id && note.deletedAt));
      saveDb(db);
      return null;
    },
  },

  tags: {
    list: async (options = {}) => {
      await wait(options.signal);
      const db = loadDb();
      const user = requireUser(db);
      const counts = new Map();
      db.notes
        .filter((note) => note.userId === user.id && !note.deletedAt)
        .forEach((note) => {
          (note.tags || []).forEach((tag) => counts.set(tag, (counts.get(tag) || 0) + 1));
        });
      return [...counts.entries()]
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    },
  },

  uploads: {
    create: async (dataUrl, options = {}) => {
      await wait(options.signal);
      const db = loadDb();
      requireUser(db);
      return prepareUpload(dataUrl);
    },
  },
};

export { ApiError, DEMO_ACCOUNTS };
