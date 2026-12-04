const { createCipheriv, createDecipheriv, hkdfSync, randomBytes } = require("node:crypto");
const { quoteError } = require("./p2p-quote");

function derivePayoutKey(secret) {
  if (typeof secret !== "string" || Buffer.byteLength(secret) < 32) return null;
  return Buffer.from(hkdfSync("sha256", secret, "UNQX", "P2P payout card encryption v1", 32)).toString("hex");
}

function normalizePayoutCard(value) {
  const card = String(value ?? "").trim().replace(/[ -]/g, "");
  if (!/^\d{16,19}$/.test(card)) throw quoteError("Введите номер карты для выплаты.");
  return card;
}

function encryptPayoutCard(card, listingId, secret) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", Buffer.from(secret, "hex"), iv);
  cipher.setAAD(Buffer.from(listingId));
  const encrypted = Buffer.concat([cipher.update(card, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), encrypted].map((part) => part.toString("base64url")).join(".");
}

function decryptPayoutCard(value, listingId, secret) {
  const [iv, tag, encrypted] = value.split(".").map((part) => Buffer.from(part, "base64url"));
  const decipher = createDecipheriv("aes-256-gcm", Buffer.from(secret, "hex"), iv);
  decipher.setAAD(Buffer.from(listingId));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
}

module.exports = { derivePayoutKey, normalizePayoutCard, encryptPayoutCard, decryptPayoutCard };
