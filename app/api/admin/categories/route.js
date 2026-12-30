import dbConnect from "@/app/api/server";
import categories from "@/models/categories";
import { getSerializedCategoriesWithStats } from "@/lib/adminQueries";
import {
    validateAdminAuth,
    jsonResponse,
    errorResponse,
    handleCorsOptions,
    parsePagination,
    serializeCategory,
    slugify,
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

        const { searchParams } = new URL(request.url);
        const search = (searchParams.get("search") || "").trim().toLowerCase();
        const statusFilter = (searchParams.get("status") || "all").trim().toLowerCase();
        const sortBy = searchParams.get("sortBy") || "toolCount";
        const sortOrder = searchParams.get("sortOrder") === "asc" ? 1 : -1;
        const { page, limit, skip } = parsePagination(searchParams, 50, 100);

        const allCategories = await getSerializedCategoriesWithStats();

        const counts = {
            all: allCategories.length,
            populated: allCategories.filter((c) => c.toolCount > 0).length,
            empty: allCategories.filter((c) => c.toolCount === 0).length,
        };

        let filtered = allCategories;
        if (statusFilter === "populated") {
            filtered = filtered.filter((c) => c.toolCount > 0);
        } else if (statusFilter === "empty") {
            filtered = filtered.filter((c) => c.toolCount === 0);
        }

        if (search) {
            filtered = filtered.filter(
                (c) =>
                    c.name.toLowerCase().includes(search) ||
                    c.slug.toLowerCase().includes(search) ||
                    c.description.toLowerCase().includes(search)
            );
        }

        filtered.sort((a, b) => {
            if (["toolCount", "approvedCount", "pendingCount", "rejectedCount"].includes(sortBy)) {
                return (a[sortBy] - b[sortBy]) * sortOrder;
            }
            const valA = String(a[sortBy] || a.name).toLowerCase();
            const valB = String(b[sortBy] || b.name).toLowerCase();
            return valA.localeCompare(valB) * sortOrder;
        });

        const total = filtered.length;
        const items = limit > 0 ? filtered.slice(skip, skip + limit) : filtered;

        return jsonResponse({
            items,
            pagination: {
                total,
                page,
                limit,
                totalPages: limit > 0 ? Math.max(1, Math.ceil(total / limit)) : 1,
            },
            counts,
        });
    } catch (error) {
        return errorResponse("Failed to list categories", 500, error?.message);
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
        if (!name) {
            return errorResponse("Field 'name' is required", 400);
        }

        const slug = slugify(body.slug || name);
        if (!slug) {
            return errorResponse("Unable to generate valid slug from name", 400);
        }

        await dbConnect();

        const existing = await categories.findOne({ $or: [{ slug }, { name }] }, "_id").lean();
        if (existing) {
            return errorResponse("A category with that name or slug already exists", 409);
        }

        const created = await categories.create({
            name,
            slug,
            icon: String(body.icon || "").trim(),
            description: String(body.description || "").trim(),
        });

        const serialized = serializeCategory(created.toObject(), {
            toolCount: 0,
            approvedCount: 0,
            pendingCount: 0,
            rejectedCount: 0,
        });

        return jsonResponse(
            {
                ok: true,
                message: "Category created successfully.",
                item: serialized,
            },
            201
        );
    } catch (error) {
        if (error?.code === 11000) {
            return errorResponse("A category with that slug already exists", 409);
        }
        return errorResponse("Failed to create category", 500, error?.message);
    }
}
