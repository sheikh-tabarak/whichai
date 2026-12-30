import dbConnect from "@/app/api/server";
import categories from "@/models/categories";
import {
    PLATFORM_ID,
    PLATFORM_NAME,
    validateAdminAuth,
    jsonResponse,
    errorResponse,
    handleCorsOptions,
    getLiveUrl,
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

        const liveUrl = getLiveUrl(request);
        const apiBaseUrl = `${liveUrl}/api/admin`;

        let categoryFilterOptions = [{ value: "all", label: "All Categories" }];
        try {
            await dbConnect();
            const cats = await categories.find({}, "name").sort({ name: 1 }).lean();
            categoryFilterOptions = [
                { value: "all", label: "All Categories" },
                ...cats.map((c) => ({ value: String(c._id), label: c.name })),
            ];
        } catch {
            // Keep manifest available even if DB is temporarily unreachable
        }

        return jsonResponse({
            id: PLATFORM_ID,
            name: PLATFORM_NAME,
            tagline: "Curated AI Tools Directory & Moderation Console",
            category: "AI Directory",
            logoIcon: "Bot",
            accentColor: "from-purple-500 to-pink-500",
            platformUrl: liveUrl,
            apiBaseUrl,
            iconUrl: `${liveUrl}/apple-icon.png`,
            navigation: [
                { key: "overview", title: "Overview", icon: "LayoutDashboard", type: "overview" },
                { key: "tools", title: "All Tools", icon: "Bot", type: "resource", endpoint: "/tools" },
                {
                    key: "pending-tools",
                    title: "Pending Approvals",
                    icon: "Clock",
                    type: "custom",
                    href: "/r/tools?status=pending",
                },
                {
                    key: "scheduled-tools",
                    title: "Scheduled Drip Queue",
                    icon: "CalendarClock",
                    type: "custom",
                    href: "/r/tools?status=scheduled",
                },
                {
                    key: "featured-tools",
                    title: "Featured Tools",
                    icon: "Star",
                    type: "custom",
                    href: "/r/tools?isFeatured=true",
                },
                {
                    key: "categories",
                    title: "Categories",
                    icon: "Tag",
                    type: "resource",
                    endpoint: "/categories",
                },
                {
                    key: "submitters",
                    title: "Submitters",
                    icon: "Mail",
                    type: "resource",
                    endpoint: "/submitters",
                },
            ],
            kpis: [
                { key: "totalTools", label: "Total AI Tools", icon: "Bot", tone: "default", source: "/overview" },
                { key: "pendingTools", label: "Pending Approvals", icon: "Clock", tone: "warning", source: "/overview" },
                { key: "scheduledTools", label: "Scheduled (30/day)", icon: "CalendarClock", tone: "info", source: "/overview" },
                { key: "approvedTools", label: "Approved Tools", icon: "CheckCircle", tone: "success", source: "/overview" },
                { key: "rejectedTools", label: "Rejected Tools", icon: "XCircle", tone: "danger", source: "/overview" },
                { key: "featuredTools", label: "Featured Tools", icon: "Star", tone: "info", source: "/overview" },
                { key: "verifiedTools", label: "Verified Tools", icon: "ShieldCheck", tone: "success", source: "/overview" },
                { key: "totalCategories", label: "Categories", icon: "Tag", tone: "info", source: "/overview" },
                { key: "uniqueSubmitters", label: "Submitters", icon: "Users", tone: "default", source: "/overview" },
                { key: "paidTools", label: "Paid Listings", icon: "Coins", tone: "success", source: "/overview" },
                { key: "totalRevenueUsd", label: "Crypto Revenue ($)", icon: "DollarSign", tone: "success", source: "/overview" },
            ],
            charts: [
                {
                    key: "dailySubmissions",
                    title: "Tool Submissions (Daily)",
                    type: "area",
                    endpoint: "/overview",
                    seriesKey: "daily",
                    ranges: ["7d", "14d", "30d"],
                    series: [
                        { key: "value", label: "Submitted", color: "#a855f7" },
                        { key: "approved", label: "Approved", color: "#10b981" },
                        { key: "pending", label: "Pending", color: "#f59e0b" },
                    ],
                },
                {
                    key: "monthlySubmissions",
                    title: "Tool Submissions (Monthly)",
                    type: "bar",
                    endpoint: "/overview",
                    seriesKey: "monthly",
                    ranges: ["6m", "12m"],
                    series: [
                        { key: "value", label: "Submitted", color: "#ec4899" },
                        { key: "approved", label: "Approved", color: "#10b981" },
                        { key: "pending", label: "Pending", color: "#f59e0b" },
                    ],
                },
                {
                    key: "categoryDistribution",
                    title: "Top Categories",
                    type: "bar",
                    endpoint: "/overview",
                    seriesKey: "categories",
                    series: [
                        { key: "approved", label: "Approved", color: "#10b981" },
                        { key: "pending", label: "Pending", color: "#f59e0b" },
                    ],
                },
                {
                    key: "pricingDistribution",
                    title: "Pricing Tiers",
                    type: "bar",
                    endpoint: "/overview",
                    seriesKey: "pricing",
                    series: [{ key: "value", label: "Tools", color: "#38bdf8" }],
                },
            ],
            resources: [
                {
                    key: "tools",
                    title: "AI Tools Directory",
                    singular: "AI Tool",
                    description:
                        "Moderate submitted AI tools, toggle featured/verified badges, filter by category or pricing tier, and approve or reject listings.",
                    endpoint: "/tools",
                    idField: "id",
                    searchable: true,
                    searchPlaceholder: "Search tools by name, description, tag, submitter, or email...",
                    defaultSort: { field: "dataCreated", order: "desc" },
                    filters: [
                        {
                            key: "status",
                            label: "Status",
                            options: [
                                { value: "all", label: "All" },
                                { value: "pending", label: "Pending" },
                                { value: "scheduled", label: "Scheduled" },
                                { value: "approved", label: "Approved" },
                                { value: "rejected", label: "Rejected" },
                            ],
                        },
                        {
                            key: "category",
                            label: "Category",
                            options: categoryFilterOptions,
                        },
                        {
                            key: "pricing",
                            label: "Pricing",
                            options: [
                                { value: "all", label: "All Pricing" },
                                { value: "Free", label: "Free" },
                                { value: "Freemium", label: "Freemium" },
                                { value: "Paid", label: "Paid" },
                                { value: "Subscription", label: "Subscription" },
                            ],
                        },
                        {
                            key: "isFeatured",
                            label: "Featured",
                            options: [
                                { value: "all", label: "All Featured" },
                                { value: "true", label: "Featured Only" },
                                { value: "false", label: "Not Featured" },
                            ],
                        },
                        {
                            key: "isVerified",
                            label: "Verified",
                            options: [
                                { value: "all", label: "All Verified" },
                                { value: "true", label: "Verified Only" },
                                { value: "false", label: "Unverified" },
                            ],
                        },
                        {
                            key: "paymentStatus",
                            label: "Payment",
                            options: [
                                { value: "all", label: "All Payments" },
                                { value: "paid", label: "Paid ($1 Crypto)" },
                                { value: "free", label: "Free" },
                            ],
                        },
                    ],
                    columns: [
                        { key: "name", label: "Tool Name", type: "text", sortable: true },
                        { key: "category", label: "Category", type: "relation" },
                        { key: "pricing", label: "Pricing", type: "badge", sortable: true },
                        { key: "posted_by_email", label: "Submitter Email", type: "email" },
                        { key: "status", label: "Status", type: "badge", sortable: true },
                        { key: "paymentStatus", label: "Payment", type: "badge" },
                        { key: "qualityTier", label: "Trust", type: "badge" },
                        { key: "qualityScore", label: "Score", type: "number", sortable: true },
                        { key: "scheduledFor", label: "Scheduled", type: "datetime", sortable: true },
                        { key: "isFeatured", label: "Featured", type: "boolean", sortable: true },
                        { key: "isVerified", label: "Verified", type: "boolean", sortable: true },
                        { key: "dataCreated", label: "Submitted", type: "datetime", sortable: true },
                    ],
                    detailFields: [
                        { key: "name", label: "Tool Name", type: "text" },
                        { key: "slug", label: "Slug", type: "text", muted: true },
                        { key: "link", label: "Website URL", type: "url" },
                        { key: "category", label: "Category", type: "relation" },
                        { key: "pricing", label: "Pricing", type: "badge" },
                        { key: "status", label: "Status", type: "badge" },
                        { key: "qualityTier", label: "Trust Tier", type: "badge" },
                        { key: "qualityScore", label: "Quality Score", type: "number" },
                        { key: "qualitySummary", label: "Check Flags", type: "longtext" },
                        { key: "scheduledFor", label: "Scheduled For", type: "datetime" },
                        { key: "publishedAt", label: "Published At", type: "datetime" },
                        { key: "paymentStatus", label: "Payment Status", type: "badge" },
                        { key: "paymentAmountUsd", label: "Listing Fee ($)", type: "currency" },
                        { key: "paymentNetwork", label: "Crypto Network", type: "text", muted: true },
                        { key: "paymentToken", label: "Crypto Token", type: "text", muted: true },
                        { key: "paymentTxHash", label: "Transaction Hash", type: "text", muted: true },
                        { key: "paidAt", label: "Paid At", type: "datetime" },
                        { key: "isFeatured", label: "Featured", type: "boolean" },
                        { key: "isVerified", label: "Verified", type: "boolean" },
                        { key: "rating", label: "Rating", type: "number" },
                        { key: "posted_by", label: "Submitted By", type: "text" },
                        { key: "posted_by_email", label: "Submitter Email", type: "email" },
                        { key: "tagsSummary", label: "Tags", type: "text" },
                        { key: "rejectionReason", label: "Rejection Reason", type: "longtext" },
                        { key: "description", label: "Short Description", type: "longtext" },
                        { key: "longDescription", label: "Detailed Overview", type: "longtext" },
                        { key: "featuresSummary", label: "Key Features", type: "longtext" },
                        { key: "prosSummary", label: "Pros", type: "longtext" },
                        { key: "consSummary", label: "Cons", type: "longtext" },
                        { key: "image", label: "Image URL", type: "url" },
                        { key: "reviewedAt", label: "Last Reviewed", type: "datetime" },
                        { key: "dataCreated", label: "Submitted At", type: "datetime" },
                    ],
                    rowActions: [
                        {
                            key: "check",
                            label: "Run Check",
                            method: "POST",
                            path: "/tools/:id/check",
                            tone: "neutral",
                        },
                        {
                            key: "approve",
                            label: "Approve",
                            method: "POST",
                            path: "/tools/:id/approve",
                            tone: "success",
                            showWhen: { field: "status", notEquals: "approved" },
                        },
                        {
                            key: "reject",
                            label: "Reject",
                            method: "POST",
                            path: "/tools/:id/reject",
                            tone: "warning",
                            promptReason: true,
                            reasonLabel: "Rejection reason (optional)",
                            showWhen: { field: "status", notEquals: "rejected" },
                        },
                        {
                            key: "feature",
                            label: "Feature",
                            method: "POST",
                            path: "/tools/:id/toggle-featured",
                            tone: "neutral",
                            body: { isFeatured: true },
                            showWhen: { field: "isFeatured", notEquals: true },
                        },
                        {
                            key: "unfeature",
                            label: "Unfeature",
                            method: "POST",
                            path: "/tools/:id/toggle-featured",
                            tone: "neutral",
                            body: { isFeatured: false },
                            showWhen: { field: "isFeatured", equals: true },
                        },
                        {
                            key: "verify",
                            label: "Verify",
                            method: "POST",
                            path: "/tools/:id/verify",
                            tone: "success",
                            body: { isVerified: true },
                            showWhen: { field: "isVerified", notEquals: true },
                        },
                        {
                            key: "unverify",
                            label: "Unverify",
                            method: "POST",
                            path: "/tools/:id/verify",
                            tone: "warning",
                            body: { isVerified: false },
                            showWhen: { field: "isVerified", equals: true },
                        },
                        {
                            key: "delete",
                            label: "Delete",
                            method: "DELETE",
                            path: "/tools/:id",
                            tone: "danger",
                            confirm: "Permanently delete this AI tool from WhichAI?",
                        },
                    ],
                },
                {
                    key: "categories",
                    title: "Categories",
                    singular: "Category",
                    description:
                        "Manage AI tool categories, inspect listing coverage (approved vs. pending), and remove unused categories.",
                    endpoint: "/categories",
                    idField: "id",
                    searchable: true,
                    searchPlaceholder: "Search categories by name, slug, or description...",
                    defaultSort: { field: "toolCount", order: "desc" },
                    filters: [
                        {
                            key: "status",
                            label: "Usage",
                            options: [
                                { value: "all", label: "All" },
                                { value: "populated", label: "With Tools" },
                                { value: "empty", label: "Empty" },
                            ],
                        },
                    ],
                    columns: [
                        { key: "name", label: "Category Name", type: "text", sortable: true },
                        { key: "slug", label: "Slug", type: "text", muted: true, sortable: true },
                        { key: "toolCount", label: "Total Tools", type: "number", sortable: true },
                        { key: "approvedCount", label: "Approved", type: "number", sortable: true },
                        { key: "pendingCount", label: "Pending", type: "number", sortable: true },
                        { key: "status", label: "State", type: "badge" },
                    ],
                    detailFields: [
                        { key: "name", label: "Category Name", type: "text" },
                        { key: "slug", label: "Slug", type: "text", muted: true },
                        { key: "icon", label: "Icon Path", type: "text", muted: true },
                        { key: "description", label: "Description", type: "longtext" },
                        { key: "toolCount", label: "Total Tools", type: "number" },
                        { key: "approvedCount", label: "Approved Tools", type: "number" },
                        { key: "pendingCount", label: "Pending Tools", type: "number" },
                        { key: "rejectedCount", label: "Rejected Tools", type: "number" },
                    ],
                    rowActions: [
                        {
                            key: "delete",
                            label: "Delete",
                            method: "DELETE",
                            path: "/categories/:id",
                            tone: "danger",
                            confirm: "Delete this empty category from WhichAI?",
                            showWhen: { field: "toolCount", equals: 0 },
                        },
                    ],
                },
                {
                    key: "submitters",
                    title: "Submitters & Emails",
                    singular: "Submitter",
                    description:
                        "Unique submitters aggregated from AI tool submissions. Audit email reputation and bulk-approve or reject pending queues.",
                    endpoint: "/submitters",
                    idField: "id",
                    searchable: true,
                    searchPlaceholder: "Search submitters by email or name...",
                    defaultSort: { field: "pendingCount", order: "desc" },
                    filters: [
                        {
                            key: "status",
                            label: "Queue",
                            options: [
                                { value: "all", label: "All Submitters" },
                                { value: "pending", label: "Has Pending" },
                                { value: "approved", label: "Approved Only" },
                                { value: "rejected", label: "Rejected Only" },
                            ],
                        },
                    ],
                    columns: [
                        { key: "email", label: "Submitter Email", type: "email", sortable: true },
                        { key: "name", label: "Name", type: "text", sortable: true },
                        { key: "toolCount", label: "Submitted", type: "number", sortable: true },
                        { key: "approvedCount", label: "Approved", type: "number", sortable: true },
                        { key: "pendingCount", label: "Pending", type: "number", sortable: true },
                        { key: "status", label: "Status", type: "badge" },
                        { key: "lastSubmittedAt", label: "Latest Submission", type: "datetime", sortable: true },
                    ],
                    detailFields: [
                        { key: "email", label: "Submitter Email", type: "email" },
                        { key: "name", label: "Latest Name", type: "text" },
                        { key: "toolCount", label: "Total Submitted", type: "number" },
                        { key: "approvedCount", label: "Approved", type: "number" },
                        { key: "pendingCount", label: "Pending", type: "number" },
                        { key: "rejectedCount", label: "Rejected", type: "number" },
                        { key: "featuredCount", label: "Featured", type: "number" },
                        { key: "toolsSummary", label: "Recent Tools", type: "longtext" },
                        { key: "firstSubmittedAt", label: "First Submission", type: "datetime" },
                        { key: "lastSubmittedAt", label: "Latest Submission", type: "datetime" },
                    ],
                    rowActions: [
                        {
                            key: "approveAll",
                            label: "Approve Pending",
                            method: "POST",
                            path: "/submitters/:id/approve",
                            tone: "success",
                            confirm: "Approve all pending tools submitted by this email address?",
                            showWhen: { field: "hasPending", equals: true },
                        },
                        {
                            key: "rejectAll",
                            label: "Reject Pending",
                            method: "POST",
                            path: "/submitters/:id/reject",
                            tone: "warning",
                            promptReason: true,
                            reasonLabel: "Rejection reason (optional)",
                            showWhen: { field: "hasPending", equals: true },
                        },
                    ],
                },
            ],
        });
    } catch (error) {
        return errorResponse("Failed to generate manifest", 500, error?.message);
    }
}
