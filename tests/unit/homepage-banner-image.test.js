const fs = require("node:fs/promises");
const path = require("node:path");
const sharp = require("sharp");
const { optimizeHomepageBanner } = require("../../src/services/homepage-banner-image");

describe("homepage banner uploads", () => {
  it("compresses existing banner artwork while maintaining its proportions", async () => {
    const input = await fs.readFile(path.join(process.cwd(), "public/images/card.png"));
    const original = await sharp(input).metadata();
    const image = await optimizeHomepageBanner(input);
    const result = await sharp(image.buffer).metadata();

    expect(result.format).toBe("webp");
    expect(result.width / result.height).toBeCloseTo(original.width / original.height, 2);
    expect(image.buffer.length).toBeLessThan(input.length);
  });

  it("scales oversized images without cropping", async () => {
    const input = await sharp({ create: { width: 2800, height: 1200, channels: 3, background: "#29303c" } }).png().toBuffer();
    const image = await optimizeHomepageBanner(input);
    const result = await sharp(image.buffer).metadata();
    expect(result.width).toBe(1920);
    expect(result.height).toBe(823);
  });

  it("rejects invalid image data with a friendly upload error", async () => {
    await expect(optimizeHomepageBanner(Buffer.from("invalid png"))).rejects.toMatchObject({ status: 400 });
  });
});
