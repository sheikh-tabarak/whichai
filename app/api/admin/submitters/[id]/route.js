import dbConnect from "@/app/api/server";
import aitools from "@/models/aitool";
import categories from "@/models/categories";
import {
    validateAdminAuth,
    jsonResponse,
    errorResponse,
    handleCorsOptions,
    decodeSubmitterId,
    encodeSubmitterId,
    escapeRegex,
    normalizeStatus,
    serializeTool,
    toIsoString,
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
        const email = decodeSubmitterId(id);
        if (!email) {
            return errorResponse("Invalid submitter identifier", 400);
        }

        await dbConnect();
        void categories;

        const tools = await aitools
            .find({ posted_by_email: { $regex: `^${escapeRegex(email)}$`, $options: "i" } })
            .populate("category")
            .sort({ dataCreated: -1 })
            .lean();

        if (tools.length === 0) {
            return errorResponse("Submitter not found", 404);
        }

        const serializedTools = tools.map(serializeTool);
        const approvedCount = serializedTools.filter((t) => t.status === "approved").length;
        const pendingCount = serializedTools.filter((t) => t.status === "pending").length;
        const rejectedCount = serializedTools.filter((t) => t.status === "rejected").length;
        const featuredCount = serializedTools.filter((t) => t.isFeatured).length;
        const dates = tools.map((t) => t.dataCreated).filter(Boolean).map((d) => new Date(d).getTime());

        const encodedId = encodeSubmitterId(email);
        return jsonResponse({
            id: encodedId,
            _id: encodedId,
            email,
            name: tools.find((t) => t.posted_by)?.posted_by || email.split("@")[0],
            toolCount: serializedTools.length,
            approvedCount,
            pendingCount,
            rejectedCount,
            featuredCount,
            hasPending: pendingCount > 0,
            status: pendingCount > 0 ? "pending" : approvedCount > 0 ? "approved" : normalizeStatus("rejected"),
            firstSubmittedAt: dates.length > 0 ? toIsoString(new Date(Math.min(...dates))) : null,
            lastSubmittedAt: dates.length > 0 ? toIsoString(new Date(Math.max(...dates))) : null,
            toolsSummary: serializedTools.slice(0, 12).map((t) => t.name).join(", "),
            tools: serializedTools,
        });
    } catch (error) {
        return errorResponse("Failed to load submitter details", 500, error?.message);
    }
}
