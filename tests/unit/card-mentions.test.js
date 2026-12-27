const { readCardMention, saveCardMention, MentionError } = require("../../src/services/card-mentions");

const owner = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const targetId = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";

describe("card mentions", () => {
  test("omission keeps the mention, null removes it, invalid input is rejected before write", async () => {
    const db = { $executeRaw: vi.fn() };
    await saveCardMention(db, owner, undefined);
    for (const input of [
      { targetId: owner.toUpperCase(), label: "Друг" },
      { targetId: "../", label: "Друг" },
      { targetId, label: "  " },
      { targetId, label: "а".repeat(25) },
      { targetId, label: "Друг\u202e" },
    ]) {
      await expect(saveCardMention(db, owner, input)).rejects.toThrow(MentionError);
    }
    expect(db.$executeRaw).not.toHaveBeenCalled();
    await saveCardMention(db, owner, null);
    expect(db.$executeRaw).toHaveBeenCalledTimes(1);
  });

  test("cannot save a target that went private between selecting and saving", async () => {
    const db = { $executeRaw: async () => 0 };
    await expect(saveCardMention(db, owner, { targetId, label: "Друг" })).rejects.toThrow(MentionError);
  });

  test("public output omits the target UUID and hides unavailable targets", async () => {
    const fields = { name: "Амина", slug: "ABC123", label: "Жена", avatarUrl: null };
    const db = { $queryRaw: async () => [{ targetId, ...fields }] };
    expect(await readCardMention(owner, false, db)).toEqual(fields);
    expect(await readCardMention(owner, true, db)).toEqual({ targetId, ...fields });
    db.$queryRaw = async () => [{ slug: null, label: "Жена" }];
    expect(await readCardMention(owner, false, db)).toBeNull();
    expect(await readCardMention(owner, true, db)).toEqual({ unavailable: true });
  });
});
