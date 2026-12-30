import dbConnect from "@/app/api/server";
import aitools from "@/models/aitool";
import categories from "@/models/categories";
import {
    validateAdminAuth,
    jsonResponse,
    errorResponse,
    handleCorsOptions,
    isValidObjectId,
    serializeTool,
} from "@/lib/adminAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS() {
    return handleCorsOptions();
}

export async function POST(request, { params }) {
    try {
        const auth = validateAdminAuth(request);
        if (!auth.authorized) return auth.response;

        const { id } = await params;
        if (!isValidObjectId(id)) {
            return errorResponse("Invalid AI Tool ID", 400);
        }

        const body = await request.json().catch(() => ({}));

        await dbConnect();
        void categories;

        const existing = await aitools.findById(id, "isVerified").lean();
        if (!existing) {
            return errorResponse("AI Tool not found", 404);
        }

        const nextValue =
            typeof body?.isVerified === "boolean" ? body.isVerified : !Boolean(existing.isVerified);

        const updatedTool = await aitools
            .findByIdAndUpdate(
                id,
                { $set: { isVerified: nextValue, reviewedAt: new Date() } },
                { new: true }
            )
            .populate("category")
            .lean();

        const serialized = serializeTool(updatedTool);
        return jsonResponse({
            ok: true,
            message: nextValue
                ? "AI Tool marked as verified."
                : "AI Tool verification removed.",
            item: serialized,
            tool: serialized,
        });
    } catch (error) {
        return errorResponse("Failed to update verification status", 500, error?.message);
    }
}

export async function PATCH(request, context) {
    return POST(request, context);
}
