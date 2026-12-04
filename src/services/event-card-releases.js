const fs = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");
const sharp = require("sharp");
const { Prisma } = require("@prisma/client");

const { env } = require("../config/env");
const { prisma, prismaPool } = require("../db/prisma");
const catalogueMigration = require("../../migrations/112_add_event_card_catalogue_fields");
const idMigration = require("../../migrations/113_standardize_event_card_public_ids");

const EVENT_CARD_DIR = path.join(env.PUBLIC_DIR, "uploads", "event-cards");
const SUPPORTED_FORMATS = new Set(["jpeg", "png", "webp"]);
const CARD_IMAGE_SIZE = { width: 1440, height: 905 };
const PREVIEW_IMAGE_SIZE = { width: 384, height: 241 };
const DEFAULT_EVENT_CARD_PRICE = 200_000;
const CARD_COLUMNS = Prisma.sql`
  id, public_id AS "publicId", price_uzs AS "priceUzs", title, description,
  image_front_url AS "imageFrontUrl", image_back_url AS "imageBackUrl", created_at AS "createdAt"
`;
const LEGACY_CARD_COLUMNS = Prisma.sql`
  id, title, description, image_front_url AS "imageFrontUrl",
  image_back_url AS "imageBackUrl", created_at AS "createdAt"
`;
let preparingStorage;

async function prepareStorage() {
  const check = `
    SELECT to_regclass('unqx_event_card_releases_public_id_uidx') IS NOT NULL AS "hasCatalogueFields",
           EXISTS (
             SELECT 1 FROM pg_constraint
             WHERE conrelid = to_regclass('unqx_event_card_releases')
               AND conname = 'unqx_event_card_public_id_format'
           ) AS "hasStandardIds"
  `;
  if ((await prismaPool.query(check)).rows[0].hasStandardIds) return;
  const client = await prismaPool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL lock_timeout = '2s'");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", ["unqx_schema_migrations"]);
    const [state] = (await client.query(check)).rows;
    if (!state.hasCatalogueFields) await catalogueMigration.up(client);
    if (!state.hasStandardIds) await idMigration.up(client);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

function ensureEventCardStorage() {
  preparingStorage ||= prepareStorage().catch((error) => {
    preparingStorage = null;
    throw error;
  });
  return preparingStorage;
}

function cardError(message, status) {
  return Object.assign(new Error(message), { status });
}

function normalizeEventCardFields({ title, description, publicId, priceUzs }) {
  const name = String(title || "").trim();
  const code = String(publicId || "").trim().toUpperCase();
  const amount = String(priceUzs ?? "").replace(/\s/g, "");
  if (!name || name.length > 220) throw cardError("Введите название или номер UNQ (до 220 символов).", 400);
  if (!/^UQXC-[0-9]{5}$/.test(code) || code === "UQXC-00000") {
    throw cardError("Введите ID карты в формате UQXC-00001.", 400);
  }
  if (!/^\d{1,10}$/.test(amount) || Number(amount) < 1 || Number(amount) > 2_147_483_647) {
    throw cardError("Введите цену в сумах целым положительным числом.", 400);
  }
  return { title: name, description: String(description || "").trim(), publicId: code, priceUzs: Number(amount) };
}

function normalizeEventCardWriteError(error) {
  const databaseCode = error?.meta?.code || error?.meta?.driverAdapterError?.cause?.originalCode;
  if (error?.code === "P2002" || databaseCode === "23505") {
    return cardError("Этот ID уже используется другой картой.", 409);
  }
  return error;
}

function thumbnailPath(frontPath) {
  return /^\/uploads\/event-cards\/event_card_v2_front_[a-f0-9]{32}\.webp$/.test(frontPath)
    ? frontPath.replace("_front_", "_preview_") : null;
}

function isEventCardStorageMissing(error) {
  return error?.code === "42P01" || error?.code === "P2021" || (error?.code === "P2010" && error.meta?.code === "42P01");
}

function mapEventCardRelease(row) {
  if (!row) return null;
  const imageFrontUrl = String(row.imageFrontUrl || row.image_front_url || "");
  return {
    id: String(row.id || ""),
    publicId: row.publicId || null,
    priceUzs: row.priceUzs ?? DEFAULT_EVENT_CARD_PRICE,
    title: String(row.title || ""),
    description: String(row.description || ""),
    imageFrontUrl,
    imageBackUrl: String(row.imageBackUrl || row.image_back_url || ""),
    thumbnailUrl: thumbnailPath(imageFrontUrl) || imageFrontUrl,
    createdAt: row.createdAt || row.created_at || null,
  };
}

async function getReadableColumns() {
  try {
    await ensureEventCardStorage();
    return CARD_COLUMNS;
  } catch (error) {
    if (["42501", "55P03"].includes(error?.code)) return LEGACY_CARD_COLUMNS;
    throw error;
  }
}

async function ensureEventCardDir() {
  await fs.mkdir(EVENT_CARD_DIR, { recursive: true });
}

function buildPublicPath(fileName) {
  return `/uploads/event-cards/${fileName}`;
}

function getDiskPathFromPublicPath(publicPath) {
  const cleanPath = String(publicPath || "").split("?")[0].split("#")[0].trim();
  if (!cleanPath.startsWith("/uploads/event-cards/")) return null;
  const basename = path.basename(cleanPath);
  if (!basename || basename !== cleanPath.slice("/uploads/event-cards/".length)) return null;
  const resolved = path.resolve(EVENT_CARD_DIR, basename);
  const root = `${path.resolve(EVENT_CARD_DIR)}${path.sep}`;
  return resolved.startsWith(root) ? resolved : null;
}

async function saveEventCardImage(buffer, side = "front") {
  const imageOptions = {
    fit: "contain",
    background: { r: 36, g: 28, b: 31, alpha: 1 },
  };
  let image;
  let preview;
  try {
    const input = sharp(buffer, { limitInputPixels: 25_000_000 });
    const metadata = await input.metadata();
    if (!SUPPORTED_FORMATS.has(metadata.format) || (metadata.pages ?? 1) > 1) throw new Error();
    image = await input.rotate().resize({ ...CARD_IMAGE_SIZE, ...imageOptions }).webp({ quality: 88 }).toBuffer();
    if (side === "front") {
      preview = await sharp(image).resize({ ...PREVIEW_IMAGE_SIZE, ...imageOptions }).webp({ quality: 78 }).toBuffer();
    }
  } catch {
    throw Object.assign(new Error("Загрузите обычное изображение PNG, JPG или WebP размером до 25 мегапикселей."), { status: 400 });
  }

  await ensureEventCardDir();
  const nonce = crypto.randomBytes(16).toString("hex");
  const fileName = `event_card_v2_${side === "front" ? "front" : "back"}_${nonce}.webp`;
  const url = buildPublicPath(fileName);
  try {
    if (preview) await fs.writeFile(getDiskPathFromPublicPath(thumbnailPath(url)), preview);
    await fs.writeFile(path.join(EVENT_CARD_DIR, fileName), image);
    return url;
  } catch (error) {
    await deleteEventCardImage(url).catch(() => {});
    throw error;
  }
}

async function deleteEventCardImage(publicPath) {
  const paths = [publicPath, thumbnailPath(publicPath)].map(getDiskPathFromPublicPath).filter(Boolean);
  await Promise.all(paths.map(async (diskPath) => {
    try {
      await fs.unlink(diskPath);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }));
}

async function listEventCardReleases({ limit = 50, offset = 0 } = {}) {
  const take = Math.max(1, Math.min(101, Math.trunc(Number(limit)) || 50));
  const skip = Math.max(0, Math.trunc(Number(offset)) || 0);
  try {
    const columns = await getReadableColumns();
    const rows = await prisma.$queryRaw`
      SELECT ${columns}
      FROM unqx_event_card_releases
      ORDER BY created_at DESC, id DESC
      LIMIT ${take} OFFSET ${skip}
    `;
    return (Array.isArray(rows) ? rows : []).map(mapEventCardRelease).filter(Boolean);
  } catch (error) {
    if (isEventCardStorageMissing(error)) return [];
    throw error;
  }
}

async function getEventCardRelease(id) {
  if (!id || id.length > 64) return null;
  try {
    const columns = await getReadableColumns();
    const [row] = await prisma.$queryRaw`
      SELECT ${columns}
      FROM unqx_event_card_releases
      WHERE id = ${id}
    `;
    return mapEventCardRelease(row);
  } catch (error) {
    if (isEventCardStorageMissing(error)) return null;
    throw error;
  }
}

async function createEventCardRelease({ title, description, publicId, priceUzs, imageFrontUrl, imageBackUrl }) {
  await ensureEventCardStorage();
  const id = crypto.randomUUID();
  const [row] = await prisma.$queryRaw`
    INSERT INTO unqx_event_card_releases (id, title, description, public_id, price_uzs, image_front_url, image_back_url)
    VALUES (${id}, ${title}, ${description}, ${publicId}, ${priceUzs}, ${imageFrontUrl}, ${imageBackUrl})
    ON CONFLICT (public_id) DO NOTHING
    RETURNING ${CARD_COLUMNS}
  `;
  if (!row) throw cardError("Этот ID уже используется другой картой.", 409);
  return mapEventCardRelease(row);
}

async function updateEventCardRelease(id, { title, description, publicId, priceUzs, imageFrontUrl, imageBackUrl }) {
  await ensureEventCardStorage();
  try {
    const { row, replacedImages } = await prisma.$transaction(async (tx) => {
      const [before] = await tx.$queryRaw`
        SELECT ${CARD_COLUMNS} FROM unqx_event_card_releases WHERE id = ${id} FOR UPDATE
      `;
      if (!before) throw cardError("Карта не найдена.", 404);
      const [row] = await tx.$queryRaw`
        UPDATE unqx_event_card_releases
        SET title = ${title}, description = ${description}, public_id = ${publicId}, price_uzs = ${priceUzs},
          image_front_url = ${imageFrontUrl || before.imageFrontUrl}, image_back_url = ${imageBackUrl || before.imageBackUrl}
        WHERE id = ${id}
        RETURNING ${CARD_COLUMNS}
      `;
      return {
        row,
        replacedImages: [
          imageFrontUrl && before.imageFrontUrl,
          imageBackUrl && before.imageBackUrl,
        ].filter(Boolean),
      };
    });
    await removeEventCardImages(replacedImages);
    return mapEventCardRelease(row);
  } catch (error) {
    throw normalizeEventCardWriteError(error);
  }
}

async function removeEventCardImages(paths) {
  const results = await Promise.allSettled(paths.map(deleteEventCardImage));
  for (const result of results) {
    if (result.status === "rejected") {
      console.error("[event-cards] image cleanup failed", result.reason.code || result.reason.message);
    }
  }
}

async function deleteEventCardRelease(id) {
  const normalizedId = String(id || "").trim();
  if (!normalizedId) return null;
  const columns = await getReadableColumns();
  const rows = await prisma.$queryRaw`
    DELETE FROM unqx_event_card_releases
    WHERE id = ${normalizedId}
    RETURNING ${columns}
  `;
  const item = mapEventCardRelease(Array.isArray(rows) ? rows[0] : null);
  if (item) {
    await removeEventCardImages([item.imageFrontUrl, item.imageBackUrl]);
  }
  return item;
}

module.exports = {
  createEventCardRelease,
  DEFAULT_EVENT_CARD_PRICE,
  deleteEventCardRelease,
  getEventCardRelease,
  isEventCardStorageMissing,
  listEventCardReleases,
  normalizeEventCardFields,
  removeEventCardImages,
  saveEventCardImage,
  updateEventCardRelease,
};
