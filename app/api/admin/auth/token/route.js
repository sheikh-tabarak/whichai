import crypto from "crypto";
import {
    generateAdminToken,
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

export async function OPTIONS() {
    return handleCorsOptions();
}

export async function POST(request) {
    try {
        const body = await request.json().catch(() => ({}));
        const authHeader = request.headers.get("authorization") || "";
        const apiKey = (
            body.apiKey ||
            request.headers.get("x-admin-api-key") ||
            (authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "")
        ).trim();

        const expectedKey = (process.env.ADMIN_API_KEY || "").trim();

        if (!expectedKey) {
            return errorResponse("ADMIN_API_KEY is not configured on the server", 500);
        }

        if (!apiKey || !timingSafeEquals(apiKey, expectedKey)) {
            return errorResponse("Unauthorized: Invalid or missing API key", 401);
        }

        const expiresIn = typeof body.expiresIn === "string" && body.expiresIn.trim() ? body.expiresIn.trim() : "3650d";
        const tokenData = generateAdminToken(
            { client: typeof body.client === "string" ? body.client : "admin.devinsol.com" },
            expiresIn
        );

        return jsonResponse({
            ok: true,
            message: `JWT Admin Token generated successfully (expiresIn: ${tokenData.expiresIn}).`,
            token: tokenData.token,
            expiresIn: tokenData.expiresIn,
            expiresAt: tokenData.expiresAt,
            tokenType: "Bearer",
        });
    } catch (error) {
        return errorResponse("Failed to generate admin token", 500, error?.message);
    }
}
