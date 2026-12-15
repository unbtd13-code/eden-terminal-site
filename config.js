/* Настройки посадочной страницы. Здесь меняется то, что зависит от вас, а не от вёрстки. */
window.EDEN_LANDING = {
  /* Куда уходят заявки. Форма собирает текст и открывает чат t.me/<telegram> с готовым сообщением. */
  telegram: "mikky_bt",

  /* Адрес, который принимает заявку (POST, JSON): бот школы на Fly (bot/src/leads.js в проекте школы). Он кладёт заявку в свою базу
     и пишет администраторам в Telegram. Если адрес не ответил, страница сама предложит отправить заявку в чат Telegram.
     Пустая строка = только Telegram. Поля JSON: name, contact, experience, goal, utm, form, page, website (ловушка для роботов, пустая). */
  endpoint: "https://cryptoschool-oxapay-bot.fly.dev/lead",

  /* События для аналитики. Страница сама ничего не подключает. Если на ней есть Meta Pixel, Яндекс.Метрика
     или Google Tag Manager, события уйдут в fbq / ym / dataLayer. Номер счётчика Метрики: */
  yandexMetrikaId: null,

  /* Ссылки в подвале. null = не показывать. */
  termsUrl: null,
  privacyUrl: null
};
