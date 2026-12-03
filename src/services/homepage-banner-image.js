const sharp = require("sharp");

const EXTENSIONS = { jpeg: "jpg", png: "png", webp: "webp" };
const MAX_WIDTH = 1920;
const MAX_HEIGHT = 1080;

async function optimizeHomepageBanner(buffer) {
  try {
    const image = sharp(buffer, { limitInputPixels: 40_000_000 });
    const metadata = await image.metadata();
    const extension = EXTENSIONS[metadata.format];
    if (!extension) throw new Error("Unsupported image format");

    if (metadata.pages > 1) return { buffer, extension };

    const output = await image
      .rotate()
      .resize(MAX_WIDTH, MAX_HEIGHT, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 86, smartSubsample: true })
      .toBuffer();
    const dimensions = metadata.autoOrient || metadata;
    if (dimensions.width <= MAX_WIDTH && dimensions.height <= MAX_HEIGHT && output.length >= buffer.length) {
      return { buffer, extension };
    }
    return { buffer: output, extension: "webp" };
  } catch (cause) {
    const error = new Error("Загрузите корректный PNG, JPG или WebP. Разрешение файла должно быть до 40 мегапикселей.", { cause });
    error.status = 400;
    throw error;
  }
}

module.exports = { optimizeHomepageBanner };
