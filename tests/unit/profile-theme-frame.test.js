const {
  normalizeThemeByPlan,
  normalizeAvatarFrameByPlan,
  normalizeEmojiBackgroundByPlan,
  PROFILE_THEME_KEYS,
  PROFILE_AVATAR_FRAME_KEYS,
  PROFILE_EMOJI_BACKGROUND_KEYS,
} = require("../../src/services/profile");
const { getProfileEditorPresets } = require("../../src/services/profile-editor-presets");

describe("profile theme and avatar frame normalization", () => {
  test("the editor and card validators expose the same themes", () => {
    const { signatureThemes, colorThemes } = getProfileEditorPresets();
    const ids = [...signatureThemes, ...colorThemes].map((theme) => theme.id);
    expect([...PROFILE_THEME_KEYS].sort()).toEqual(ids.sort());
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("keeps the independent avatar frames and emoji packs", () => {
    expect(PROFILE_AVATAR_FRAME_KEYS).toContain("chrome_ring");
    expect(PROFILE_AVATAR_FRAME_KEYS).toContain("orbit_dots");
    expect(PROFILE_AVATAR_FRAME_KEYS).toContain("laurel_wreath");
    expect(PROFILE_AVATAR_FRAME_KEYS).toContain("medal_ribbon");
    expect(PROFILE_AVATAR_FRAME_KEYS).not.toContain("comic_boom");
    expect(PROFILE_EMOJI_BACKGROUND_KEYS).toContain("ghosts");
    expect(PROFILE_EMOJI_BACKGROUND_KEYS).toContain("hearts");
  });

  test("keeps premium theme, frame, and emoji background for premium plan", () => {
    for (const key of PROFILE_THEME_KEYS) {
      expect(normalizeThemeByPlan(key, "premium")).toBe(key);
    }
    expect(normalizeAvatarFrameByPlan("orbit_dots", "premium")).toBe("orbit_dots");
    expect(normalizeAvatarFrameByPlan("laurel_wreath", "premium")).toBe("laurel_wreath");
    expect(normalizeEmojiBackgroundByPlan("ghosts", "premium")).toBe("ghosts");
  });

  test("forces non-premium users to default theme, no frame, and no emoji background", () => {
    expect(normalizeThemeByPlan("vice_city", "none")).toBe("default_dark");
    expect(normalizeAvatarFrameByPlan("orbit_dots", "none")).toBe("none");
    expect(normalizeEmojiBackgroundByPlan("ghosts", "none")).toBe("none");
  });

  test("normalizes removed comic boom frame to none", () => {
    expect(normalizeAvatarFrameByPlan("comic_boom", "premium")).toBe("none");
  });

  test("normalizes unsupported emoji background pack to none", () => {
    expect(normalizeEmojiBackgroundByPlan("sparkles", "premium")).toBe("none");
  });

  test("stale theme selections fall back to the base card on Premium too", () => {
    expect(normalizeThemeByPlan("retired_theme", "premium")).toBe("default_dark");
  });
});
