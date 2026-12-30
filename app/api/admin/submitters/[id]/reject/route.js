import dbConnect from "@/app/api/server";
import aitools from "@/models/aitool";
import {
    validateAdminAuth,
    jsonResponse,
    errorResponse,
    handleCorsOptions,
    decodeSubmitterId,
    escapeRegex,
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
        const email = decodeSubmitterId(id);
        if (!email) {
            return errorResponse("Invalid submitter identifier", 400);
        }

        const body = await request.json().catch(() => ({}));
        const reason = typeof body?.reason === "string" ? body.reason.trim() : "";

        await dbConnect();

        const emailQuery = { posted_by_email: { $regex: `^${escapeRegex(email)}$`, $options: "i" } };
        const exists = await aitools.exists(emailQuery);
        if (!exists) {
            return errorResponse("Submitter not found", 404);
        }

        const result = await aitools.updateMany(
            {
                ...emailQuery,
                $or: [{ status: "pending" }, { status: false }],
            },
            {
                $set: {
                    status: "rejected",
                    rejectionReason: reason,
                    reviewedAt: new Date(),
                },
            }
        );

        return jsonResponse({
            ok: true,
            message: `Rejected ${result.modifiedCount} pending tool(s) from ${email}.`,
            email,
            modifiedCount: result.modifiedCount,
            reason,
        });
    } catch (error) {
        return errorResponse("Failed to reject submitter queue", 500, error?.message);
    }
}

export async function PATCH(request, context) {
    return POST(request, context);
}
