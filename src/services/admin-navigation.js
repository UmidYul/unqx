const sections = [
  { label: "Работа", icon: "home", items: [
    ["analytics", "Обзор", "chart", null, "аналитика метрики выручка"],
    ["orders", "Заявки", "list", "orders", "заказы статусы оплата"],
    ["credits", "Кредиты", "wallet", null, "просрочки график платежей"],
    ["subscriptions", "Подписки", "verified", null, "премиум срок продление аннулирование сброс тем"],
    ["purchases", "Покупки", "wallet", null, "услуги операции"],
    ["donations", "Взносы и Leaders", "star", null, "донаты"],
    ["payment-cards", "Страницы оплаты", "card", null, "payment реквизиты"],
  ] },
  { label: "Резиденты", icon: "people", items: [
    ["users", "Пользователи", "people"],
    ["accounts", "Аккаунты и доступ", "lock"],
    ["cards", "Визитки", "card"],
    ["slugs", "Номера UNQ", "numbers", null, "slug идентификаторы"],
    ["directory", "Каталог резидентов", "list", null, "видимость каталог"],
    ["score", "UNQ Score", "chart"],
  ] },
  { label: "Модерация", icon: "verified", items: [
    ["reports", "Жалобы", "bell", null, "репорты"],
    ["posts", "Публикации", "posts", null, "посты"],
    ["testimonials", "Отзывы", "comment"],
    ["verification", "Верификация", "verified"],
    ["badges", "Значки", "star", null, "бейджи"],
    ["limited", "Лимитированные значки", "gift"],
    ["pets", "Питомцы", "heart", "pets", "животные"],
  ] },
  { label: "Продвижение", icon: "gift", items: [
    ["promocodes", "Промокоды", "gift", null, "promo codes скидка"],
    ["flash-sales", "Быстрые акции", "gift", null, "flash sale срок акции"],
    ["auctions", "Аукционы", "chart"],
    ["drops", "Дропы", "gift"],
    ["leaderboard", "Рейтинг визиток", "chart", null, "лидерборд"],
    ["referrals", "Приглашения", "link", null, "рефералы"],
    ["broadcasts", "Рассылки", "bell", null, "уведомления push"],
  ] },
  { label: "Оформление", icon: "edit", items: [
    ["banner", "Баннер главной", "eye"],
    ["advertisements", "Рекламные размещения", "card"],
    ["themes", "Темы визиток", "edit"],
    ["event-cards", "Выпуски визиток", "card", null, "ивентовые карты"],
    ["music", "Музыкальный каталог", "list"],
  ] },
  { label: "Система", icon: "settings", items: [
    ["settings", "Настройки", "settings", null, "тарифы цена контакты обслуживание"],
    ["managers", "Менеджеры", "user"],
    ["activity", "Активность пользователей", "eye"],
    ["logs", "Журналы системы", "list", null, "логи журнал ошибок"],
  ] },
];
const managerTabs = new Set(["users", "orders", "credits", "payment-cards", "posts", "verification", "badges", "pets"]);

function getStaffNavigation(role) {
  return sections.map((section) => ({
    ...section,
    items: section.items
      .filter(([id]) => role === "admin" || (role === "manager" && managerTabs.has(id)))
      .map(([id, label, icon, badge, keywords]) => ({ id, label, icon, badge, keywords })),
  })).filter((section) => section.items.length > 0);
}

function resolveStaffTab(role, requested) {
  const value = requested === "slug" ? "slugs" : requested;
  const available = getStaffNavigation(role).some((section) => section.items.some(({ id }) => id === value));
  return available ? value : (role === "manager" ? "users" : "analytics");
}

module.exports = { getStaffNavigation, resolveStaffTab };
