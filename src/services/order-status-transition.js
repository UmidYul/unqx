const { lockSubscriptionOwner, resetInactiveSubscriptionThemes } = require("./admin-subscriptions");
const { prisma } = require("../db/prisma");
const { getBraceletPrice, getPlanPurchaseType } = require("./pricing-settings");
const {
    getSubscriptionRenewalWindow,
    buildSubscriptionRenewalPatch,
    isSubscriptionActive,
} = require("./subscription");
const { buildOrderPaymentDraft } = require("./payment-flow");
const { logPaymentEvent } = require("./payment-events");
const { sendSlugApprovedToUser, sendSlugAwaitingPaymentToUser, sendSlugRejectedToUser } = require("./telegram");
const { recalculateAndRefreshPercentiles } = require("./unq-score");
const { addDonationToLeader } = require("./donation-leaders");
const {
    getReferralV1Settings,
    resolveReferrerForUser,
    recordBonusLedger,
} = require("./referral-v1");
const { finalizeCampaignUsage, releaseCampaignUsage } = require("./referral-v2");
const { ensureProfileCardExists, supportsFreeProfileUserFields } = require("./public-handle");

function makeTransitionError(code, message) {
    const error = new Error(message);
    error.code = code;
    return error;
}

function canTransitionOrderStatus(current, next) {
    const nowStatus = String(current || "").toLowerCase();
    const nextStatus = String(next || "").toLowerCase();

    if (["approved", "rejected", "expired"].includes(nowStatus)) {
        return false;
    }
    return ["new", "contacted", "paid", "approved", "rejected", "expired"].includes(nextStatus);
}

async function activateOrderSlug(tx, order, now) {
    // The order is already locked. A released hold can still be approved while
    // the order is open, but never overwrite a subsequent reservation or sale.
    const activation = {
        ownerId: order.userId,
        status: "active",
        approvedAt: now,
        activatedAt: now,
        pendingExpiresAt: null,
        price: order.slugPrice,
    };
    const claimed = await tx.slug.updateMany({
        where: {
            fullSlug: order.slug,
            status: { in: ["free", "pending"] },
            onSale: false,
            OR: [{ ownerId: null }, { ownerId: order.userId }],
        },
        data: activation,
    });
    if (!claimed.count) {
        // An unlisted number is available too. A concurrent insert wins.
        const created = await tx.slug.createMany({
            data: [{
                letters: order.slug.slice(0, 3),
                digits: order.slug.slice(3),
                fullSlug: order.slug,
                requestedAt: order.createdAt,
                ...activation,
            }],
            skipDuplicates: true,
        });
        if (!created.count) {
            throw makeTransitionError("INVALID_STATUS_TRANSITION", "Номер уже занят или недоступен для выдачи.");
        }
    }

    // Checkout leaves owner_id empty until approval. Check the order history
    // after taking the number lock so a concurrent checkout cannot be missed.
    const newer = await tx.slugRequest.findFirst({
        where: {
            slug: order.slug,
            orderKind: "slug_purchase",
            id: { not: order.id },
            createdAt: { gte: order.createdAt },
        },
        select: { id: true },
    });
    if (newer) {
        throw makeTransitionError("INVALID_STATUS_TRANSITION", "На этот номер уже есть более новая заявка.");
    }
}

async function applyOrderStatusTransition({
    orderId,
    status,
    adminNote = "",
    adminActor = "system",
    source = "admin_api",
}) {
    const nextStatus = String(status || "").trim().toLowerCase();
    const note = String(adminNote || "").trim();
    const actor = String(adminActor || "system").trim() || "system";
    const transitionSource = String(source || "admin_api").trim() || "admin_api";

    const braceletPriceValue = await getBraceletPrice();
    const order = await prisma.slugRequest.findUnique({
        where: { id: orderId },
        include: {
            user: {
                select: { id: true, telegramChatId: true, firstName: true },
            },
        },
    });

    if (!order) {
        throw makeTransitionError("ORDER_NOT_FOUND", "Order not found");
    }

    if (!canTransitionOrderStatus(order.status, nextStatus)) {
        throw makeTransitionError(
            "INVALID_STATUS_TRANSITION",
            `Cannot transition order status ${order.status} -> ${nextStatus}`,
        );
    }

    const totalOrderAmount = Number(order.slugPrice || 0) + Number(order.planPrice || 0) + (order.bracelet ? braceletPriceValue : 0);
    const paymentDraft = await buildOrderPaymentDraft({
        orderId: order.id,
        amount: totalOrderAmount,
    });
    const paymentAuditNote = `${paymentDraft.provider}:${paymentDraft.reference}`;

    const isSubscriptionRenewal = order.orderKind === "subscription_renewal";
    const updated = await prisma.$transaction(async (tx) => {
        // The first decision wins, even across Telegram, the dashboard and payment callbacks.
        const change = await tx.slugRequest.updateMany({
            where: { id: order.id, status: order.status },
            data: {
                status: nextStatus,
                adminNote: note || null,
            },
        });
        if (!change.count) {
            throw makeTransitionError("INVALID_STATUS_TRANSITION", "Заявка уже обработана или изменилась.");
        }
        const row = { id: order.id, userId: order.userId, slug: order.slug, status: nextStatus, adminNote: note || null };

        if (nextStatus === "approved") {
            const now = new Date();
            const referralSettings = await getReferralV1Settings();
            if (!isSubscriptionRenewal) {
                await activateOrderSlug(tx, order, now);
            }

            const existingUser = await lockSubscriptionOwner(tx, row.userId);
            const planPrice = Number(order.planPrice || 0);
            const shouldRenewSubscription = isSubscriptionRenewal || planPrice > 0;
            if (shouldRenewSubscription && !isSubscriptionActive(existingUser, { now })) {
                await resetInactiveSubscriptionThemes(tx, { userId: row.userId });
            }
            if (shouldRenewSubscription) {
                await tx.user.update({
                    where: { id: row.userId },
                    data: buildSubscriptionRenewalPatch(existingUser, {
                        now,
                        months: Math.max(1, Number(order.subscriptionMonths || 1)),
                    }),
                });
            }

            const profileCardOwner = await tx.user.findUnique({
                where: { id: row.userId },
                select: {
                    id: true,
                    firstName: true,
                    displayName: true,
                },
            });
            if (profileCardOwner) {
                await ensureProfileCardExists({
                    tx,
                    user: profileCardOwner,
                });
            }

            if (!isSubscriptionRenewal && supportsFreeProfileUserFields()) {
                await tx.user.update({
                    where: { id: row.userId },
                    data: {
                        freeProfileDisabledAt: now,
                    },
                });
            }

            if (!isSubscriptionRenewal) {
                const hasPrimary = await tx.slug.count({
                    where: {
                        ownerId: row.userId,
                        isPrimary: true,
                        status: { in: ["approved", "active", "paused", "private"] },
                    },
                });
                if (!hasPrimary) {
                    await tx.slug.update({
                        where: { fullSlug: row.slug },
                        data: { isPrimary: true },
                    });
                }
            }

            if (order.status !== "approved" && tx.purchase && typeof tx.purchase.create === "function") {
                const slugPurchase = !isSubscriptionRenewal
                    ? await tx.purchase.create({
                        data: {
                            userId: row.userId,
                            type: "slug",
                            amount: Number(order.slugPrice || 0),
                            slug: row.slug,
                            purchasedAt: now,
                            approvedByAdmin: actor,
                            approvedAt: now,
                            note: `order:${row.id};payment:${paymentAuditNote}`,
                            refCode: order.refCode || null,
                            refSource: order.refSource || null,
                            refOffer: order.refOffer || null,
                            campaignId: order.campaignId || null,
                            promoCode: order.promoCode || null,
                            fraudVerdict: order.fraudVerdict || null,
                            fraudReason: order.fraudReason || null,
                            campaignSnapshot: order.campaignSnapshot || null,
                            inviteeDiscountApplied: Number(order.inviteeDiscountApplied || 0),
                            promoDiscountApplied: Number(order.promoDiscountApplied || 0),
                            bonusSpent: Number(order.bonusSpent || 0),
                            discountCapApplied: Number(order.discountCapApplied || 0),
                        },
                        select: { id: true },
                    })
                    : null;

                const planPrice = Number(order.planPrice || 0);
                if (planPrice > 0) {
                    const planPurchaseType = getPlanPurchaseType({ forceSubscriptionCharge: true });
                    const renewalWindow = getSubscriptionRenewalWindow(existingUser, {
                        now,
                        months: Math.max(1, Number(order.subscriptionMonths || 1)),
                    });
                    await tx.purchase.create({
                        data: {
                            userId: row.userId,
                            type: planPurchaseType,
                            amount: planPrice,
                            slug: null,
                            purchasedAt: now,
                            approvedByAdmin: actor,
                            approvedAt: now,
                            note: `order:${row.id};payment:${paymentAuditNote}`,
                            subscriptionPeriodStart: renewalWindow.startAt,
                            subscriptionPeriodEnd: renewalWindow.endAt,
                        },
                    });
                }

                if (!isSubscriptionRenewal && order.bracelet) {
                    await tx.purchase.create({
                        data: {
                            userId: row.userId,
                            type: "bracelet",
                            amount: braceletPriceValue,
                            slug: row.slug,
                            purchasedAt: now,
                            approvedByAdmin: actor,
                            approvedAt: now,
                            note: `order:${row.id};payment:${paymentAuditNote}`,
                        },
                    });
                }

                if (!isSubscriptionRenewal && slugPurchase) {
                    const isFraudAllowed = String(order.fraudVerdict || "allow") === "allow";
                    const promoApplied =
                        Number(order.promoDiscountApplied || 0) > 0 || Boolean(order.promoCode);
                    const rewardAmountFromSnapshot = Math.max(
                        0,
                        Math.round(Number(order?.campaignSnapshot?.referrerReward || referralSettings.referrerReward || 0)),
                    );
                    const shouldProcessReferral =
                        !promoApplied &&
                        (referralSettings.enabled ||
                            Number(order.inviteeDiscountApplied || 0) > 0 ||
                            Number(order.bonusSpent || 0) > 0 ||
                            Boolean(order.refCode));

                    if (shouldProcessReferral && tx.referralConversion) {
                    const referrer = await resolveReferrerForUser({
                        userId: row.userId,
                        explicitRefCode: order.refCode || "",
                        sessionRefCode: "",
                        tx,
                    });

                    let conversion = null;
                    if (referrer?.referrerId) {
                        conversion = await tx.referralConversion.upsert({
                            where: { orderId: row.id },
                            create: {
                                referrerId: referrer.referrerId,
                                referredId: row.userId,
                                refCode: referrer.refCode || order.refCode || null,
                                refSource: order.refSource || null,
                                refOffer: order.refOffer || null,
                                status: isFraudAllowed ? "approved" : "pending",
                                rewardAmount: isFraudAllowed ? rewardAmountFromSnapshot : 0,
                                inviteeDiscountApplied: Number(order.inviteeDiscountApplied || 0),
                                bonusSpent: Number(order.bonusSpent || 0),
                                orderId: row.id,
                                purchaseId: slugPurchase.id,
                                approvedAt: isFraudAllowed ? now : null,
                            },
                            update: {
                                status: isFraudAllowed ? "approved" : "pending",
                                rewardAmount: isFraudAllowed ? rewardAmountFromSnapshot : 0,
                                inviteeDiscountApplied: Number(order.inviteeDiscountApplied || 0),
                                bonusSpent: Number(order.bonusSpent || 0),
                                purchaseId: slugPurchase.id,
                                approvedAt: isFraudAllowed ? now : null,
                            },
                            select: { id: true, referrerId: true },
                        });
                    }

                    const bonusSpent = Math.max(0, Number(order.bonusSpent || 0));
                    if (bonusSpent > 0) {
                        await recordBonusLedger({
                            tx,
                            userId: row.userId,
                            delta: -bonusSpent,
                            kind: "bonus_spend",
                            idempotencyKey: `order:${row.id}:bonus_spend`,
                            orderId: row.id,
                            purchaseId: slugPurchase.id,
                            conversionId: conversion?.id || null,
                            note: "Bonus spent for approved order",
                        });
                    }

                    if (isFraudAllowed && conversion?.referrerId && rewardAmountFromSnapshot > 0) {
                        await recordBonusLedger({
                            tx,
                            userId: conversion.referrerId,
                            delta: rewardAmountFromSnapshot,
                            kind: "referral_reward",
                            idempotencyKey: `refconv:${conversion.id}:reward`,
                            orderId: row.id,
                            purchaseId: slugPurchase.id,
                            conversionId: conversion.id,
                            note: `Referral reward for order ${row.id}`,
                        });
                    }
                    }

                    if (!promoApplied) {
                        await finalizeCampaignUsage({
                            tx,
                            orderId: row.id,
                            purchaseId: slugPurchase.id,
                            amountSpent: Number(order.inviteeDiscountApplied || 0),
                        });
                    }
                }
            }
        }

        if (nextStatus === "rejected" && !isSubscriptionRenewal) {
            await tx.slug.updateMany({
                where: { fullSlug: row.slug, status: "pending", OR: [{ ownerId: null }, { ownerId: row.userId }] },
                data: {
                    ownerId: null,
                    status: "free",
                    isPrimary: false,
                    pauseMessage: null,
                    pendingExpiresAt: null,
                    approvedAt: null,
                    requestedAt: null,
                    activatedAt: null,
                },
            });
            await releaseCampaignUsage({
                tx,
                orderId: row.id,
            });
        }

        const userAfter =
            nextStatus === "approved"
                ? await tx.user.findUnique({
                    where: { id: row.userId },
                    select: { plan: true },
                })
                : null;
        return { ...row, approvedPlan: userAfter?.plan || null };
    });

    await logPaymentEvent({
        orderId: order.id,
        userId: order.userId,
        status: updated.status,
        provider: paymentDraft.provider,
        reference: paymentDraft.reference,
        amount: paymentDraft.amount,
        actor,
        source: transitionSource,
        note: updated.adminNote || "",
    });

    if (nextStatus === "approved" && paymentDraft.amount > 0) {
        try {
            await addDonationToLeader({
                userId: order.userId,
                amount: paymentDraft.amount,
                sourceKey: `order:${order.id}:approved`,
                note: `Approved order ${order.id}`,
                adminLogin: actor,
            });
        } catch (error) {
            console.error("[express-app] failed to add order amount to donation leaders", error);
        }
    }

    if (nextStatus === "approved") {
        try {
            await sendSlugApprovedToUser({
                telegramId: order.user?.telegramChatId || "",
                slug: updated.slug,
                plan: Number(order.planPrice) > 0 || order.orderKind === "subscription_renewal" ? "premium" : "none",
                hasBracelet: Boolean(order.bracelet),
                subscriptionMonths: isSubscriptionRenewal ? order.subscriptionMonths || 1 : null,
            });
        } catch (error) {
            console.error("[express-app] failed to send approval notification", error);
        }
    }

    if (nextStatus === "paid") {
        try {
            await sendSlugAwaitingPaymentToUser({
                telegramId: order.user?.telegramChatId || "",
                slug: updated.slug,
            });
        } catch (error) {
            console.error("[express-app] failed to send payment-pending notification", error);
        }
    }

    if (nextStatus === "approved" || nextStatus === "rejected") {
        try {
            await recalculateAndRefreshPercentiles(updated.userId);
        } catch (error) {
            console.error("[express-app] failed to recalculate score after order status change", error);
        }
    }

    if (nextStatus === "rejected") {
        try {
            await sendSlugRejectedToUser({
                telegramId: order.user?.telegramChatId || "",
                slug: updated.slug,
                premium: isSubscriptionRenewal,
                adminNote: transitionSource === "telegram_callback" ? "" : updated.adminNote,
            });
        } catch (error) {
            console.error("[express-app] failed to send rejection notification", error);
        }
    }

    return { updated, order, payment: paymentDraft };
}

module.exports = {
    applyOrderStatusTransition,
};
