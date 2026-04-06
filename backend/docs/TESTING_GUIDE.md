# Руководство по тестированию InstaBot MVP

## Предварительные требования

1. Запущены PostgreSQL и Redis:
   ```bash
   cd ai_bot
   docker-compose -f docker-compose.dev.yml up -d
   ```

2. Backend запущен:
   ```bash
   cd ai_bot/backend
   cp .env.example .env
   # Заполнить ANTHROPIC_API_KEY в .env
   npm install
   npx prisma migrate dev --name init
   npx prisma db seed
   npm run dev
   ```

3. Frontend запущен (в отдельном терминале):
   ```bash
   cd ai_bot/frontend
   cp .env.example .env
   npm install
   npm run dev
   ```

4. Тестовые учётные данные:
   - **Email:** `admin@test.com`
   - **Пароль:** `password123`

---

## Сценарий 1: Полный flow без Instagram

Цель: проверить весь путь от логина до получения ответа бота без реального Instagram.

### Шаг 1 — Авторизация

1. Откройте `http://localhost:5173/login`
2. Введите `admin@test.com` / `password123`
3. Нажмите "Войти"
4. Ожидаемый результат: редирект на Dashboard, отображается статистика из seed данных

### Шаг 2 — Проверка Dashboard

1. Убедитесь что отображаются 4 карточки со статистикой
2. График активности по часам должен содержать данные
3. Переключите период: 7д / 30д — данные обновляются

### Шаг 3 — Работа с клиентами

1. Перейдите в раздел "Clients"
2. Должны отобразиться 2 тестовых клиента (из seed данных)
3. Нажмите на первого клиента — откроется страница деталей

### Шаг 4 — Настройка FAQ

1. На странице клиента откройте вкладку "FAQ"
2. Добавьте новую запись:
   - Вопрос: `Сколько стоит доставка?`
   - Ответ: `Доставка по Алматы — 500 тенге, по Казахстану — от 1500 тенге.`
   - Приоритет: `1`
3. Нажмите "Сохранить"
4. Новая FAQ должна появиться в списке

### Шаг 5 — Включение бота

1. Откройте вкладку "Настройки" на странице клиента
2. Включите переключатель "Бот активен"
3. Нажмите "Сохранить"
4. Убедитесь что изменения сохранились (перезагрузите страницу)

### Шаг 6 — Тестовое сообщение через API

Отправьте тестовое сообщение через curl (замените `CLIENT_ID` на реальный ID клиента):

```bash
# Получить список клиентов
curl -s http://localhost:3001/api/clients \
  -H "Authorization: Bearer YOUR_TOKEN" | jq '.[0].id'

# Отправить тестовое сообщение
curl -X POST http://localhost:3001/api/webhook/test \
  -H "Content-Type: application/json" \
  -d '{
    "clientId": "CLIENT_ID",
    "userMessage": "Привет! Сколько стоит доставка?"
  }'
```

Ожидаемый ответ:
```json
{
  "botResponse": "Доставка по Алматы — 500 тенге...",
  "tokensUsed": 150,
  "latencyMs": 800
}
```

> **Важно:** Для работы этого endpoint необходим валидный `ANTHROPIC_API_KEY` в `.env`.

### Шаг 7 — Проверка диалога

1. Вернитесь на страницу клиента, вкладка "Диалоги"
2. Должен появиться новый диалог с `test_user_dev`
3. Откройте диалог — увидите сообщение пользователя и ответ бота

---

## Сценарий 2: Режим «Только нерабочее время»

Цель: проверить что бот отвечает только в нерабочие часы.

### Шаг 1 — Настройка клиента

1. Откройте страницу клиента, вкладка "Настройки"
2. Установите:
   - Бот активен: **включён**
   - Только нерабочее время: **включён**
   - Рабочий день с: **9**
   - Рабочий день до: **21**
3. Сохраните настройки

### Шаг 2 — Проверка в рабочее время

Если текущее время в Алматы (UTC+5) между 9:00 и 21:00:

```bash
curl -X POST http://localhost:3001/api/webhook/test \
  -H "Content-Type: application/json" \
  -d '{
    "clientId": "CLIENT_ID",
    "userMessage": "Привет, какие у вас размеры?"
  }'
```

> **Примечание:** Тестовый endpoint `/api/webhook/test` обходит проверку offHoursOnly.
> Для полноценной проверки используйте webhook endpoint с mock данными:

```bash
curl -X POST http://localhost:3001/api/webhook \
  -H "Content-Type: application/json" \
  -d '{
    "object": "instagram",
    "entry": [{
      "id": "page_id",
      "time": 1700000000,
      "messaging": [{
        "sender": { "id": "test_user_1" },
        "recipient": { "id": "INSTAGRAM_ACCOUNT_ID" },
        "timestamp": 1700000000,
        "message": { "mid": "test_mid_001", "text": "Привет" }
      }]
    }]
  }'
```

### Шаг 3 — Проверка в нерабочее время

Если текущее время в Алматы после 21:00 или до 9:00 — бот должен ответить.

Для проверки без ожидания ночи, временно измените `workdayEnd` на час раньше текущего через PATCH:

```bash
curl -X PATCH http://localhost:3001/api/clients/CLIENT_ID \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "workdayEnd": CURRENT_HOUR }'
```

После этого повторите отправку сообщения через webhook — бот должен ответить.

---

## Сценарий 3: Передача менеджеру (Handoff)

Цель: проверить что при определённых сообщениях бот передаёт диалог менеджеру.

### Шаг 1 — Отправить триггерное сообщение

```bash
curl -X POST http://localhost:3001/api/webhook/test \
  -H "Content-Type: application/json" \
  -d '{
    "clientId": "CLIENT_ID",
    "userMessage": "Хочу вернуть товар, он бракованный"
  }'
```

Ожидаемый ответ бота должен содержать информацию о передаче менеджеру.

> **Примечание:** Handoff срабатывает когда AI модель возвращает `{"handoff": true}`.
> Это зависит от системного промпта, где указано правило:
> "Если покупатель просит возврат, жалуется или хочет связаться с менеджером — верни JSON: `{handoff: true}`"

### Шаг 2 — Проверить статус диалога

```bash
# Получить список диалогов
curl -s http://localhost:3001/api/clients/CLIENT_ID/conversations \
  -H "Authorization: Bearer YOUR_TOKEN" | jq '.data[] | {id, status, handedOff}'
```

Диалог должен иметь:
- `status`: `"HANDED_OFF"`
- `handedOff`: `true`

### Шаг 3 — Проверить на Dashboard

1. Откройте Dashboard
2. Счётчик "Передано менеджеру" должен увеличиться

### Шаг 4 — Вернуть диалог в работу

```bash
curl -X PATCH http://localhost:3001/api/clients/CLIENT_ID/conversations/CONVERSATION_ID \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "status": "resolved" }'
```

---

## Сценарий 4: Проверка статистики

Цель: убедиться что DailyStats обновляются после обработки сообщений.

### Шаг 1 — Отправить несколько тестовых сообщений

```bash
for i in $(seq 1 5); do
  curl -X POST http://localhost:3001/api/webhook/test \
    -H "Content-Type: application/json" \
    -d "{
      \"clientId\": \"CLIENT_ID\",
      \"userMessage\": \"Тестовое сообщение $i\"
    }"
  sleep 1
done
```

### Шаг 2 — Проверить статистику через API

```bash
curl -s http://localhost:3001/api/clients/CLIENT_ID/stats?period=7d \
  -H "Authorization: Bearer YOUR_TOKEN" | jq '.summary'
```

Ожидаемые поля:
```json
{
  "totalMessages": 10,
  "botAnswered": 5,
  "botRate": 50,
  "offHoursMessages": 0
}
```

### Шаг 3 — Проверить на Dashboard

1. Откройте Dashboard в браузере
2. Данные статистики должны обновиться
3. Проверьте графики:
   - График активности по часам — текущий час должен показывать увеличение
   - Таблица DailyStats — сегодняшняя дата должна содержать новые данные

### Шаг 4 — Проверить через Prisma Studio

```bash
cd ai_bot/backend
npx prisma studio
```

Откройте `http://localhost:5555`, перейдите в таблицу `daily_stats` и проверьте записи за сегодня.

---

## Автоматизированные тесты

### Запуск unit/integration тестов

```bash
cd ai_bot/backend
npm test
```

Все тесты должны пройти зелёными. Тесты используют моки и не требуют запущенной БД.

### Запуск тестов с coverage

```bash
cd ai_bot/backend
npx jest --coverage
```

### Postman коллекция

1. Откройте Postman
2. Импортируйте файл `api.postman.json` из корня backend
3. Запустите коллекцию Auth -> Login первым — токен сохранится автоматически
4. Далее запускайте любые запросы — авторизация подставится из переменных

---

## Проверка Health Check

```bash
curl http://localhost:3001/api/health
```

Ожидаемый ответ:
```json
{
  "status": "ok",
  "timestamp": "2025-01-15T12:00:00.000Z"
}
```

---

## Известные ограничения MVP

1. **Тестовый webhook endpoint** (`/api/webhook/test`) не проверяет `offHoursOnly` и `botEnabled` — он предназначен для прямого тестирования AI ответов
2. **Meta API** — для реальной работы с Instagram нужны `META_APP_ID`, `META_APP_SECRET` из Meta Developer Dashboard и подписка на webhook
3. **ANTHROPIC_API_KEY** — обязателен для генерации AI ответов. Без него тестовые сообщения будут падать с ошибкой
4. **Cron jobs** обновляют DailyStats каждые 5 минут — для немедленного обновления статистики подождите или перезапустите сервер
