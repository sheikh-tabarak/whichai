import dbConnect from "@/app/api/server";
import aitools from "@/models/aitool";
import categories from "@/models/categories"; // ensure model is registered for populate
import {
    getHeadlineMetrics,
    getSerializedCategoriesWithStats,
    getSubmitterAggregations,
    getTimeSeriesData,
} from "@/lib/adminQueries";
import {
    validateAdminAuth,
    jsonResponse,
    errorResponse,
    handleCorsOptions,
    serializeTool,
} from "@/lib/adminAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS() {
    return handleCorsOptions();
}

export async function GET(request) {
    try {
        const auth = validateAdminAuth(request);
        if (!auth.authorized) return auth.response;

        await dbConnect();
        // Touch categories model so Mongoose never throws MissingSchemaError
        void categories;

        const { searchParams } = new URL(request.url);
        const range = searchParams.get("range") || "7d";

        const [kpis, timeSeries, catsWithStats, recentDocs, pendingDocs, submitters] = await Promise.all([
            getHeadlineMetrics(),
            getTimeSeriesData(range),
            getSerializedCategoriesWithStats(),
            aitools
                .find({})
                .populate("category")
                .sort({ dataCreated: -1 })
                .limit(10)
                .lean(),
            aitools
                .find({ $or: [{ status: "pending" }, { status: false }] })
                .populate("category")
                .sort({ dataCreated: -1 })
                .limit(5)
                .lean(),
            getSubmitterAggregations(),
        ]);

        const topCategories = [...catsWithStats]
            .sort((a, b) => b.toolCount - a.toolCount)
            .slice(0, 10)
            .map((c) => ({
                label: c.name.length > 18 ? `${c.name.slice(0, 16)}…` : c.name,
                fullName: c.name,
                value: c.toolCount,
                approved: c.approvedCount,
                pending: c.pendingCount,
            }));

        const pendingSubmittersList = submitters
            .filter((s) => s.hasPending)
            .sort((a, b) => b.pendingCount - a.pendingCount)
            .slice(0, 5);

        return jsonResponse({
            kpis,
            range: timeSeries.range,
            charts: {
                daily: timeSeries.daily,
                monthly: timeSeries.monthly,
                categories: topCategories,
                pricing: timeSeries.pricing,
            },
            traffic: {
                available: false,
                reason:
                    "No pageview, outbound click, or visitor analytics collection is configured in WhichAI yet. Recommendation: add an analytics_events collection (or connect Vercel Web Analytics) to track tool pageviews, clicks, and searches.",
            },
            recentActivity: recentDocs.map(serializeTool),
            pendingQueues: [
                {
                    key: "pendingTools",
                    label: "Pending Tool Approvals",
                    count: kpis.pendingTools,
                    resourceKey: "tools",
                    items: pendingDocs.map(serializeTool),
                },
                {
                    key: "scheduledTools",
                    label: "Scheduled Drip Queue (30/day)",
                    count: kpis.scheduledTools,
                    resourceKey: "tools",
                    items: [],
                },
                {
                    key: "pendingSubmitters",
                    label: "Submitters Awaiting Review",
                    count: kpis.pendingSubmitters,
                    resourceKey: "submitters",
                    items: pendingSubmittersList,
                },
            ],
            timestamp: new Date().toISOString(),
        });
    } catch (error) {
        return errorResponse("Failed to load overview metrics", 500, error?.message);
    }
}
