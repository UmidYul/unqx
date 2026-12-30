const { prisma } = require("../db/prisma");
const { getManySettings, DEFAULT_SETTINGS } = require("./platform-settings");
const { CURRENT_SLUG_TOTAL_LIMIT } = require("./slug-capacity");
const { getPricingSettings, applySlugPriceMarkup } = require("./pricing-settings");
const { getSlugPricingConfig, calculateSlugPrice } = require("./slug-pricing");
const {
  listActiveFlashSales, selectBestFlashSaleForSlug, applyFlashSaleToPrice, resolveConditionLabel,
} = require("./flash-sales");

const fields = DEFAULT_SETTINGS.filter(item => item.group === "info");
const samples = ["LNZ482", "LNZ777", "AAA000"];
const dateFormat = new Intl.DateTimeFormat("ru-RU", {
  timeZone: "Asia/Tashkent", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit",
});

function revenueScenarios() {
  // Illustrative USD assumptions, independent of the live UZS checkout.
  const firstYearPerBuyer = 1 + 12 * 2;
  return [1, 10, 50, 100].map(percent => {
    const buyers = CURRENT_SLUG_TOTAL_LIMIT * percent / 100;
    return { percent, buyers, revenue: buyers * firstYearPerBuyer };
  });
}

async function getPublicInfo() {
  const [settings, pricing, config, sales, overrides, activeCount] = await Promise.all([
    getManySettings(fields.map(field => field.key)),
    getPricingSettings(),
    getSlugPricingConfig(),
    listActiveFlashSales(),
    prisma.slug.findMany({ where: { fullSlug: { in: samples } }, select: { fullSlug: true, price: true } }),
    prisma.slug.count({ where: { status: "active", ownerId: { not: null } } }),
  ]);
  const copy = Object.fromEntries(fields.map(({ key, value }) => [key, settings[key] ?? value]));
  const quotes = samples.map(slug => {
    const price = overrides.find(row => row.fullSlug === slug)?.price;
    const { total } = calculateSlugPrice({ letters: slug.slice(0, 3), digits: slug.slice(3), config });
    const basePrice = applySlugPriceMarkup(price ?? total, pricing).finalPrice;
    const sale = selectBestFlashSaleForSlug(sales, slug);
    return { slug, ...applyFlashSaleToPrice({ slug, basePrice, sale }) };
  });
  const promotions = sales.map(sale => ({
    label: sale.conditionType === "custom" ? "Отдельные комбинации" : resolveConditionLabel(sale),
    percent: Math.max(1, Math.min(95, Number(sale.discountPercent) || 0)),
    until: dateFormat.format(sale.endsAt),
  }));
  const faqs = [
    { question: "Нужен ли Premium для покупки UNQ?", answer: "Номер можно заказать отдельно. Premium добавляет темы оформления и расширенную аналитику визитки." },
    { question: "Как проверить цену и доступность номера?", answer: "Введите три латинские буквы и три цифры на главной странице. Если номер свободен, там же можно оставить заявку. Для отдельных серий потребуется согласование." },
    { question: copy.info_faq_question, answer: copy.info_faq_answer },
  ];
  return {
    copy, quotes, promotions, faqs, activeCount, checkedAt: dateFormat.format(new Date()),
    monthly: pricing.planPremiumMonthlyPriceUzs, yearly: pricing.planPremiumYearlyPriceUzs,
    capacity: CURRENT_SLUG_TOTAL_LIMIT,
    scenarios: copy.info_show_scenarios ? revenueScenarios() : [],
  };
}

module.exports = { getPublicInfo };
