const fs = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");
const sharp = require("sharp");

const { env } = require("../config/env");
const { prisma } = require("../db/prisma");

const EVENT_CARD_DIR = path.join(env.PUBLIC_DIR, "uploads", "event-cards");
const SUPPORTED_FORMATS = new Set(["jpeg", "png", "webp"]);
const CARD_IMAGE_SIZE = { width: 1440, height: 905 };
const PREVIEW_IMAGE_SIZE = { width: 384, height: 241 };

function thumbnailPath(frontPath) {
  return /^\/uploads\/event-cards\/event_card_v2_front_[a-f0-9]{32}\.webp$/.test(frontPath)
    ? frontPath.replace("_front_", "_preview_") : null;
}

function isEventCardStorageMissing(error) {
  return error?.code === "P2021" || (error?.code === "P2010" && error.meta?.code === "42P01");
}

function mapEventCardRelease(row) {
  if (!row) return null;
  const imageFrontUrl = String(row.imageFrontUrl || row.image_front_url || "");
  return {
    id: String(row.id || ""),
    title: String(row.title || ""),
    description: String(row.description || ""),
    imageFrontUrl,
    imageBackUrl: String(row.imageBackUrl || row.image_back_url || ""),
    thumbnailUrl: thumbnailPath(imageFrontUrl) || imageFrontUrl,
    createdAt: row.createdAt || row.created_at || null,
  };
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
    const rows = await prisma.$queryRaw`
      SELECT id, title, description,
             image_front_url AS "imageFrontUrl",
             image_back_url AS "imageBackUrl",
             created_at AS "createdAt"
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
    const [row] = await prisma.$queryRaw`
      SELECT id, title, description,
             image_front_url AS "imageFrontUrl",
             image_back_url AS "imageBackUrl",
             created_at AS "createdAt"
      FROM unqx_event_card_releases
      WHERE id = ${id}
    `;
    return mapEventCardRelease(row);
  } catch (error) {
    if (isEventCardStorageMissing(error)) return null;
    throw error;
  }
}

async function createEventCardRelease({ title, description, imageFrontUrl, imageBackUrl }) {
  const normalizedTitle = String(title || "").trim();
  const normalizedDescription = String(description || "").trim();
  if (!normalizedTitle || !imageFrontUrl || !imageBackUrl) {
    const error = new Error("Укажите номер или название и загрузите две стороны карты.");
    error.status = 400;
    throw error;
  }

  const id = typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : crypto.randomBytes(16).toString("hex");
  const rows = await prisma.$queryRaw`
    INSERT INTO unqx_event_card_releases (id, title, description, image_front_url, image_back_url)
    VALUES (${id}, ${normalizedTitle.slice(0, 220)}, ${normalizedDescription}, ${imageFrontUrl}, ${imageBackUrl})
    RETURNING id, title, description,
              image_front_url AS "imageFrontUrl",
              image_back_url AS "imageBackUrl",
              created_at AS "createdAt"
  `;
  return mapEventCardRelease(Array.isArray(rows) ? rows[0] : null);
}

async function deleteEventCardRelease(id) {
  const normalizedId = String(id || "").trim();
  if (!normalizedId) return null;
  const rows = await prisma.$queryRaw`
    DELETE FROM unqx_event_card_releases
    WHERE id = ${normalizedId}
    RETURNING id, title, description,
              image_front_url AS "imageFrontUrl",
              image_back_url AS "imageBackUrl",
              created_at AS "createdAt"
  `;
  const item = mapEventCardRelease(Array.isArray(rows) ? rows[0] : null);
  if (item) {
    await Promise.all([
      deleteEventCardImage(item.imageFrontUrl),
      deleteEventCardImage(item.imageBackUrl),
    ]);
  }
  return item;
}

module.exports = {
  createEventCardRelease,
  deleteEventCardImage,
  deleteEventCardRelease,
  getEventCardRelease,
  isEventCardStorageMissing,
  listEventCardReleases,
  saveEventCardImage,
};
