const USD_RATE_URL = "https://cbu.uz/ru/arkhiv-kursov-valyut/json/USD/";
const RATE_TTL = 30 * 60 * 1000;
const MAX_PRICE = 9_000_000_000_000n;
let cachedRate;
let pendingRate;

function quoteError(message, status = 400) {
  return Object.assign(new Error(message), { status, p2p: true });
}

function parsePrice(value) {
  const cleaned = String(value ?? "").trim().replace(/\s/g, "");
  if (!/^\d{1,13}$/.test(cleaned)) throw quoteError("Укажите цену в сумах без копеек.");
  const amount = BigInt(cleaned);
  if (amount <= 0n || amount > MAX_PRICE) throw quoteError("Укажите допустимую цену номера.");
  return amount;
}

function makeQuote(price, rate) {
  const commission = (price + 5n) / 10n;
  return {
    price, commission, serviceFee: rate.serviceFee,
    total: price + commission + rate.serviceFee,
    rateDate: rate.date,
  };
}

function parseUsdRate(rows) {
  const usd = Array.isArray(rows) && rows.find((row) => row.Ccy === "USD");
  const rate = String(usd?.Rate || "").match(/^(\d{1,7})(?:\.(\d{1,6}))?$/);
  const nominal = String(usd?.Nominal || "");
  const date = String(usd?.Date || "");
  if (!rate || !/^[1-9]\d{0,3}$/.test(nominal) || !/^\d{2}\.\d{2}\.\d{4}$/.test(date)) {
    throw new Error("Invalid CBU USD rate");
  }
  const fraction = rate[2] || "";
  const denominator = 10n ** BigInt(fraction.length) * BigInt(nominal);
  const serviceFee = (10n * BigInt(rate[1] + fraction) + denominator / 2n) / denominator;
  if (serviceFee <= 0n) throw new Error("Invalid CBU service fee");
  return { serviceFee, date };
}

async function getUsdRate() {
  if (cachedRate && Date.now() - cachedRate.fetchedAt < RATE_TTL) return cachedRate;
  if (!pendingRate) {
    pendingRate = (async () => {
      try {
        const response = await fetch(USD_RATE_URL, { signal: AbortSignal.timeout(3500) });
        if (!response.ok) throw new Error("CBU rate unavailable");
        cachedRate = { ...parseUsdRate(await response.json()), fetchedAt: Date.now() };
        return cachedRate;
      } catch {
        throw quoteError("Курс доллара временно недоступен. Попробуйте ещё раз чуть позже.", 503);
      } finally {
        pendingRate = null;
      }
    })();
  }
  return pendingRate;
}

module.exports = { getUsdRate, makeQuote, parsePrice, parseUsdRate, quoteError };
