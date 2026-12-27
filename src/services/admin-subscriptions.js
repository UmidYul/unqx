const { Prisma } = require("@prisma/client");
const { getSubscriptionSnapshot, getSubscriptionRenewalWindow, SUBSCRIPTION_TERM_DAYS } = require("./subscription");

const MONTHS = new Set([1, 3, 6, 12]);
const DAY = 86400000;
const paidPlans = Prisma.sql`u.plan::text IN ('basic', 'premium')`;
const expiresAt = Prisma.sql`COALESCE(u.subscription_expires_at,
  COALESCE(u.subscription_started_at, u.plan_purchased_at) + make_interval(hours => ${SUBSCRIPTION_TERM_DAYS * 24}))`;
const active = Prisma.sql`(${paidPlans} AND (${expiresAt} IS NULL OR ${expiresAt} > now()))`;
const customAppearance = Prisma.sql`(c.theme::text <> 'default_dark' OR NULLIF(c.custom_color, '') IS NOT NULL
  OR c.avatar_frame <> 'none' OR c.emoji_background_pack <> 'none')`;

const selectDates = {
  plan: true, planPurchasedAt: true, planUpgradedAt: true, subscriptionStartedAt: true,
  subscriptionExpiresAt: true, subscriptionRenewedAt: true,
};

function serializePeriod(row) {
  const purchasedDays = row.periodStart && row.periodEnd
    ? Math.round((new Date(row.periodEnd) - new Date(row.periodStart)) / DAY)
    : null;
  return { ...row, purchasedDays: purchasedDays > 0 ? purchasedDays : null };
}

async function listSubscriptions(db, { query, status, page }) {
  const term = String(query || "").trim().replace(/^@+/, "").slice(0, 120);
  const filters = {
    active: Prisma.sql`state IN ('active', 'expiring')`,
    expiring: Prisma.sql`state = 'expiring'`,
    ended: Prisma.sql`state IN ('expired', 'revoked')`,
    all: Prisma.sql`true`,
  };
  const base = Prisma.sql`
    WITH subscriptions AS (
      SELECT u.id, COALESCE(NULLIF(u.display_name, ''), NULLIF(concat_ws(' ', u.first_name, u.last_name), ''), u.login, 'UNQX') AS name,
          COALESCE(u.login, u.username) AS login, COALESCE(s.full_slug, u.free_profile_code) AS slug,
          COALESCE(u.subscription_started_at, u.plan_purchased_at) AS "startedAt",
          ${expiresAt} AS "expiresAt",
          CASE WHEN ${active} THEN
            CASE WHEN ${expiresAt} <= now() + interval '7 days' THEN 'expiring' ELSE 'active' END
          WHEN event.action = 'revoke' AND u.plan::text = 'none' THEN 'revoked' ELSE 'expired' END AS state,
          event.action AS "lastAction", event.months AS "grantedMonths",
          purchase.subscription_period_start AS "periodStart",
          purchase.subscription_period_end AS "periodEnd",
          purchase.purchased_at AS "purchasedAt",
          purchase.id IS NOT NULL AS "hasPurchase"
      FROM users u
      LEFT JOIN LATERAL (
        SELECT full_slug FROM slugs WHERE owner_id = u.id
        ORDER BY is_primary DESC, created_at ASC LIMIT 1
      ) s ON true
      LEFT JOIN LATERAL (
        SELECT action, months FROM admin_subscription_events
        WHERE user_id = u.id ORDER BY created_at DESC, id DESC LIMIT 1
      ) event ON true
      LEFT JOIN LATERAL (
        SELECT id, purchased_at, subscription_period_start, subscription_period_end
        FROM purchases WHERE user_id = u.id
          AND type::text IN ('basic_plan', 'premium_plan', 'upgrade_to_premium', 'premium_subscription_monthly')
        ORDER BY purchased_at DESC, id DESC LIMIT 1
      ) purchase ON true
      WHERE u.status::text <> 'deleted'
        AND (${paidPlans} OR u.subscription_expires_at IS NOT NULL OR u.subscription_started_at IS NOT NULL
          OR purchase.id IS NOT NULL OR event.action IS NOT NULL)
    )`;
  const filter = filters[status] || filters.all;
  const search = term ? Prisma.sql`(
    strpos(lower(concat_ws(' ', name, login, slug)), lower(${term})) > 0 OR
    EXISTS (SELECT 1 FROM slugs WHERE owner_id = subscriptions.id
      AND strpos(lower(full_slug), lower(${term})) > 0))` : Prisma.sql`true`;
  const size = 25;
  const [rows, [summary]] = await Promise.all([
    db.$queryRaw`
      ${base}
      SELECT * FROM subscriptions WHERE ${filter} AND ${search}
      ORDER BY CASE state WHEN 'expiring' THEN 0 WHEN 'active' THEN 1 ELSE 2 END,
        "expiresAt" ASC NULLS LAST, id
      LIMIT ${size} OFFSET ${(page - 1) * size}
    `,
    db.$queryRaw`
      ${base}
      SELECT count(*) FILTER (WHERE state IN ('active', 'expiring'))::int AS active,
        count(*) FILTER (WHERE state = 'expiring')::int AS expiring,
        count(*) FILTER (WHERE state IN ('expired', 'revoked'))::int AS ended,
        count(*) FILTER (WHERE ${filter} AND ${search})::int AS total
      FROM subscriptions
    `,
  ]);
  return { items: rows.map(serializePeriod), summary, page, size };
}

async function lookupSubscriptionUsers(db, query, ids = null) {
  const term = String(query || "").trim().replace(/^[@/]+/, "").slice(0, 120);
  if (ids ? !ids.length : !term) return [];
  const rows = await db.user.findMany({
    where: ids ? { id: { in: ids }, status: { not: "deleted" } } : {
      status: { not: "deleted" },
      OR: [
        { login: { equals: term, mode: "insensitive" } },
        { username: { equals: term, mode: "insensitive" } },
        { freeProfileCode: { equals: term, mode: "insensitive" } },
        { slugs: { some: { fullSlug: { equals: term, mode: "insensitive" } } } },
      ],
    },
    take: ids ? undefined : 12,
    select: {
      ...selectDates, id: true, displayName: true, firstName: true, lastName: true,
      login: true, username: true, freeProfileCode: true,
      slugs: { select: { fullSlug: true }, orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
    },
  });
  return rows.map(user => {
    const snapshot = getSubscriptionSnapshot(user);
    return {
      id: user.id, login: user.login || user.username,
      name: user.displayName || [user.firstName, user.lastName].filter(Boolean).join(" "),
      slug: user.slugs.find(slug => slug.fullSlug.toLowerCase() === term.toLowerCase())?.fullSlug
        || user.slugs[0]?.fullSlug || user.freeProfileCode,
      state: snapshot.isActive ? "active" : "expired",
      expiresAt: snapshot.expiresAt,
    };
  });
}

async function countInactiveSubscriptionThemes(db) {
  const [row] = await db.$queryRaw`
    SELECT count(*)::int AS total FROM profile_cards c
    JOIN users u ON u.id = c.owner_id WHERE ${customAppearance} AND NOT ${active}
  `;
  return row.total;
}

async function resetInactiveSubscriptionThemes(db, { userId, expiredOnly = false, limit } = {}) {
  const scope = userId ? Prisma.sql`AND u.id = ${userId}::uuid` : Prisma.empty;
  const dated = expiredOnly ? Prisma.sql`AND ${expiresAt} <= now()` : Prisma.empty;
  const batch = limit ? Prisma.sql`LIMIT ${limit}` : Prisma.empty;
  return db.$executeRaw`
    WITH eligible AS (
      SELECT u.id FROM users u JOIN profile_cards c ON c.owner_id = u.id
      WHERE ${customAppearance} AND NOT ${active} ${scope} ${dated}
      ORDER BY u.id ${batch} FOR UPDATE OF u
    )
    UPDATE profile_cards c SET theme = 'default_dark', custom_color = NULL,
      avatar_frame = 'none', emoji_background_pack = 'none', updated_at = now()
    FROM eligible WHERE eligible.id = c.owner_id AND ${customAppearance}
  `;
}

async function lockSubscriptionOwner(db, userId) {
  await db.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
  return db.user.findUnique({ where: { id: userId }, select: { ...selectDates, status: true } });
}

function subscriptionError(statusCode, message) {
  return Object.assign(new Error(message), { statusCode });
}

async function applySubscriptionChange(tx, { action, id, userId = null, actor, months = null, expectedEnd, expectedCount }, now) {
  const inserted = await tx.$executeRaw`
    INSERT INTO admin_subscription_events (id, action, months, actor)
    VALUES (${id}::uuid, ${action}, ${months}, ${actor})
    ON CONFLICT (id) DO NOTHING
  `;
  if (!inserted) {
    const [previous] = await tx.$queryRaw`
      SELECT action, user_id AS "userId", actor, months, new_expires_at AS "expiresAt", themes_reset AS "themesReset"
      FROM admin_subscription_events WHERE id = ${id}::uuid
    `;
    if (previous?.action !== action || previous.userId !== userId || previous.actor !== actor || previous.months !== months) {
      throw subscriptionError(409, "Повтор запроса не совпадает с исходным действием.");
    }
    return { expiresAt: previous.expiresAt, themesReset: previous.themesReset };
  }

  let previousEnd = null;
  let nextEnd = null;
  let themesReset = 0;
  if (action === "reset_themes") {
    themesReset = await resetInactiveSubscriptionThemes(tx);
    if (themesReset !== expectedCount) {
      throw subscriptionError(409, "Список визиток изменился. Откройте сброс ещё раз, чтобы проверить количество.");
    }
  } else {
    const user = await lockSubscriptionOwner(tx, userId);
    if (!user || user.status === "deleted") throw subscriptionError(404, "Пользователь не найден.");
    const snapshot = getSubscriptionSnapshot(user, { now });
    previousEnd = snapshot.expiresAt;
    if ((previousEnd?.toISOString() || null) !== expectedEnd) {
      throw subscriptionError(409, "Срок подписки изменился. Откройте действие ещё раз.");
    }

    if (action === "grant") {
      if (snapshot.isActive && !previousEnd) throw subscriptionError(409, "Премиум уже активен без срока.");
      if (!snapshot.isActive) await resetInactiveSubscriptionThemes(tx, { userId });
      const window = getSubscriptionRenewalWindow(user, { now, months });
      nextEnd = window.endAt;
      await tx.user.update({ where: { id: userId }, data: {
        plan: "premium",
        subscriptionStartedAt: snapshot.isActive ? (snapshot.startedAt || now) : now,
        subscriptionRenewedAt: now,
        subscriptionExpiresAt: nextEnd,
      } });
    } else {
      if (!snapshot.isActive) throw subscriptionError(409, "Активная подписка не найдена.");
      nextEnd = now;
      await tx.user.update({ where: { id: userId }, data: { plan: "none", subscriptionExpiresAt: now } });
      themesReset = await resetInactiveSubscriptionThemes(tx, { userId });
    }
  }
  await tx.$executeRaw`
    UPDATE admin_subscription_events SET user_id = ${userId}::uuid, previous_expires_at = ${previousEnd},
      new_expires_at = ${nextEnd}, themes_reset = ${themesReset}
    WHERE id = ${id}::uuid
  `;
  return { expiresAt: nextEnd, themesReset };
}

async function changeSubscription(db, change) {
  return db.$transaction(tx => applySubscriptionChange(tx, change, new Date()), { timeout: 30000 });
}

async function revokeSubscriptions(db, { items, actor }) {
  const ordered = [...items].sort((a, b) => a.userId.localeCompare(b.userId));
  return db.$transaction(async tx => {
    const now = new Date();
    let themesReset = 0;
    for (const item of ordered) {
      const result = await applySubscriptionChange(tx, { ...item, action: "revoke", actor }, now);
      themesReset += result.themesReset;
    }
    return { revoked: ordered.length, themesReset };
  }, { timeout: 30000 });
}

module.exports = { MONTHS, listSubscriptions, lookupSubscriptionUsers, countInactiveSubscriptionThemes,
  changeSubscription, revokeSubscriptions, resetInactiveSubscriptionThemes, lockSubscriptionOwner };
