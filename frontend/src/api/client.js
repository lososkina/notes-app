// Публичный интерфейс API. Настоящего сервера нет — всё выполняет мок-слой
// в src/mock/api.js: localStorage вместо базы, задержки вместо сети.
export { api, ApiError, DEMO_ACCOUNTS } from '../mock/api.js';
