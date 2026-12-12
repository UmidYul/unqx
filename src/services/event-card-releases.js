const fs = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");
const sharp = require("sharp");
const { Prisma } = require("@prisma/client");

const { env } = require("../config/env");
const { prisma, prismaPool } = require("../db/prisma");
const catalogueMigration = require("../../migrations/112_add_event_card_catalogue_fields");
const idMigration = require("../../migrations/113_standardize_event_card_public_ids");
const engagementMigration = require("../../migrations/117_add_event_card_categories_and_likes");
const mentionsMigration = require("../../migrations/118_add_event_card_mentions");

const EVENT_CARD_DIR = path.join(env.PUBLIC_DIR, "uploads", "event-cards");
const SUPPORTED_FORMATS = new Set(["jpeg", "png", "webp"]);
const CARD_IMAGE_SIZE = { width: 1440, height: 905 };
const PREVIEW_IMAGE_SIZE = { width: 384, height: 241 };
const DEFAULT_EVENT_CARD_PRICE = 200_000;
const EVENT_CARD_CATEGORIES = Object.freeze({
  named: { label: "Именные", singular: "Именная" },
  general: { label: "Общие", singular: "Общая" },
  permanent: { label: "Постоянные", singular: "Постоянная" },
  seasonal: { label: "Сезонные", singular: "Сезонная" },
});
const CATALOGUE_CARD_COLUMNS = Prisma.sql`
  id, public_id AS "publicId", price_uzs AS "priceUzs", title, description,
  image_front_url AS "imageFrontUrl", image_back_url AS "imageBackUrl", created_at AS "createdAt"
`;
const ENGAGEMENT_CARD_COLUMNS = Prisma.sql`${CATALOGUE_CARD_COLUMNS}, category`;
const CARD_COLUMNS = Prisma.sql`${ENGAGEMENT_CARD_COLUMNS}, mention_name AS "mentionName", mention_url AS "mentionUrl"`;
const LEGACY_CARD_COLUMNS = Prisma.sql`
  id, title, description, image_front_url AS "imageFrontUrl",
  image_back_url AS "imageBackUrl", created_at AS "createdAt"
`;
let preparingStorage;
const storageCheck = `
  SELECT to_regclass('unqx_event_card_releases_public_id_uidx') IS NOT NULL AS "hasCatalogueFields",
         to_regclass('unqx_event_card_release_likes') IS NOT NULL AS "hasEngagement",
         EXISTS (
           SELECT 1 FROM pg_attribute
           WHERE attrelid = to_regclass('unqx_event_card_releases') AND attname = 'mention_url' AND NOT attisdropped
         ) AS "hasMentions",
         EXISTS (
           SELECT 1 FROM pg_constraint
           WHERE conrelid = to_regclass('unqx_event_card_releases')
             AND conname = 'unqx_event_card_public_id_format'
         ) AS "hasStandardIds"
`;

async function prepareStorage() {
  const [current] = (await prismaPool.query(storageCheck)).rows;
  if (current.hasStandardIds && current.hasEngagement && current.hasMentions) return;
  const client = await prismaPool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL lock_timeout = '2s'");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", ["unqx_schema_migrations"]);
    const [state] = (await client.query(storageCheck)).rows;
    if (!state.hasCatalogueFields) await catalogueMigration.up(client);
    if (!state.hasStandardIds) await idMigration.up(client);
    if (!state.hasEngagement) await engagementMigration.up(client);
    if (!state.hasMentions) await mentionsMigration.up(client);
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

function normalizeEventCardPublicId(value) {
  const digits = /^(?:UQXC-)?([0-9]{1,5})$/i.exec(String(value ?? "").trim())?.[1];
  return digits && Number(digits) > 0 ? `UQXC-${digits.padStart(5, "0")}` : null;
}

function normalizeEventCardMention(name, url) {
  if (name === undefined && url === undefined) return undefined;
  const mentionName = String(name ?? "").trim();
  const value = String(url ?? "").trim();
  if (!mentionName && !value) return { mentionName: "", mentionUrl: "" };
  if (!mentionName || mentionName.length > 120 || !value) {
    throw cardError("Для упоминания укажите имя до 120 символов и ссылку.", 400);
  }
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw cardError("Введите полную ссылку для упоминания, начиная с https:// или http://.", 400);
  }
  if (!["https:", "http:"].includes(parsed.protocol) || parsed.username || parsed.password || parsed.href.length > 2048) {
    throw cardError("Укажите ссылку на сайт или профиль в формате https:// или http://.", 400);
  }
  return { mentionName, mentionUrl: parsed.href };
}

function normalizeEventCardFields({ title, description, publicId, priceUzs, category, mentionName, mentionUrl }) {
  const name = String(title || "").trim();
  const code = normalizeEventCardPublicId(publicId);
  const amount = String(priceUzs ?? "").replace(/\s/g, "");
  if (!name || name.length > 220) throw cardError("Введите название или номер UNQ (до 220 символов).", 400);
  if (!code) throw cardError("Введите номер карты от 1 до 99 999.", 400);
  if (category !== undefined && (typeof category !== "string" || !Object.hasOwn(EVENT_CARD_CATEGORIES, category))) {
    throw cardError("Выберите категорию карты.", 400);
  }
  if (!/^\d{1,10}$/.test(amount) || Number(amount) < 1 || Number(amount) > 2_147_483_647) {
    throw cardError("Введите цену в сумах целым положительным числом.", 400);
  }
  return {
    title: name, description: String(description || "").trim(), publicId: code, priceUzs: Number(amount), category,
    ...normalizeEventCardMention(mentionName, mentionUrl),
  };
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
    publicPath: row.publicId ? `/${encodeURIComponent(row.publicId)}` : `/cards/${encodeURIComponent(row.id)}`,
    priceUzs: row.priceUzs ?? DEFAULT_EVENT_CARD_PRICE,
    category: row.category || "general",
    likesCount: row.likesCount ?? 0,
    mentionName: row.mentionName || "",
    mentionUrl: row.mentionUrl || "",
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
    if (["42501", "55P03"].includes(error?.code)) {
      const [state] = (await prismaPool.query(storageCheck)).rows;
      if (state.hasEngagement) return state.hasMentions ? CARD_COLUMNS : ENGAGEMENT_CARD_COLUMNS;
      return state.hasCatalogueFields ? CATALOGUE_CARD_COLUMNS : LEGACY_CARD_COLUMNS;
    }
    throw error;
  }
}

function hasEventCardEngagement(columns) {
  return columns === CARD_COLUMNS || columns === ENGAGEMENT_CARD_COLUMNS;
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

async function listEventCardReleases({ limit = 50, offset = 0, category, excludeId, includeLikes = false } = {}) {
  const take = Math.max(1, Math.min(101, Math.trunc(Number(limit)) || 50));
  const skip = Math.max(0, Math.trunc(Number(offset)) || 0);
  try {
    const columns = await getReadableColumns();
    const hasEngagement = hasEventCardEngagement(columns);
    if (category && category !== "general" && !hasEngagement) return [];
    const filters = [];
    if (category && hasEngagement) filters.push(Prisma.sql`category = ${category}`);
    if (excludeId) filters.push(Prisma.sql`id <> ${excludeId}`);
    const filter = filters.length ? Prisma.sql`WHERE ${Prisma.join(filters, " AND ")}` : Prisma.empty;
    const likesColumn = includeLikes && hasEngagement ? Prisma.sql`
      , (SELECT COUNT(*)::integer FROM unqx_event_card_release_likes
         WHERE release_id = unqx_event_card_releases.id) AS "likesCount"
    ` : Prisma.empty;
    const rows = await prisma.$queryRaw`
      SELECT ${columns}${likesColumn}
      FROM unqx_event_card_releases
      ${filter}
      ORDER BY created_at DESC, id DESC
      LIMIT ${take} OFFSET ${skip}
    `;
    return (Array.isArray(rows) ? rows : []).map(mapEventCardRelease).filter(Boolean);
  } catch (error) {
    if (isEventCardStorageMissing(error)) return [];
    throw error;
  }
}

async function getEventCardRelease(id, { byPublicId = false } = {}) {
  if (typeof id !== "string" || !id || id.length > 64) return null;
  const value = byPublicId ? normalizeEventCardPublicId(id) : id;
  if (!value) return null;
  try {
    const columns = await getReadableColumns();
    if (byPublicId && columns === LEGACY_CARD_COLUMNS) return null;
    const key = byPublicId ? Prisma.sql`public_id` : Prisma.sql`id`;
    const [row] = await prisma.$queryRaw`
      SELECT ${columns}
      FROM unqx_event_card_releases
      WHERE ${key} = ${value}
    `;
    return mapEventCardRelease(row);
  } catch (error) {
    if (isEventCardStorageMissing(error)) return null;
    throw error;
  }
}

async function readEventCardLikes(db, id, viewerId) {
  const [row] = await db.$queryRaw`
    SELECT COUNT(*)::integer AS "likesCount",
           COALESCE(BOOL_OR(user_id = ${viewerId || null}::uuid), false) AS "viewerHasLiked"
    FROM unqx_event_card_release_likes
    WHERE release_id = ${id}
  `;
  return row;
}

async function getEventCardLikes(id, viewerId) {
  if (!hasEventCardEngagement(await getReadableColumns())) return null;
  return readEventCardLikes(prisma, id, viewerId);
}

async function setEventCardLike(id, viewerId, liked) {
  if (typeof id !== "string" || !id || id.length > 64) return null;
  if (!hasEventCardEngagement(await getReadableColumns())) throw cardError("Лайки пока недоступны.", 503);
  return prisma.$transaction(async (tx) => {
    const [card] = await tx.$queryRaw`SELECT id FROM unqx_event_card_releases WHERE id = ${id} FOR KEY SHARE`;
    if (!card) return null;
    if (liked) {
      await tx.$executeRaw`
        INSERT INTO unqx_event_card_release_likes (release_id, user_id)
        VALUES (${id}, ${viewerId}::uuid) ON CONFLICT DO NOTHING
      `;
    } else {
      await tx.$executeRaw`DELETE FROM unqx_event_card_release_likes WHERE release_id = ${id} AND user_id = ${viewerId}::uuid`;
    }
    return readEventCardLikes(tx, id, viewerId);
  });
}

async function createEventCardRelease({ title, description, publicId, priceUzs, category = "general", mentionName = "", mentionUrl = "", imageFrontUrl, imageBackUrl }) {
  await ensureEventCardStorage();
  const id = crypto.randomUUID();
  const [row] = await prisma.$queryRaw`
    INSERT INTO unqx_event_card_releases (id, title, description, public_id, price_uzs, category, mention_name, mention_url, image_front_url, image_back_url)
    VALUES (${id}, ${title}, ${description}, ${publicId}, ${priceUzs}, ${category}, ${mentionName}, ${mentionUrl}, ${imageFrontUrl}, ${imageBackUrl})
    ON CONFLICT (public_id) DO NOTHING
    RETURNING ${CARD_COLUMNS}
  `;
  if (!row) throw cardError("Этот ID уже используется другой картой.", 409);
  return mapEventCardRelease(row);
}

async function updateEventCardRelease(id, { title, description, publicId, priceUzs, category, mentionName, mentionUrl, imageFrontUrl, imageBackUrl }) {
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
          category = ${category ?? before.category},
          mention_name = ${mentionName ?? before.mentionName}, mention_url = ${mentionUrl ?? before.mentionUrl},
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
  EVENT_CARD_CATEGORIES,
  deleteEventCardRelease,
  getEventCardRelease,
  getEventCardLikes,
  isEventCardStorageMissing,
  listEventCardReleases,
  normalizeEventCardFields,
  normalizeEventCardPublicId,
  removeEventCardImages,
  saveEventCardImage,
  setEventCardLike,
  updateEventCardRelease,
};
