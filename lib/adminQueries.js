import aitools from "@/models/aitool";
import categories from "@/models/categories";
import { encodeSubmitterId, serializeCategory, toIsoString } from "@/lib/adminAuth";

const APPROVED_MATCH = { $in: ["approved", true] };
const PENDING_MATCH = { $in: ["pending", false] };

export async function getHeadlineMetrics() {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [statsAgg, totalCategories, submitterAgg] = await Promise.all([
        aitools.aggregate([
            {
                $group: {
                    _id: null,
                    totalTools: { $sum: 1 },
                    approvedTools: {
                        $sum: {
                            $cond: [{ $in: ["$status", ["approved", true]] }, 1, 0],
                        },
                    },
                    pendingTools: {
                        $sum: {
                            $cond: [{ $in: ["$status", ["pending", false]] }, 1, 0],
                        },
                    },
                    scheduledTools: {
                        $sum: {
                            $cond: [{ $eq: ["$status", "scheduled"] }, 1, 0],
                        },
                    },
                    rejectedTools: {
                        $sum: {
                            $cond: [{ $eq: ["$status", "rejected"] }, 1, 0],
                        },
                    },
                    featuredTools: {
                        $sum: {
                            $cond: [{ $eq: ["$isFeatured", true] }, 1, 0],
                        },
                    },
                    verifiedTools: {
                        $sum: {
                            $cond: [{ $eq: ["$isVerified", true] }, 1, 0],
                        },
                    },
                    recentSubmissions7d: {
                        $sum: {
                            $cond: [{ $gte: ["$dataCreated", sevenDaysAgo] }, 1, 0],
                        },
                    },
                    paidTools: {
                        $sum: {
                            $cond: [{ $eq: ["$paymentStatus", "paid"] }, 1, 0],
                        },
                    },
                    totalRevenueUsd: {
                        $sum: {
                            $cond: [
                                { $eq: ["$paymentStatus", "paid"] },
                                { $ifNull: ["$paymentAmountUsd", 0] },
                                0,
                            ],
                        },
                    },
                },
            },
        ]),
        categories.countDocuments(),
        aitools.aggregate([
            {
                $match: {
                    posted_by_email: { $exists: true, $type: "string", $ne: "" },
                },
            },
            {
                $group: {
                    _id: { $toLower: { $trim: { input: "$posted_by_email" } } },
                    hasPending: {
                        $max: { $cond: [{ $in: ["$status", ["pending", false]] }, 1, 0] },
                    },
                },
            },
            {
                $group: {
                    _id: null,
                    uniqueSubmitters: { $sum: 1 },
                    pendingSubmitters: { $sum: "$hasPending" },
                },
            },
        ]),
    ]);

    const s = statsAgg[0] || {};
    const sub = submitterAgg[0] || {};

    return {
        totalTools: s.totalTools || 0,
        pendingTools: s.pendingTools || 0,
        scheduledTools: s.scheduledTools || 0,
        approvedTools: s.approvedTools || 0,
        rejectedTools: s.rejectedTools || 0,
        featuredTools: s.featuredTools || 0,
        verifiedTools: s.verifiedTools || 0,
        recentSubmissions7d: s.recentSubmissions7d || 0,
        paidTools: s.paidTools || 0,
        totalRevenueUsd: Math.round((s.totalRevenueUsd || 0) * 100) / 100,
        totalCategories: totalCategories || 0,
        uniqueSubmitters: sub.uniqueSubmitters || 0,
        pendingSubmitters: sub.pendingSubmitters || 0,
    };
}

export async function getCategoryStatsMap() {
    const agg = await aitools.aggregate([
        {
            $group: {
                _id: "$category",
                toolCount: { $sum: 1 },
                approvedCount: {
                    $sum: {
                        $cond: [{ $in: ["$status", ["approved", true]] }, 1, 0],
                    },
                },
                pendingCount: {
                    $sum: {
                        $cond: [{ $in: ["$status", ["pending", false]] }, 1, 0],
                    },
                },
                rejectedCount: {
                    $sum: {
                        $cond: [{ $eq: ["$status", "rejected"] }, 1, 0],
                    },
                },
            },
        },
    ]);

    const map = new Map();
    for (const row of agg) {
        if (row._id) {
            map.set(String(row._id), {
                toolCount: row.toolCount || 0,
                approvedCount: row.approvedCount || 0,
                pendingCount: row.pendingCount || 0,
                rejectedCount: row.rejectedCount || 0,
            });
        }
    }
    return map;
}

export async function getSerializedCategoriesWithStats() {
    const [cats, statsMap] = await Promise.all([
        categories.find({}).sort({ name: 1 }).lean(),
        getCategoryStatsMap(),
    ]);

    return cats.map((cat) => {
        const counts = statsMap.get(String(cat._id)) || {
            toolCount: 0,
            approvedCount: 0,
            pendingCount: 0,
            rejectedCount: 0,
        };
        return serializeCategory(cat, counts);
    });
}

export async function getSubmitterAggregations() {
    const rows = await aitools.aggregate([
        {
            $match: {
                posted_by_email: { $exists: true, $type: "string", $ne: "" },
            },
        },
        {
            $sort: { dataCreated: -1 },
        },
        {
            $group: {
                _id: { $toLower: { $trim: { input: "$posted_by_email" } } },
                name: { $first: "$posted_by" },
                toolCount: { $sum: 1 },
                approvedCount: {
                    $sum: { $cond: [{ $in: ["$status", ["approved", true]] }, 1, 0] },
                },
                pendingCount: {
                    $sum: { $cond: [{ $in: ["$status", ["pending", false]] }, 1, 0] },
                },
                rejectedCount: {
                    $sum: { $cond: [{ $eq: ["$status", "rejected"] }, 1, 0] },
                },
                featuredCount: {
                    $sum: { $cond: [{ $eq: ["$isFeatured", true] }, 1, 0] },
                },
                firstSubmittedAt: { $min: "$dataCreated" },
                lastSubmittedAt: { $max: "$dataCreated" },
                toolNames: { $push: "$name" },
            },
        },
    ]);

    return rows.map((r) => ({
        id: encodeSubmitterId(r._id),
        _id: encodeSubmitterId(r._id),
        email: r._id,
        name: (r.name || "").trim() || r._id.split("@")[0],
        toolCount: r.toolCount || 0,
        approvedCount: r.approvedCount || 0,
        pendingCount: r.pendingCount || 0,
        rejectedCount: r.rejectedCount || 0,
        featuredCount: r.featuredCount || 0,
        hasPending: (r.pendingCount || 0) > 0,
        status: (r.pendingCount || 0) > 0 ? "pending" : (r.approvedCount || 0) > 0 ? "approved" : "rejected",
        firstSubmittedAt: toIsoString(r.firstSubmittedAt),
        lastSubmittedAt: toIsoString(r.lastSubmittedAt),
        toolsSummary: (r.toolNames || []).slice(0, 8).join(", "),
    }));
}

export async function getTimeSeriesData(rangeParam) {
    const validRange = ["7d", "14d", "30d", "6m", "12m"].includes(rangeParam) ? rangeParam : "7d";
    const dailyDays = validRange === "30d" ? 30 : validRange === "14d" ? 14 : validRange === "7d" ? 7 : 30;
    const monthlyMonths = validRange === "6m" ? 6 : 12;

    const now = new Date();
    const dailyStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - (dailyDays - 1)));
    const monthlyStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (monthlyMonths - 1), 1));

    const [dailyAgg, monthlyAgg, pricingAgg] = await Promise.all([
        aitools.aggregate([
            { $match: { dataCreated: { $gte: dailyStart } } },
            {
                $group: {
                    _id: { $dateToString: { format: "%Y-%m-%d", date: "$dataCreated", timezone: "UTC" } },
                    value: { $sum: 1 },
                    approved: { $sum: { $cond: [{ $in: ["$status", ["approved", true]] }, 1, 0] } },
                    pending: { $sum: { $cond: [{ $in: ["$status", ["pending", false]] }, 1, 0] } },
                },
            },
        ]),
        aitools.aggregate([
            { $match: { dataCreated: { $gte: monthlyStart } } },
            {
                $group: {
                    _id: { $dateToString: { format: "%Y-%m", date: "$dataCreated", timezone: "UTC" } },
                    value: { $sum: 1 },
                    approved: { $sum: { $cond: [{ $in: ["$status", ["approved", true]] }, 1, 0] } },
                    pending: { $sum: { $cond: [{ $in: ["$status", ["pending", false]] }, 1, 0] } },
                },
            },
        ]),
        aitools.aggregate([
            {
                $group: {
                    _id: { $toLower: { $trim: { input: { $ifNull: ["$pricing", "other"] } } } },
                    value: { $sum: 1 },
                },
            },
            { $sort: { value: -1 } },
        ]),
    ]);

    const dailyMap = new Map(dailyAgg.map((d) => [d._id, d]));
    const daily = [];
    for (let i = dailyDays - 1; i >= 0; i--) {
        const dt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
        const key = dt.toISOString().slice(0, 10);
        const label = dt.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
        const row = dailyMap.get(key);
        daily.push({
            date: key,
            label,
            value: row?.value || 0,
            approved: row?.approved || 0,
            pending: row?.pending || 0,
        });
    }

    const monthlyMap = new Map(monthlyAgg.map((m) => [m._id, m]));
    const monthly = [];
    for (let i = monthlyMonths - 1; i >= 0; i--) {
        const dt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
        const key = dt.toISOString().slice(0, 7);
        const label = dt.toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
        const row = monthlyMap.get(key);
        monthly.push({
            month: key,
            label,
            value: row?.value || 0,
            approved: row?.approved || 0,
            pending: row?.pending || 0,
        });
    }

    const pricing = pricingAgg.map((p) => {
        const raw = p._id || "other";
        const label = raw.charAt(0).toUpperCase() + raw.slice(1);
        return { label, value: p.value || 0 };
    });

    return { range: validRange, daily, monthly, pricing };
}

export { APPROVED_MATCH, PENDING_MATCH };
