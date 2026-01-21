# Telegram Analytics Bot

Telegram бот с веб-интерфейсом для сбора статистики сообщений и AI-анализа пользователей.

## � Запуск проекта

### Требования
- Docker и Docker Compose
- Telegram Bot Token
- Google Gemini API Key

### Настройка

1. **Клонируйте репозиторий:**
```bash
git clone <repository-url>
cd telegram-analytics-bot
```

2. **Создайте файл .env:**
```bash
cp .env.example .env
```

3. **Заполните переменные окружения:**
```env
TELEGRAM_BOT_TOKEN=your_bot_token_from_botfather
GEMINI_API_KEY=your_gemini_api_key
DATABASE_URL=postgresql://postgres:postgres@postgres:5432/telegram_analytics
REDIS_URL=redis://redis:6379
CACHE_TTL=1200
```

4. **Запустите проект:**
```bash
docker-compose up --build
```

5. **Доступные сервисы:**
- Telegram Bot — готов к работе в чатах
- Web-интерфейс — http://localhost:3000
- Bot API — http://localhost:3001

### Команды бота
- `/start` — информация о боте
- `/stats` — статистика чата с фильтрами (сегодня/неделя/месяц/всё время)
- `/analyze @username` — AI-анализ стиля общения пользователя
- `/toxic` — определение токсичных пользователей через AI

## 🏗️ Архитектура

### Структура проекта
```
telegram-analytics-bot/
├── bot/
│   ├── models/              # User, Message - работа с БД
│   ├── services/            # Бизнес-логика (cache, stats, gemini)
│   ├── tests/               # Unit-тесты (Vitest)
│   ├── config.js            # Конфигурация приложения
│   └── index.js             # Telegram bot + Express API
├── web/
│   ├── components/          # React компоненты (AnalyzeForm, AnalyzeResult)
│   ├── lib/                 # API клиент для запросов к bot
│   ├── pages/
│   │   ├── api/user.js      # Next.js API route (прокси к bot)
│   │   └── index.tsx        # Главная страница
│   └── styles/              # CSS
└── docker-compose.yml       # 4 сервиса: postgres, redis, bot, web
```

### Технологии

**Backend (bot):**
- **Node.js 18** — среда выполнения
- **Telegraf** — фреймворк для Telegram Bot API
- **Express** — REST API для web
- **PostgreSQL** — хранение пользователей и сообщений
- **Redis** — кэширование статистики (TTL 20 мин)
- **Gemini API** — AI-анализ текстов
- **Vitest** — unit-тестирование

**Frontend (web):**
- **Next.js 14** — React фреймворк с SSR
- **TypeScript** — типизация

**Инфраструктура:**
- **Docker Compose** — оркестрация 4 сервисов
- **PostgreSQL 13** — база данных
- **Redis 7** — кэш

### Почему эти технологии?

- **Telegraf** — самая популярная библиотека для Telegram ботов на Node.js
- **Redis** — быстрый кэш для часто запрашиваемых статистик
- **Gemini API** — бесплатный tier (15 req/min) для AI-анализа
- **Next.js** — out-of-the-box SSR, API routes, оптимизация
- **Docker** — одинаковое окружение на dev и prod

## 🎯 Принятые решения

### 1. Разделение bot и web
**Решение:** Bot имеет Express API на порту 3001, web делает к нему запросы.

**Почему:** Избежать дублирования кода (models, services). Web — только UI, вся логика в bot.

### 2. Компонентная архитектура в React
**Решение:** Форма и результат вынесены в `AnalyzeForm.tsx` и `AnalyzeResult.tsx`.

**Почему:** Single Responsibility Principle — каждый компонент отвечает за одно.

### 3. Тесты в отдельной папке
**Решение:** `bot/tests/` вместо `bot/services/*.test.js`.

**Почему:** Четкое разделение prod/test кода, проще исключить из Docker образа.

### 4. API клиент в web
**Решение:** `web/lib/apiClient.js` с методами `post()` и `get()`.

**Почему:** Единая точка для HTTP запросов, легко добавить retry/auth.

### 5. Кэширование в Redis
**Решение:** Статистика и токсичность кэшируются на 20 минут.

**Почему:** Запросы к БД (TOP 100 users × 1000 messages) медленные, Gemini API имеет rate limits.

### Сложности и решения

**Проблема:** Gemini модели возвращали 404.
**Решение:** Переключились на `gemini-3-4b-it` из списка доступных моделей.

**Проблема:** Bot не читал сообщения в группе.
**Решение:** Отключить Privacy Mode в BotFather + права администратора.

**Проблема:** Docker volumes перезаписывали node_modules.
**Решение:** Убрали volumes, используем `npm install --omit=dev` в Dockerfile.

## 🤖 Использование AI

### AI-инструменты
- **GitHub Copilot** — основной инструмент разработки
- **Claude (в VS Code)** — архитектурные решения и рефакторинг

### Где AI помог больше всего

1. **Генерация boilerplate кода:**
   - Модели БД с правильными индексами
   - Docker Compose конфигурация
   - Unit-тесты с моками

2. **Рефакторинг:**
   - Вынос компонентов в React
   - Создание API клиента
   - Упрощение структуры web

3. **Debugging:**
   - Проблемы с Gemini API (404, 429 ошибки)
   - SQL запросы с JOIN и агрегацией
   - Настройка Docker volumes

### Доработки сгенерированного кода

- **Структура БД:** AI предложил без индексов, добавили вручную для производительности
- **Кэширование:** AI использовал `flushDb()`, заменили на `keys()` + `del()` с паттерном
- **Тесты:** AI создал тесты в сервисах, перенесли в `tests/` по best practices
- **БЭМ методология:** AI не знал про модификаторы через `_`, исправили вручную

### Оценка экономии времени

**Без AI:** ~16-20 часов
**С AI:** ~4-6 часов

**Экономия:** ~70-75%

AI сэкономил время на:
- Настройке инфраструктуры (Docker, БД)
- Написании рутинного кода (models, CRUD)
- Создании тестов
- Поиске решений типичных проблем

Ручная работа потребовалась для:
- Архитектурных решений
- Оптимизации запросов
- Специфики проекта (БЭМ, структура API)
5. Данные хранятся в PostgreSQL и сохраняются между перезапусками
