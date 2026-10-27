# Подключение сообщений клиентам: SMS, Telegram, WhatsApp

Пока ключей нет, все каналы работают в демо-режиме: сообщения только записываются в журнал
(«Сообщения → Отправленные»), никому ничего не уходит. Каждый канал подключается отдельно,
порядок любой. После подключения:

1. Впишите переменные в `.env.local` на сервере и перезапустите приложение.
2. Поставьте `MESSAGES_AUTO_SEND_ENABLED=true`.
3. В админке «Сообщения → Настройки» включите «Автоматическая отправка».
4. Проверьте на своём номере: запись на сайте → подтверждение в админке → сообщение.

Если канал клиента не сработал (клиент не открыл бота, номера нет в WhatsApp, ошибка), сообщение
автоматически уходит по SMS.

---

## 1. SMS с телефона врача (SMS Gateway for Android)

Приложение с открытым кодом, лицензия Apache-2.0, сайт <https://sms-gate.app>, код
<https://github.com/capcom6/android-sms-gateway>. Проверено 17.10.2026: последний релиз v1.77.3
от 12.10.2026, проект активно поддерживается. SMS уходят с SIM-карты врача по обычному тарифу
оператора.

**Что нужно:** отдельный Android-телефон (Android 5+; лучше не основной телефон врача), SIM-карта с
пакетом SMS, постоянная зарядка и интернет (Wi-Fi или мобильный).

1. Установите приложение «SMS Gateway for Android» из Google Play (или APK со страницы Releases на
   GitHub). Разрешите ему отправку и чтение SMS.
2. В приложении включите **Cloud Server** и нажмите **Offline** — телефон подключится к облаку
   и станет «Online».
3. В разделе Cloud Server появятся **логин и пароль**:
   - логин → `SMSGATE_USERNAME`
   - пароль → `SMSGATE_PASSWORD`
4. В настройках приложения: **Settings → Webhooks → Signing Key** — задайте длинную случайную
   строку → `SMSGATE_WEBHOOK_SIGNING_KEY`.
5. В `.env.local`: `SMS_PROVIDER=smsgate` (адрес `SMSGATE_URL` по умолчанию —
   `https://api.sms-gate.app/3rdparty/v1/messages`, менять не нужно).
6. Подключите ответы клиентов («1», «2», причина, STOP). Выполните с любого компьютера
   (подставьте логин, пароль и домен):

   ```bash
   curl -u ЛОГИН:ПАРОЛЬ -H "Content-Type: application/json" \
     -d '{"url":"https://ДОМЕН/api/sms/webhook","event":"sms:received"}' \
     https://api.sms-gate.app/3rdparty/v1/webhooks

   curl -u ЛОГИН:ПАРОЛЬ -H "Content-Type: application/json" \
     -d '{"url":"https://ДОМЕН/api/sms/webhook","event":"sms:failed"}' \
     https://api.sms-gate.app/3rdparty/v1/webhooks
   ```

7. На телефоне: **Настройки → Батарея → для этого приложения «Без ограничений»**, отключите
   автоматическое обновление системы ночью. Телефон должен быть всегда на зарядке.
8. Проверка: запишитесь на сайте со своего номера и подтвердите запись в админке — придёт SMS.
   Ответьте «1» на напоминание — в карточке записи появится «Придёт».

**Стоимость SMS.** Армянский и русский текст — 70 символов в одной SMS (67 в каждой части
длинной). Длину каждого шаблона видно на вкладке «Сообщения → Шаблоны». Короткие тексты — дешевле.

---

## 2. Telegram-бот для клиентов

Это **второй бот**, отдельный от бота врача. Бот не может написать человеку первым, поэтому
после записи (если клиент выбрал Telegram) сайт показывает ссылку «Открыть Telegram»; клиент
нажимает **Start** — и дальше напоминания с кнопками «Приду / Не приду» приходят туда.
Кто не нажал Start, получает SMS.

1. В Telegram откройте **@BotFather** → `/newbot`.
2. Имя (видят клиенты), например «Dr. Edgar — запись». Username, например `dr_edgar_clinic_bot`.
3. BotFather пришлёт **токен** → `TELEGRAM_CLIENT_BOT_TOKEN`.
   Username без `@` → `TELEGRAM_CLIENT_BOT_USERNAME`.
4. Придумайте длинную случайную строку (только латиница, цифры, `_` и `-`) →
   `TELEGRAM_CLIENT_WEBHOOK_SECRET`.
5. По желанию в @BotFather: `/setuserpic` (логотип), `/setdescription` (короткое описание на трёх
   языках).
6. После запуска сайта на домене один раз откройте в браузере (подставьте токен, домен и секрет):

   ```
   https://api.telegram.org/botТОКЕН/setWebhook?url=https://ДОМЕН/api/telegram/client-webhook&secret_token=СЕКРЕТ
   ```

   Ответ должен быть `"ok":true`.
7. Проверка: запишитесь на сайте с выбранным Telegram → нажмите ссылку → Start → бот ответит
   «Теперь напоминания будут приходить сюда».

Бот врача настраивается так же, но его переменные — `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`
(врач пишет боту, chat id можно узнать у @userinfobot), `TELEGRAM_WEBHOOK_SECRET`, вебхук —
`https://ДОМЕН/api/telegram/webhook`.

---

## 3. WhatsApp Cloud API (Meta)

Самый долгий канал: нужна проверка бизнеса и утверждение шаблонов в Meta (от нескольких дней до
2–3 недель). Пока WhatsApp не подключён, клиенты, выбравшие WhatsApp, получают SMS.

**Что нужно:** аккаунт Facebook врача или клиники, **отдельный номер телефона** для WhatsApp
Business API (номер, который уже используется в обычном WhatsApp, придётся оттуда удалить —
лучше взять новый), документы клиники для проверки бизнеса.

1. **Meta Business**: <https://business.facebook.com> → создать портфолио компании → Настройки
   компании → **Центр безопасности → Подтверждение компании** (загрузить документы).
2. **Приложение**: <https://developers.facebook.com> → My Apps → **Create App** → тип **Business**
   → добавить продукт **WhatsApp**.
3. **Номер**: WhatsApp → API Setup → **Add phone number** → подтвердить кодом по SMS/звонку.
   Скопируйте **Phone number ID** → `WHATSAPP_PHONE_NUMBER_ID`.
4. **Постоянный токен**: Настройки компании → Пользователи → **Системные пользователи** →
   добавить (роль Admin) → **Generate token** для приложения с правами `whatsapp_business_messaging`
   и `whatsapp_business_management`, срок «никогда» → `WHATSAPP_ACCESS_TOKEN`.
   (Временный токен со страницы API Setup живёт 24 часа — для работы не подходит.)
5. **App Secret**: приложение → Settings → Basic → App Secret → `WHATSAPP_APP_SECRET`.
6. **Вебхук**: WhatsApp → Configuration → Webhook → Edit:
   - Callback URL: `https://ДОМЕН/api/whatsapp/webhook`
   - Verify token: придумайте строку → `WHATSAPP_VERIFY_TOKEN` (сначала впишите её в `.env.local`
     и перезапустите приложение, потом нажмите Verify)
   - Webhook fields → подпишитесь на **messages**.
7. **Шаблоны** (WhatsApp Manager → Message templates → Create), категория **Utility**, для каждого
   языка (русский, английский и армянский, если Meta его предлагает; иначе см. ниже):

   | Шаблон | Текст (пример, ru) | Переменные | Кнопки | Переменная окружения |
   |---|---|---|---|---|
   | `booking_reminder` | Здравствуйте, {{1}}! Напоминаем: {{2}} в {{3}} вы записаны к Dr. Edgar. Придёте? | 1 — имя, 2 — дата, 3 — время | Quick reply: «Приду», «Не приду» (именно в этом порядке) | `WHATSAPP_TEMPLATE_REMINDER` |
   | `birthday_greeting` (категория Marketing) | {{1}}, поздравляем вас с днём рождения! Dr. Edgar дарит вам скидку {{2}} — она действует до {{3}}. | 1 — имя, 2 — скидка, 3 — дата | нет | `WHATSAPP_TEMPLATE_BIRTHDAY` |
   | `clinic_message` | Сообщение от клиники Dr. Edgar: {{1}} | 1 — текст | нет | `WHATSAPP_TEMPLATE_GENERIC` |

   В переменную окружения записывается **имя** шаблона. Если армянского языка в списке Meta нет,
   армянским клиентам шаблон уйдёт на языке из `WHATSAPP_TEMPLATE_LANGUAGES` (например
   `hy:ru,ru:ru,en:en` — армянским клиентам по-русски).
8. **Оплата**: в WhatsApp Manager → Payment settings добавьте карту. Meta берёт плату за
   сообщения, которые начинает клиника (напоминания, поздравления); ответы в течение 24 часов после
   сообщения клиента — бесплатно. Актуальные цены для Армении — на странице Pricing у Meta.
9. Проверка: клиент с выбранным WhatsApp, подтверждённая запись на завтра → в 18:00 придёт шаблон с
   кнопками; нажмите «Приду» → в карточке записи «Придёт».

---

## Переменные `.env.local` (названия)

```
ADMIN_PASSWORD
ADMIN_SESSION_SECRET
DEMO_MODE
CLINIC_TIMEZONE
STORAGE_DIR
BACKUP_DIR
BACKUP_KEEP_DAYS
BACKUP_ENCRYPTION_KEY
SCHEDULER_ENABLED
MESSAGES_AUTO_SEND_ENABLED

TELEGRAM_BOT_TOKEN
TELEGRAM_CHAT_ID
TELEGRAM_WEBHOOK_SECRET
TELEGRAM_CLIENT_BOT_TOKEN
TELEGRAM_CLIENT_BOT_USERNAME
TELEGRAM_CLIENT_WEBHOOK_SECRET

SMS_PROVIDER
SMSGATE_URL
SMSGATE_USERNAME
SMSGATE_PASSWORD
SMSGATE_WEBHOOK_SIGNING_KEY
SMS_DEFAULT_COUNTRY
SMS_DEFAULT_COUNTRY_CODE
SMS_SENDER_PHONE

WHATSAPP_ACCESS_TOKEN
WHATSAPP_PHONE_NUMBER_ID
WHATSAPP_APP_SECRET
WHATSAPP_VERIFY_TOKEN
WHATSAPP_API_VERSION
WHATSAPP_TEMPLATE_REMINDER
WHATSAPP_TEMPLATE_BIRTHDAY
WHATSAPP_TEMPLATE_GENERIC
WHATSAPP_TEMPLATE_LANGUAGES

GOOGLE_CALENDAR_ENABLED
GOOGLE_CALENDAR_ID
GOOGLE_CLIENT_EMAIL
GOOGLE_PRIVATE_KEY
```

Все переменные с пояснениями — в `.env.example`.
