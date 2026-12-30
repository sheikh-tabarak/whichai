import dbConnect from "@/app/api/server";
import { getHeadlineMetrics } from "@/lib/adminQueries";
import {
    PLATFORM_ID,
    PLATFORM_NAME,
    validateAdminAuth,
    jsonResponse,
    errorResponse,
    handleCorsOptions,
    getLiveUrl,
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

        const dbConnected = await dbConnect();
        const metrics = await getHeadlineMetrics();
        const liveUrl = getLiveUrl(request);

        return jsonResponse({
            appName: PLATFORM_NAME,
            platformId: PLATFORM_ID,
            status: dbConnected ? "healthy" : "degraded",
            liveUrl,
            dbConnected: Boolean(dbConnected),
            metrics,
            timestamp: new Date().toISOString(),
        });
    } catch (error) {
        return errorResponse("Failed to fetch health status", 500, error?.message);
    }
}
