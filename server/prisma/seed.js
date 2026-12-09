// Идемпотентный сид демо-данных приложения «Заметки».
// Данные соответствуют макету: 4 категории, 16 заметок (2 закреплённые, 3 в корзине),
// демо-аккаунт o.osokina@stud.edu.ru / notes12345.
//
// Запуск: npm run seed (или node prisma/seed.js) из каталога server/.

import '../src/config.js';
import bcrypt from 'bcryptjs';
import { prisma } from '../src/prisma.js';

const DEMO_USER = {
  email: 'o.osokina@stud.edu.ru',
  password: 'notes12345',
  name: 'Осокина О. С.',
};

const CATEGORIES = [
  { name: 'Учёба', color: '#4C6FFF' },
  { name: 'Личное', color: '#22C55E' },
  { name: 'Покупки', color: '#F59E0B' },
  { name: 'Идеи', color: '#8B5CF6' },
];

// Даты — UTC; макет показывает московское время (+03:00).
const NOTES = [
  {
    title: 'Конспект по психологии',
    category: 'Учёба',
    tags: ['психология', 'лекция'],
    pinned: false,
    body: [
      'Лекция 12. Когнитивные искажения и принятие решений.',
      '',
      'Когнитивные искажения — систематические ошибки мышления, которые влияют на суждения и решения. Они возникают из-за ограниченной обработки информации и экономии когнитивных ресурсов.',
      '',
      'Эффект якоря: первая полученная информация задаёт точку отсчёта, и дальнейшие оценки смещаются к ней. Эффект подтверждения: человек ищет данные, подтверждающие его точку зрения, и игнорирует противоречащие. Эффект доступности: события, которые легко вспомнить, кажутся более вероятными.',
      '',
      'Выводы:',
      '— проверять первое впечатление и искать альтернативные объяснения;',
      '— специально фиксировать доводы «против» своей гипотезы;',
      '— оценивать вероятность по данным, а не по яркости воспоминаний.',
    ].join('\n'),
    createdAt: '2026-11-24T09:10:00.000Z',
    updatedAt: '2026-11-24T11:32:00.000Z',
    deletedAt: null,
  },
  {
    title: 'Список литературы к курсовой',
    category: 'Учёба',
    tags: ['курсовая'],
    pinned: false,
    body: [
      'Круг С. «Не заставляйте меня думать» — основы юзабилити и восприятия интерфейсов.',
      'Нильсен Я. «Проектирование веб-интерфейсов» — эвристики и юзабилити-тестирование.',
      'Купер А. «Об интерфейсе» — проектирование взаимодействия.',
      'Уэйншенк С. «100 главных принципов дизайна» — психология восприятия.',
      'Браун Д. «Принципы дизайна» — композиция и типографика.',
    ].join('\n'),
    createdAt: '2026-11-23T10:00:00.000Z',
    updatedAt: '2026-11-23T13:20:00.000Z',
    deletedAt: null,
  },
  {
    title: 'Идеи для проекта',
    category: 'Идеи',
    tags: ['проект'],
    pinned: false,
    body: [
      'Приложение для заметок с категориями и тегами:',
      '— быстрый поиск по заголовку и тексту;',
      '— закрепление важных заметок;',
      '— корзина с восстановлением и автоочисткой через 30 дней;',
      '— мобильная версия и офлайн-режим.',
    ].join('\n'),
    createdAt: '2026-11-22T08:40:00.000Z',
    updatedAt: '2026-11-22T10:05:00.000Z',
    deletedAt: null,
  },
  {
    title: 'Расписание сессии',
    category: 'Учёба',
    tags: ['сессия'],
    pinned: true,
    body: [
      'Экзамен по проектированию интерфейсов — 12 января, 10:00, ауд. 312.',
      'Зачёт по базам данных — 15 января, 14:00, ауд. 208.',
      'Защита курсовой работы — 20 января, 11:00.',
      'Консультация по UX-исследованиям — 9 января, 16:00.',
    ].join('\n'),
    createdAt: '2026-11-21T09:30:00.000Z',
    updatedAt: '2026-11-21T12:40:00.000Z',
    deletedAt: null,
  },
  {
    title: 'Рецепт сырников',
    category: 'Личное',
    tags: ['рецепты'],
    pinned: false,
    body: [
      'Творог 500 г, яйцо, мука 3 ст. л., сахар 2 ст. л., соль на кончике ножа.',
      'Смешать творог с яйцом и сахаром, добавить муку, замесить мягкое тесто.',
      'Сформировать сырники, обвалять в муке и жарить на среднем огне по 2–3 минуты с каждой стороны.',
      'Подавать со сметаной и вареньем.',
    ].join('\n'),
    createdAt: '2026-11-19T15:00:00.000Z',
    updatedAt: '2026-11-19T16:15:00.000Z',
    deletedAt: null,
  },
  {
    title: 'План на неделю',
    category: 'Личное',
    tags: ['планы'],
    pinned: true,
    body: [
      'Пн: лекции до 15:00, вечером — конспект.',
      'Вт: курсовая, собрать главу 2.',
      'Ср: практика по интерфейсам, лабораторная.',
      'Чт: встреча с научруком в 12:00.',
      'Пт: дочитать Нильсена, подготовить прототип.',
      'Сб: отдых.',
      'Вс: планёрка по спринту, сдать отчёт.',
    ].join('\n'),
    createdAt: '2026-11-18T07:20:00.000Z',
    updatedAt: '2026-11-18T08:50:00.000Z',
    deletedAt: null,
  },
  {
    title: 'Цитаты из книги',
    category: 'Личное',
    tags: ['книги'],
    pinned: false,
    body: [
      '«Простота — залог надёжности. Сложные системы ломаются чаще».',
      '«Хороший дизайн незаметен: пользователь думает, что так и должно быть».',
      '«Если функцию нельзя объяснить одной фразой, её, скорее всего, не будут использовать».',
    ].join('\n'),
    createdAt: '2026-11-15T17:00:00.000Z',
    updatedAt: '2026-11-15T18:30:00.000Z',
    deletedAt: null,
  },
  {
    title: 'Пароли от Wi-Fi',
    category: 'Личное',
    tags: ['доступы'],
    pinned: false,
    body: [
      'Библиотека: guest-2026',
      'Кафедра: design-lab',
      'Общежитие: dorm-24',
      'Коворкинг: cowork-notes',
    ].join('\n'),
    createdAt: '2026-11-12T10:00:00.000Z',
    updatedAt: '2026-11-12T11:00:00.000Z',
    deletedAt: null,
  },
  {
    title: 'Список продуктов',
    category: 'Покупки',
    tags: ['покупки'],
    pinned: false,
    body: [
      'Молоко, хлеб, яблоки, кофе.',
      'Творог и яйца для сырников.',
      'Курица, рис, огурцы, помидоры.',
      'Салфетки, мыло.',
    ].join('\n'),
    createdAt: '2026-11-14T08:40:00.000Z',
    updatedAt: '2026-11-14T09:25:00.000Z',
    deletedAt: null,
  },
  {
    title: 'Подарки на НГ',
    category: 'Покупки',
    tags: ['подарки', 'нг'],
    pinned: false,
    body: [
      'Маме — тёплый шарф и книга.',
      'Папе — термокружка и налобный фонарь.',
      'Подруге — настольная игра и набор открыток.',
      'Себе — новый блокнот и настольная лампа.',
    ].join('\n'),
    createdAt: '2026-11-10T13:30:00.000Z',
    updatedAt: '2026-11-10T14:45:00.000Z',
    deletedAt: null,
  },
  {
    title: 'Темы для эссе',
    category: 'Идеи',
    tags: ['эссе'],
    pinned: false,
    body: [
      'Интерфейсы для людей с ограниченными возможностями: доступность как норма.',
      'Как метрики влияют на дизайн: кейсы A/B-тестов.',
      'Этика тёмных паттернов: где заканчивается убеждение.',
      'Будущее голосовых интерфейсов в мобильных приложениях.',
    ].join('\n'),
    createdAt: '2026-11-11T14:00:00.000Z',
    updatedAt: '2026-11-11T15:10:00.000Z',
    deletedAt: null,
  },
  {
    title: 'Старый список покупок',
    category: 'Покупки',
    tags: ['покупки'],
    pinned: false,
    body: 'Молоко, хлеб, яблоки, сыр, макароны, кофе.',
    createdAt: '2026-11-17T09:00:00.000Z',
    updatedAt: '2026-11-17T10:00:00.000Z',
    deletedAt: '2026-11-18T09:30:00.000Z',
  },
  {
    title: 'Черновик эссе',
    category: 'Учёба',
    tags: ['эссе'],
    pinned: false,
    body: [
      'Наброски введения: интерфейсы окружают нас повсюду — от банкоматов до мобильных приложений.',
      'Цель работы — разобрать, как проектирование влияет на удобство и скорость решения задач пользователем.',
      '',
      '(черновик, не готово)',
    ].join('\n'),
    createdAt: '2026-11-19T18:00:00.000Z',
    updatedAt: '2026-11-19T20:10:00.000Z',
    deletedAt: '2026-11-20T10:05:00.000Z',
  },
  {
    title: 'Заметка без названия',
    category: null,
    tags: [],
    pinned: false,
    body: 'Пустая заметка — пригодится позже.',
    createdAt: '2026-11-14T10:00:00.000Z',
    updatedAt: '2026-11-14T11:11:00.000Z',
    deletedAt: '2026-11-15T08:00:00.000Z',
  },
  {
    title: 'Шпаргалка по CSS',
    category: 'Учёба',
    tags: ['css', 'вёрстка'],
    pinned: false,
    body: [
      'Flexbox: display: flex; justify-content: space-between; align-items: center;',
      'Grid: display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px;',
      'Липкая шапка: position: sticky; top: 0;',
      'Тень: box-shadow: 0 2px 8px rgba(16, 24, 40, 0.08);',
    ].join('\n'),
    createdAt: '2026-11-10T11:00:00.000Z',
    updatedAt: '2026-11-10T12:00:00.000Z',
    deletedAt: null,
  },
  {
    title: 'Фильмы на выходные',
    category: 'Личное',
    tags: ['фильмы'],
    pinned: false,
    body: [
      '«Игра в имитацию» — про Алана Тьюринга и расшифровку «Энигмы».',
      '«Она» — про отношения с искусственным интеллектом.',
      '«Социальная сеть» — история Facebook.',
      '«Первому игроку приготовиться» — про VR и виртуальные миры.',
    ].join('\n'),
    createdAt: '2026-11-08T18:00:00.000Z',
    updatedAt: '2026-11-08T19:20:00.000Z',
    deletedAt: null,
  },
];

async function main() {
  const passwordHash = await bcrypt.hash(DEMO_USER.password, 10);

  const user = await prisma.user.upsert({
    where: { email: DEMO_USER.email },
    update: { name: DEMO_USER.name, password: passwordHash },
    create: {
      email: DEMO_USER.email,
      name: DEMO_USER.name,
      password: passwordHash,
    },
  });

  // Полный сброс данных демо-пользователя — сид идемпотентен.
  await prisma.note.deleteMany({ where: { userId: user.id } });
  await prisma.category.deleteMany({ where: { userId: user.id } });
  await prisma.tag.deleteMany({ where: { userId: user.id } });

  const categoryIds = new Map();
  for (const category of CATEGORIES) {
    const created = await prisma.category.create({
      data: { ...category, userId: user.id },
    });
    categoryIds.set(category.name, created.id);
  }

  for (const note of NOTES) {
    await prisma.note.create({
      data: {
        userId: user.id,
        title: note.title,
        body: note.body,
        pinned: note.pinned,
        categoryId: note.category ? categoryIds.get(note.category) : null,
        createdAt: new Date(note.createdAt),
        updatedAt: new Date(note.updatedAt),
        deletedAt: note.deletedAt ? new Date(note.deletedAt) : null,
        tags: {
          create: note.tags.map((name) => ({
            tag: {
              connectOrCreate: {
                where: { userId_name: { userId: user.id, name } },
                create: { userId: user.id, name },
              },
            },
          })),
        },
      },
    });
  }

  const activeCount = NOTES.length - NOTES.filter((note) => note.deletedAt).length;
  const pinnedCount = NOTES.filter((note) => note.pinned).length;
  const trashedCount = NOTES.filter((note) => note.deletedAt).length;

  console.log('[seed] демо-данные готовы:');
  console.log(`[seed] пользователь: ${DEMO_USER.email} / ${DEMO_USER.password}`);
  console.log(`[seed] категорий: ${CATEGORIES.length}, заметок: ${NOTES.length} (активных ${activeCount}, закреплённых ${pinnedCount}, в корзине ${trashedCount})`);
}

main()
  .catch((error) => {
    console.error('[seed] ошибка:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
