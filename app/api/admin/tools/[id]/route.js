import dbConnect from "@/app/api/server";
import aitools from "@/models/aitool";
import categories from "@/models/categories";
import {
    validateAdminAuth,
    jsonResponse,
    errorResponse,
    handleCorsOptions,
    isValidObjectId,
    normalizeStatus,
    serializeTool,
    slugify,
} from "@/lib/adminAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_UPDATE_FIELDS = new Set([
    "name",
    "slug",
    "description",
    "longDescription",
    "link",
    "image",
    "tags",
    "pricing",
    "features",
    "pros",
    "cons",
    "posted_by",
    "posted_by_email",
    "status",
    "category",
    "isFeatured",
    "isVerified",
    "rating",
    "rejectionReason",
    "scheduledFor",
    "publishedAt",
]);

function toStringArray(val) {
    if (Array.isArray(val)) return val.map((v) => String(v).trim()).filter(Boolean);
    if (typeof val === "string") return val.split(",").map((v) => v.trim()).filter(Boolean);
    return [];
}

export async function OPTIONS() {
    return handleCorsOptions();
}

export async function GET(request, { params }) {
    try {
        const auth = validateAdminAuth(request);
        if (!auth.authorized) return auth.response;

        const { id } = await params;
        if (!isValidObjectId(id)) {
            return errorResponse("Invalid AI Tool ID", 400);
        }

        await dbConnect();
        void categories;

        const tool = await aitools.findById(id).populate("category").lean();
        if (!tool) {
            return errorResponse("AI Tool not found", 404);
        }

        const serialized = serializeTool(tool);
        let categoryToolCount = 0;
        let submitterToolCount = 0;

        const lookups = [];
        if (tool.category?._id || tool.category) {
            lookups.push(
                aitools.countDocuments({ category: tool.category._id || tool.category }).then((c) => {
                    categoryToolCount = c;
                })
            );
        }
        if (tool.posted_by_email) {
            lookups.push(
                aitools
                    .countDocuments({
                        posted_by_email: { $regex: `^${tool.posted_by_email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
                    })
                    .then((c) => {
                        submitterToolCount = c;
                    })
            );
        }
        await Promise.all(lookups);

        return jsonResponse({
            ...serialized,
            related: {
                categoryToolCount,
                submitterToolCount,
            },
        });
    } catch (error) {
        return errorResponse("Failed to load AI tool", 500, error?.message);
    }
}

export async function PATCH(request, { params }) {
    try {
        const auth = validateAdminAuth(request);
        if (!auth.authorized) return auth.response;

        const { id } = await params;
        if (!isValidObjectId(id)) {
            return errorResponse("Invalid AI Tool ID", 400);
        }

        const body = await request.json().catch(() => null);
        if (!body || typeof body !== "object") {
            return errorResponse("Invalid JSON request body", 400);
        }

        await dbConnect();
        void categories;

        const updates = {};

        // Legacy action shorthand support
        if (body.action === "approve") {
            updates.status = "approved";
            updates.rejectionReason = "";
            updates.reviewedAt = new Date();
        } else if (body.action === "reject") {
            updates.status = "rejected";
            updates.reviewedAt = new Date();
            if (typeof body.reason === "string") {
                updates.rejectionReason = body.reason.trim();
            }
        }

        for (const [key, val] of Object.entries(body)) {
            if (!ALLOWED_UPDATE_FIELDS.has(key)) continue;

            if (key === "status") {
                updates.status = normalizeStatus(val);
                updates.reviewedAt = new Date();
                if (updates.status === "approved") {
                    updates.rejectionReason = "";
                    updates.publishedAt = new Date();
                    updates.scheduledFor = null;
                }
            } else if (key === "scheduledFor" || key === "publishedAt") {
                updates[key] = val ? new Date(val) : null;
            } else if (key === "category") {
                if (!isValidObjectId(String(val))) {
                    return errorResponse("Invalid category ID", 400);
                }
                const catExists = await categories.exists({ _id: val });
                if (!catExists) {
                    return errorResponse("Referenced category not found", 404);
                }
                updates.category = val;
            } else if (key === "slug") {
                const normalized = slugify(val);
                if (!normalized) return errorResponse("Invalid slug value", 400);
                updates.slug = normalized;
            } else if (["tags", "features", "pros", "cons"].includes(key)) {
                updates[key] = toStringArray(val);
            } else if (key === "isFeatured" || key === "isVerified") {
                updates[key] = Boolean(val);
            } else if (key === "rating") {
                const n = Number(val);
                if (!Number.isFinite(n) || n < 0 || n > 5) {
                    return errorResponse("Rating must be a number between 0 and 5", 400);
                }
                updates.rating = n;
            } else if (key === "posted_by_email") {
                updates.posted_by_email = String(val || "").trim().toLowerCase();
            } else {
                updates[key] = typeof val === "string" ? val.trim() : val;
            }
        }

        if (Object.keys(updates).length === 0) {
            return errorResponse("No valid editable fields provided", 400);
        }

        const updatedTool = await aitools
            .findByIdAndUpdate(id, { $set: updates }, { new: true, runValidators: true })
            .populate("category")
            .lean();

        if (!updatedTool) {
            return errorResponse("AI Tool not found", 404);
        }

        const serialized = serializeTool(updatedTool);
        return jsonResponse({
            ok: true,
            message: "AI Tool updated successfully.",
            item: serialized,
            tool: serialized,
        });
    } catch (error) {
        if (error?.code === 11000) {
            return errorResponse("A tool with that slug already exists", 409);
        }
        return errorResponse("Failed to update AI tool", 500, error?.message);
    }
}

export async function DELETE(request, { params }) {
    try {
        const auth = validateAdminAuth(request);
        if (!auth.authorized) return auth.response;

        const { id } = await params;
        if (!isValidObjectId(id)) {
            return errorResponse("Invalid AI Tool ID", 400);
        }

        await dbConnect();

        const deletedTool = await aitools.findByIdAndDelete(id).lean();
        if (!deletedTool) {
            return errorResponse("AI Tool not found", 404);
        }

        return jsonResponse({
            ok: true,
            message: "AI Tool deleted successfully.",
            deletedId: id,
        });
    } catch (error) {
        return errorResponse("Failed to delete AI tool", 500, error?.message);
    }
}
