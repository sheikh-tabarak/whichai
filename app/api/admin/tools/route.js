import dbConnect from "@/app/api/server";
import aitools from "@/models/aitool";
import categories from "@/models/categories";
import {
    validateAdminAuth,
    jsonResponse,
    errorResponse,
    handleCorsOptions,
    serializeTool,
    buildStatusQuery,
    escapeRegex,
    isValidObjectId,
    parsePagination,
    slugify,
    normalizeStatus,
} from "@/lib/adminAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_SORT_FIELDS = new Set([
    "dataCreated",
    "scheduledFor",
    "publishedAt",
    "qualityScore",
    "name",
    "status",
    "pricing",
    "isFeatured",
    "isVerified",
    "rating",
    "reviewedAt",
]);

function toStringArray(val) {
    if (Array.isArray(val)) return val.map((v) => String(v).trim()).filter(Boolean);
    if (typeof val === "string") return val.split(",").map((v) => v.trim()).filter(Boolean);
    return [];
}

export async function OPTIONS() {
    return handleCorsOptions();
}

export async function GET(request) {
    try {
        const auth = validateAdminAuth(request);
        if (!auth.authorized) return auth.response;

        await dbConnect();
        void categories;

        const { searchParams } = new URL(request.url);
        const search = (searchParams.get("search") || "").trim();
        const statusFilter = (searchParams.get("status") || "all").trim().toLowerCase();
        const categoryFilter = (searchParams.get("category") || "").trim();
        const pricingFilter = (searchParams.get("pricing") || "").trim();
        const featuredFilter = (searchParams.get("isFeatured") || searchParams.get("featured") || "all").trim().toLowerCase();
        const verifiedFilter = (searchParams.get("isVerified") || searchParams.get("verified") || "all").trim().toLowerCase();
        const paymentFilter = (searchParams.get("paymentStatus") || "all").trim().toLowerCase();
        const sortByParam = searchParams.get("sortBy") || "dataCreated";
        const sortBy = ALLOWED_SORT_FIELDS.has(sortByParam) ? sortByParam : "dataCreated";
        const sortOrder = searchParams.get("sortOrder") === "asc" ? 1 : -1;

        const { page, limit, skip } = parsePagination(searchParams, 20, 100);

        const queryConditions = [];

        const statusQuery = buildStatusQuery(statusFilter);
        if (statusQuery) {
            queryConditions.push(statusQuery);
        }

        if (categoryFilter && categoryFilter !== "all") {
            if (isValidObjectId(categoryFilter)) {
                queryConditions.push({ $or: [{ category: categoryFilter }, { additionalCategories: categoryFilter }] });
            } else {
                const matchedCat = await categories.findOne({ slug: categoryFilter }, "_id").lean();
                if (!matchedCat) {
                    const [allCount, pendingCount, approvedCount, rejectedCount] = await Promise.all([
                        aitools.countDocuments(),
                        aitools.countDocuments({ $or: [{ status: "pending" }, { status: false }] }),
                        aitools.countDocuments({ $or: [{ status: "approved" }, { status: true }] }),
                        aitools.countDocuments({ status: "rejected" }),
                    ]);
                    return jsonResponse({
                        items: [],
                        tools: [],
                        pagination: { total: 0, page, limit, totalPages: 1 },
                        counts: { all: allCount, pending: pendingCount, approved: approvedCount, rejected: rejectedCount },
                    });
                }
                queryConditions.push({ $or: [{ category: matchedCat._id }, { additionalCategories: matchedCat._id }] });
            }
        }

        if (pricingFilter && pricingFilter.toLowerCase() !== "all") {
            queryConditions.push({ pricing: new RegExp(`^${escapeRegex(pricingFilter)}$`, "i") });
        }

        if (featuredFilter === "true") {
            queryConditions.push({ isFeatured: true });
        } else if (featuredFilter === "false") {
            queryConditions.push({ isFeatured: { $ne: true } });
        }

        if (verifiedFilter === "true") {
            queryConditions.push({ isVerified: true });
        } else if (verifiedFilter === "false") {
            queryConditions.push({ isVerified: { $ne: true } });
        }

        if (paymentFilter === "paid") {
            queryConditions.push({ paymentStatus: "paid" });
        } else if (paymentFilter === "free") {
            queryConditions.push({ $or: [{ paymentStatus: "free" }, { paymentStatus: { $exists: false } }] });
        }

        if (search) {
            const regex = new RegExp(escapeRegex(search), "i");
            queryConditions.push({
                $or: [
                    { name: regex },
                    { slug: regex },
                    { description: regex },
                    { posted_by: regex },
                    { posted_by_email: regex },
                    { tags: regex },
                ],
            });
        }

        const mongoQuery = queryConditions.length > 0 ? { $and: queryConditions } : {};
        const sortOptions = { [sortBy]: sortOrder, _id: -1 };

        let queryBuilder = aitools
            .find(mongoQuery)
            .populate("category")
            .sort(sortOptions);

        if (limit > 0) {
            queryBuilder = queryBuilder.skip(skip).limit(limit);
        }

        const [rawTools, total, countAgg] = await Promise.all([
            queryBuilder.lean(),
            aitools.countDocuments(mongoQuery),
            aitools.aggregate([
                {
                    $group: {
                        _id: null,
                        all: { $sum: 1 },
                        pending: { $sum: { $cond: [{ $in: ["$status", ["pending", false]] }, 1, 0] } },
                        scheduled: { $sum: { $cond: [{ $eq: ["$status", "scheduled"] }, 1, 0] } },
                        approved: { $sum: { $cond: [{ $in: ["$status", ["approved", true]] }, 1, 0] } },
                        rejected: { $sum: { $cond: [{ $eq: ["$status", "rejected"] }, 1, 0] } },
                    },
                },
            ]),
        ]);

        const items = rawTools.map(serializeTool);
        const c = countAgg[0] || { all: 0, pending: 0, approved: 0, rejected: 0 };

        return jsonResponse({
            items,
            tools: items, // backward compatibility for v1 consumers
            pagination: {
                total,
                page,
                limit,
                totalPages: limit > 0 ? Math.max(1, Math.ceil(total / limit)) : 1,
            },
            counts: {
                all: c.all || 0,
                pending: c.pending || 0,
                scheduled: c.scheduled || 0,
                approved: c.approved || 0,
                rejected: c.rejected || 0,
            },
        });
    } catch (error) {
        return errorResponse("Failed to list AI tools", 500, error?.message);
    }
}

export async function POST(request) {
    try {
        const auth = validateAdminAuth(request);
        if (!auth.authorized) return auth.response;

        const body = await request.json().catch(() => null);
        if (!body || typeof body !== "object") {
            return errorResponse("Invalid JSON request body", 400);
        }

        const name = String(body.name || "").trim();
        const description = String(body.description || "").trim();
        const categoryId = String(body.category || body.categoryId || "").trim();

        if (!name || !description || !categoryId) {
            return errorResponse("Fields 'name', 'description', and 'category' are required", 400);
        }

        if (!isValidObjectId(categoryId)) {
            return errorResponse("Invalid category ID", 400);
        }

        await dbConnect();

        const cat = await categories.findById(categoryId).lean();
        if (!cat) {
            return errorResponse("Referenced category not found", 404);
        }

        let slug = slugify(body.slug || name);
        if (!slug) slug = `tool-${Date.now()}`;
        const existingSlug = await aitools.findOne({ slug }, "_id").lean();
        if (existingSlug) {
            slug = `${slug}-${Date.now().toString(36)}`;
        }

        const status = body.status !== undefined ? normalizeStatus(body.status) : "approved";
        const newTool = await aitools.create({
            name,
            slug,
            description,
            longDescription: String(body.longDescription || "").trim(),
            link: String(body.link || "").trim(),
            image: String(body.image || "").trim(),
            tags: toStringArray(body.tags),
            pricing: String(body.pricing || "Free").trim(),
            features: toStringArray(body.features),
            pros: toStringArray(body.pros),
            cons: toStringArray(body.cons),
            posted_by: String(body.posted_by || "Admin").trim(),
            posted_by_email: String(body.posted_by_email || "").trim().toLowerCase(),
            status,
            category: cat._id,
            isFeatured: Boolean(body.isFeatured),
            isVerified: Boolean(body.isVerified),
            rating: Number.isFinite(Number(body.rating)) ? Number(body.rating) : 0,
            reviewedAt: status === "approved" || status === "rejected" ? new Date() : null,
        });

        const populated = await aitools.findById(newTool._id).populate("category").lean();
        const serialized = serializeTool(populated);

        return jsonResponse(
            {
                ok: true,
                message: "AI Tool created successfully.",
                item: serialized,
                tool: serialized,
            },
            201
        );
    } catch (error) {
        if (error?.code === 11000) {
            return errorResponse("A tool with that slug already exists", 409);
        }
        return errorResponse("Failed to create AI tool", 500, error?.message);
    }
}
