import crypto from "crypto";
import dbConnect from "@/app/api/server";
import aitools from "@/models/aitool";
import {
    validateAdminAuth,
    jsonResponse,
    errorResponse,
    handleCorsOptions,
} from "@/lib/adminAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function timingSafeEquals(a, b) {
    if (typeof a !== "string" || typeof b !== "string") return false;
    const bufA = Buffer.from(a);
    const bufB = Buffer.from(b);
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
}

function isAuthorizedCron(request) {
    const cronSecret = (process.env.CRON_SECRET || "").trim();
    const authHeader = request.headers.get("authorization") || "";
    const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

    if (cronSecret && bearer && timingSafeEquals(bearer, cronSecret)) {
        return true;
    }

    // Also allow authenticated Devinsol Admin JWT calls to trigger manually
    const adminAuth = validateAdminAuth(request);
    return adminAuth.authorized;
}

export async function OPTIONS() {
    return handleCorsOptions();
}

async function runDailyPublish(request) {
    try {
        if (!isAuthorizedCron(request)) {
            return errorResponse("Unauthorized: Invalid or missing cron/admin Bearer token", 401);
        }

        const { searchParams } = new URL(request.url);
        const envLimit = parseInt(process.env.DAILY_PUBLISH_LIMIT || "30", 10);
        const reqLimit = parseInt(searchParams.get("limit") || "", 10);
        const rawLimit = Number.isFinite(reqLimit) && reqLimit > 0 ? reqLimit : envLimit;
        const limit = Math.max(1, Math.min(50, Number.isFinite(rawLimit) ? rawLimit : 30));

        await dbConnect();

        const now = new Date();
        const dueTools = await aitools
            .find(
                {
                    status: "scheduled",
                    scheduledFor: { $lte: now },
                },
                "_id name slug scheduledFor"
            )
            .sort({ scheduledFor: 1, dataCreated: 1 })
            .limit(limit)
            .lean();

        if (dueTools.length === 0) {
            const remainingScheduled = await aitools.countDocuments({ status: "scheduled" });
            return jsonResponse({
                ok: true,
                message: "No scheduled tools due for publishing right now.",
                publishedCount: 0,
                dailyLimit: limit,
                remainingScheduled,
                publishedTools: [],
                timestamp: now.toISOString(),
            });
        }

        const ids = dueTools.map((t) => t._id);
        await aitools.updateMany(
            { _id: { $in: ids } },
            {
                $set: {
                    status: "approved",
                    publishedAt: now,
                    reviewedAt: now,
                    rejectionReason: "",
                },
            }
        );

        const remainingScheduled = await aitools.countDocuments({ status: "scheduled" });

        return jsonResponse({
            ok: true,
            message: `Published ${dueTools.length} scheduled tool(s) live.`,
            publishedCount: dueTools.length,
            dailyLimit: limit,
            remainingScheduled,
            publishedTools: dueTools.map((t) => ({
                id: String(t._id),
                name: t.name,
                slug: t.slug,
                scheduledFor: t.scheduledFor ? new Date(t.scheduledFor).toISOString() : null,
            })),
            timestamp: now.toISOString(),
        });
    } catch (error) {
        return errorResponse("Failed to publish scheduled tools", 500, error?.message);
    }
}

export async function GET(request) {
    return runDailyPublish(request);
}

export async function POST(request) {
    return runDailyPublish(request);
}
