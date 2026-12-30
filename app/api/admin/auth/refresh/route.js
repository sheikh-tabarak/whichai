import {
    refreshAdminToken,
    jsonResponse,
    errorResponse,
    handleCorsOptions,
} from "@/lib/adminAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS() {
    return handleCorsOptions();
}

export async function POST(request) {
    try {
        const body = await request.json().catch(() => ({}));
        const authHeader = request.headers.get("authorization") || "";
        const token = (
            body.token ||
            (authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "") ||
            request.headers.get("x-admin-api-key") ||
            ""
        ).trim();

        if (!token) {
            return errorResponse("Token is required for refresh.", 400);
        }

        const refreshedData = refreshAdminToken(token);

        if (!refreshedData) {
            return errorResponse("Unauthorized: Invalid or missing Bearer token", 401);
        }

        return jsonResponse({
            ok: true,
            message: "JWT Admin Token refreshed successfully (valid for another 30 days).",
            token: refreshedData.token,
            expiresIn: refreshedData.expiresIn,
            expiresAt: refreshedData.expiresAt,
            tokenType: "Bearer",
        });
    } catch (error) {
        return errorResponse("Failed to refresh admin token", 500, error?.message);
    }
}
