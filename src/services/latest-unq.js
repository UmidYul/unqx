const { prisma } = require("../db/prisma");
const { PUBLIC_HANDLE_SLUG_STATUSES, supportsFreeProfileUserFields, isFreeProfileCode } = require("./public-handle");

// Keep the home feed bounded. The full directory is admin-only.
const limit = 20;
const ownerSelect = {
  displayName: true, firstName: true, username: true, isVerified: true,
  profileCard: { select: { name: true, avatarUrl: true } },
};

async function listLatestUnq(db = prisma) {
  // Stock can be created long before purchase. Limit each publication date
  // source separately so older, pre-generated numbers cannot crowd out new ones.
  const published = (dateField, where) => db.slug.findMany({
    where: { status: { in: ["active", "approved"] }, owner: { status: "active" }, ...where },
    orderBy: [{ [dateField]: "desc" }, { fullSlug: "asc" }],
    take: limit,
    select: { fullSlug: true, [dateField]: true, owner: { select: ownerSelect } },
  }).then(rows => rows.map(row => ({ slug: row.fullSlug, date: row[dateField], owner: row.owner })));

  const [activated, approved, legacy, free] = await Promise.all([
    published("activatedAt", { activatedAt: { not: null } }),
    published("approvedAt", { activatedAt: null, approvedAt: { not: null } }),
    published("createdAt", { activatedAt: null, approvedAt: null }),
    supportsFreeProfileUserFields() ? db.user.findMany({
      where: {
        status: "active", freeProfileCode: { not: null }, freeProfileStatus: "active", freeProfileDisabledAt: null,
        slugs: { none: { status: { in: PUBLIC_HANDLE_SLUG_STATUSES } } },
      },
      orderBy: [{ createdAt: "desc" }, { freeProfileCode: "asc" }],
      take: limit,
      select: { ...ownerSelect, createdAt: true, freeProfileCode: true },
    }) : [],
  ]);

  const candidates = [...activated, ...approved, ...legacy];
  for (const owner of free) {
    if (isFreeProfileCode(owner.freeProfileCode)) {
      candidates.push({ slug: owner.freeProfileCode, date: owner.createdAt, owner });
    }
  }
  return candidates
    .sort((a, b) => b.date - a.date || a.slug.localeCompare(b.slug))
    .slice(0, limit)
    .map(({ slug, owner }) => ({
      slug,
      name: String(owner.profileCard?.name || owner.displayName || owner.firstName || owner.username || slug).trim() || slug,
      avatarUrl: String(owner.profileCard?.avatarUrl || "").trim(),
      isVerified: Boolean(owner.isVerified),
    }));
}

module.exports = { listLatestUnq };
