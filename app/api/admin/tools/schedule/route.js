import dbConnect from "@/app/api/server";
import aitools from "@/models/aitool";
import {
    validateAdminAuth,
    jsonResponse,
    errorResponse,
    handleCorsOptions,
    isValidObjectId,
} from "@/lib/adminAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS() {
    return handleCorsOptions();
}

/**
 * Bulk-schedule AI tools for drip publishing (default 30/day, max 50/day).
 * Body: { toolIds: string[], perDay?: number, startDate?: string (ISO date) }
 */
export async function POST(request) {
    try {
        const auth = validateAdminAuth(request);
        if (!auth.authorized) return auth.response;

        const body = await request.json().catch(() => null);
        if (!body || !Array.isArray(body.toolIds) || body.toolIds.length === 0) {
            return errorResponse("Field 'toolIds' must be a non-empty array of tool IDs", 400);
        }

        const invalidIds = body.toolIds.filter((id) => !isValidObjectId(String(id)));
        if (invalidIds.length > 0) {
            return errorResponse(`Invalid tool ID(s): ${invalidIds.slice(0, 5).join(", ")}`, 400);
        }

        const perDayRaw = parseInt(String(body.perDay ?? 30), 10);
        const perDay = Math.max(1, Math.min(50, Number.isFinite(perDayRaw) ? perDayRaw : 30));

        const baseDate = body.startDate ? new Date(body.startDate) : new Date(Date.now() + 24 * 60 * 60 * 1000);
        if (Number.isNaN(baseDate.getTime())) {
            return errorResponse("Invalid 'startDate' value", 400);
        }
        const startUtc = Date.UTC(baseDate.getUTCFullYear(), baseDate.getUTCMonth(), baseDate.getUTCDate(), 9, 0, 0);

        await dbConnect();

        const ops = body.toolIds.map((id, idx) => {
            const dayOffset = Math.floor(idx / perDay);
            const scheduledFor = new Date(startUtc + dayOffset * 24 * 60 * 60 * 1000);
            return {
                updateOne: {
                    filter: { _id: id },
                    update: {
                        $set: {
                            status: "scheduled",
                            scheduledFor,
                            reviewedAt: new Date(),
                        },
                    },
                },
            };
        });

        const result = await aitools.bulkWrite(ops);
        const totalDays = Math.ceil(body.toolIds.length / perDay);

        return jsonResponse({
            ok: true,
            message: `Scheduled ${result.modifiedCount} tool(s) across ${totalDays} day(s) (${perDay}/day).`,
            scheduledCount: result.modifiedCount,
            perDay,
            totalDays,
            startDate: new Date(startUtc).toISOString(),
        });
    } catch (error) {
        return errorResponse("Failed to schedule tools", 500, error?.message);
    }
}
