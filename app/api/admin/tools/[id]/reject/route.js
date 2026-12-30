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
        const reason = typeof body?.reason === "string" ? body.reason.trim() : "";

        await dbConnect();
        void categories;

        const updatedTool = await aitools
            .findByIdAndUpdate(
                id,
                {
                    $set: {
                        status: "rejected",
                        rejectionReason: reason,
                        reviewedAt: new Date(),
                    },
                },
                { new: true }
            )
            .populate("category")
            .lean();

        if (!updatedTool) {
            return errorResponse("AI Tool not found", 404);
        }

        const serialized = serializeTool(updatedTool);
        return jsonResponse({
            ok: true,
            message: reason
                ? `AI Tool has been rejected (${reason}).`
                : "AI Tool has been rejected.",
            item: serialized,
            tool: serialized,
        });
    } catch (error) {
        return errorResponse("Failed to reject AI tool", 500, error?.message);
    }
}

export async function PATCH(request, context) {
    return POST(request, context);
}
