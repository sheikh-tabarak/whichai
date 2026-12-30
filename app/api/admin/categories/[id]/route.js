import dbConnect from "@/app/api/server";
import aitools from "@/models/aitool";
import categories from "@/models/categories";
import { getCategoryStatsMap } from "@/lib/adminQueries";
import {
    validateAdminAuth,
    jsonResponse,
    errorResponse,
    handleCorsOptions,
    isValidObjectId,
    serializeCategory,
    serializeTool,
    slugify,
} from "@/lib/adminAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS() {
    return handleCorsOptions();
}

export async function GET(request, { params }) {
    try {
        const auth = validateAdminAuth(request);
        if (!auth.authorized) return auth.response;

        const { id } = await params;
        if (!isValidObjectId(id)) {
            return errorResponse("Invalid category ID", 400);
        }

        await dbConnect();

        const cat = await categories.findById(id).lean();
        if (!cat) {
            return errorResponse("Category not found", 404);
        }

        const [statsMap, sampleTools] = await Promise.all([
            getCategoryStatsMap(),
            aitools
                .find({ $or: [{ category: cat._id }, { additionalCategories: cat._id }] })
                .sort({ dataCreated: -1 })
                .limit(20)
                .lean(),
        ]);

        const counts = statsMap.get(String(cat._id)) || {
            toolCount: 0,
            approvedCount: 0,
            pendingCount: 0,
            rejectedCount: 0,
        };

        return jsonResponse({
            ...serializeCategory(cat, counts),
            sampleTools: sampleTools.map(serializeTool),
        });
    } catch (error) {
        return errorResponse("Failed to load category", 500, error?.message);
    }
}

export async function PATCH(request, { params }) {
    try {
        const auth = validateAdminAuth(request);
        if (!auth.authorized) return auth.response;

        const { id } = await params;
        if (!isValidObjectId(id)) {
            return errorResponse("Invalid category ID", 400);
        }

        const body = await request.json().catch(() => null);
        if (!body || typeof body !== "object") {
            return errorResponse("Invalid JSON request body", 400);
        }

        const updates = {};
        if (typeof body.name === "string" && body.name.trim()) {
            updates.name = body.name.trim();
        }
        if (typeof body.slug === "string" && body.slug.trim()) {
            const normalized = slugify(body.slug);
            if (!normalized) return errorResponse("Invalid slug value", 400);
            updates.slug = normalized;
        }
        if (typeof body.icon === "string") {
            updates.icon = body.icon.trim();
        }
        if (typeof body.description === "string") {
            updates.description = body.description.trim();
        }

        if (Object.keys(updates).length === 0) {
            return errorResponse("No valid editable fields provided", 400);
        }

        await dbConnect();

        const updated = await categories
            .findByIdAndUpdate(id, { $set: updates }, { new: true, runValidators: true })
            .lean();

        if (!updated) {
            return errorResponse("Category not found", 404);
        }

        const statsMap = await getCategoryStatsMap();
        const counts = statsMap.get(String(updated._id)) || {
            toolCount: 0,
            approvedCount: 0,
            pendingCount: 0,
            rejectedCount: 0,
        };

        return jsonResponse({
            ok: true,
            message: "Category updated successfully.",
            item: serializeCategory(updated, counts),
        });
    } catch (error) {
        if (error?.code === 11000) {
            return errorResponse("A category with that slug already exists", 409);
        }
        return errorResponse("Failed to update category", 500, error?.message);
    }
}

export async function DELETE(request, { params }) {
    try {
        const auth = validateAdminAuth(request);
        if (!auth.authorized) return auth.response;

        const { id } = await params;
        if (!isValidObjectId(id)) {
            return errorResponse("Invalid category ID", 400);
        }

        await dbConnect();

        const existing = await categories.findById(id).lean();
        if (!existing) {
            return errorResponse("Category not found", 404);
        }

        const linkedToolsCount = await aitools.countDocuments({ $or: [{ category: existing._id }, { additionalCategories: existing._id }] });
        if (linkedToolsCount > 0) {
            return errorResponse(
                `Cannot delete category with ${linkedToolsCount} linked AI tool(s). Reassign or delete those tools first.`,
                409
            );
        }

        await categories.findByIdAndDelete(id);

        return jsonResponse({
            ok: true,
            message: "Category deleted successfully.",
            deletedId: id,
        });
    } catch (error) {
        return errorResponse("Failed to delete category", 500, error?.message);
    }
}
