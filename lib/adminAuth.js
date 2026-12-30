import crypto from "crypto";
import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { evaluateToolQuality } from "@/lib/toolQualityChecks";

export const PLATFORM_ID = "whichai";
export const PLATFORM_NAME = process.env.APP_NAME || "WhichAI Directory";
export const DEFAULT_PRODUCTION_URL = "https://whichai.sheikhtabarak.me";

export const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, x-admin-api-key",
};

function getJwtSecret() {
    return (
        process.env.ADMIN_API_SECRET_KEY ||
        process.env.JWT_SECRET ||
        process.env.ADMIN_API_KEY ||
        ""
    ).trim();
}

function getExpectedApiKey() {
    return (process.env.ADMIN_API_KEY || "").trim();
}

function timingSafeEquals(a, b) {
    if (typeof a !== "string" || typeof b !== "string") return false;
    const bufA = Buffer.from(a);
    const bufB = Buffer.from(b);
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Normalize production URL to https:// (HTTP->HTTPS redirects strip Authorization headers).
 */
export function getLiveUrl(request) {
    const configured = (
        process.env.NEXT_PUBLIC_APP_URL ||
        process.env.SERVER_LINK ||
        DEFAULT_PRODUCTION_URL
    )
        .trim()
        .replace(/\/+$/, "");

    if (configured.startsWith("http://localhost") || configured.startsWith("http://127.0.0.1")) {
        // In production, never emit localhost if we know the live host
        if (process.env.NODE_ENV === "production") {
            const reqHost = request?.headers?.get("x-forwarded-host") || request?.headers?.get("host");
            if (reqHost && !reqHost.includes("localhost") && !reqHost.includes("127.0.0.1")) {
                return `https://${reqHost}`;
            }
            return DEFAULT_PRODUCTION_URL;
        }
        return configured;
    }

    if (configured.startsWith("http://")) {
        return `https://${configured.slice(7)}`;
    }
    return configured;
}

export function handleCorsOptions() {
    return new NextResponse(null, {
        status: 204,
        headers: corsHeaders,
    });
}

export function jsonResponse(data, status = 200) {
    return NextResponse.json(data, {
        status,
        headers: corsHeaders,
    });
}

export function errorResponse(error, status = 500, message) {
    const payload = { error: typeof error === "string" ? error : "Internal server error" };
    if (message && message !== payload.error) {
        payload.message = message;
    }
    return jsonResponse(payload, status);
}

/**
 * Generate a signed HS256 JWT token (defaults to 10-year expiry).
 */
export function generateAdminToken(extraPayload = {}, expiresIn = "3650d") {
    const secret = getJwtSecret();
    if (!secret) {
        throw new Error("ADMIN_API_SECRET_KEY / JWT_SECRET is not configured.");
    }

    const payload = {
        sub: "devinsol-admin",
        role: "admin",
        platform: PLATFORM_ID,
        iss: `${PLATFORM_ID}-admin-api`,
        ...extraPayload,
    };

    const token = jwt.sign(payload, secret, { algorithm: "HS256", expiresIn });
    const decoded = jwt.decode(token);
    const expiresAt = decoded?.exp ? new Date(decoded.exp * 1000).toISOString() : null;

    return { token, expiresIn, expiresAt };
}

/**
 * Verify HS256 JWT token against configured secret(s).
 */
export function verifyAdminToken(token) {
    if (!token || typeof token !== "string") return null;

    const candidates = [
        process.env.ADMIN_API_SECRET_KEY,
        process.env.JWT_SECRET,
    ]
        .map((s) => (s || "").trim())
        .filter(Boolean);

    const uniqueSecrets = [...new Set(candidates)];
    if (uniqueSecrets.length === 0) return null;

    for (const secret of uniqueSecrets) {
        try {
            const decoded = jwt.verify(token, secret, { algorithms: ["HS256"] });
            if (decoded && decoded.role === "admin") {
                return decoded;
            }
        } catch {
            // Try next candidate secret if configured
        }
    }
    return null;
}

/**
 * Refresh an existing JWT token (allows recently expired HS256 admin tokens).
 */
export function refreshAdminToken(token) {
    if (!token || typeof token !== "string") return null;

    const candidates = [
        process.env.ADMIN_API_SECRET_KEY,
        process.env.JWT_SECRET,
    ]
        .map((s) => (s || "").trim())
        .filter(Boolean);

    for (const secret of [...new Set(candidates)]) {
        try {
            const decoded = jwt.verify(token, secret, {
                algorithms: ["HS256"],
                ignoreExpiration: true,
            });
            if (decoded && decoded.role === "admin") {
                return generateAdminToken({ refreshedAt: new Date().toISOString() }, "30d");
            }
        } catch {
            // Try next candidate
        }
    }
    return null;
}

/**
 * Validate incoming admin request via Authorization: Bearer <HS256 JWT>
 * (also accepts legacy x-admin-api-key if ADMIN_API_KEY is configured).
 */
export function validateAdminAuth(request) {
    const authHeader = request.headers.get("authorization") || "";
    const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
    const apiKeyHeader = (request.headers.get("x-admin-api-key") || "").trim();
    const expectedKey = getExpectedApiKey();

    if (bearerToken) {
        const decoded = verifyAdminToken(bearerToken);
        if (decoded) {
            return { authorized: true, authMethod: "jwt", decoded };
        }
        // Backward compatibility: static key sent as Bearer token
        if (expectedKey && timingSafeEquals(bearerToken, expectedKey)) {
            return { authorized: true, authMethod: "apiKey" };
        }
    }

    if (apiKeyHeader && expectedKey && timingSafeEquals(apiKeyHeader, expectedKey)) {
        return { authorized: true, authMethod: "apiKey" };
    }

    return {
        authorized: false,
        response: jsonResponse(
            { error: "Unauthorized: Invalid or missing Bearer token" },
            401
        ),
    };
}

export function isValidObjectId(id) {
    return typeof id === "string" && mongoose.Types.ObjectId.isValid(id) && /^[0-9a-fA-F]{24}$/.test(id);
}

/**
 * Normalize legacy mixed status values (true/false/"approved"/"pending"/"rejected").
 */
export function normalizeStatus(raw) {
    if (raw === true) return "approved";
    if (raw === false || raw === null || raw === undefined || raw === "") return "pending";
    const str = String(raw).trim().toLowerCase();
    if (str === "approved" || str === "true") return "approved";
    if (str === "scheduled") return "scheduled";
    if (str === "rejected") return "rejected";
    return "pending";
}

export function slugify(text) {
    return String(text || "")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

export function toIsoString(val) {
    if (!val) return null;
    const d = val instanceof Date ? val : new Date(val);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function serializeCategory(cat, counts = null) {
    if (!cat) return null;
    const id = cat._id ? String(cat._id) : String(cat.id || "");
    const obj = {
        id,
        _id: id,
        name: cat.name || "",
        slug: cat.slug || slugify(cat.name),
        icon: cat.icon || "",
        description: cat.description || "",
    };
    if (counts) {
        obj.toolCount = counts.toolCount ?? 0;
        obj.approvedCount = counts.approvedCount ?? 0;
        obj.pendingCount = counts.pendingCount ?? 0;
        obj.rejectedCount = counts.rejectedCount ?? 0;
        obj.status = obj.toolCount > 0 ? "populated" : "empty";
    }
    return obj;
}

export function serializeTool(tool, qualityOptions = {}) {
    if (!tool) return null;
    const id = tool._id ? String(tool._id) : String(tool.id || "");
    const categoryDoc =
        tool.category && typeof tool.category === "object" && tool.category._id
            ? serializeCategory(tool.category)
            : null;

    const tags = Array.isArray(tool.tags) ? tool.tags.filter(Boolean).map(String) : [];
    const features = Array.isArray(tool.features) ? tool.features.filter(Boolean).map(String) : [];
    const pros = Array.isArray(tool.pros) ? tool.pros.filter(Boolean).map(String) : [];
    const cons = Array.isArray(tool.cons) ? tool.cons.filter(Boolean).map(String) : [];
    const quality = evaluateToolQuality(tool, qualityOptions);

    return {
        id,
        _id: id,
        name: tool.name || "",
        slug: tool.slug || slugify(tool.name),
        description: tool.description || "",
        longDescription: tool.longDescription || "",
        link: tool.link || "",
        image: tool.image || "",
        tags,
        tagsSummary: tags.join(", "),
        pricing: tool.pricing || "Free",
        features,
        featuresSummary: features.join("\n"),
        pros,
        prosSummary: pros.join("\n"),
        cons,
        consSummary: cons.join("\n"),
        posted_by: tool.posted_by || "",
        posted_by_email: tool.posted_by_email || "",
        status: normalizeStatus(tool.status),
        rejectionReason: tool.rejectionReason || "",
        reviewedAt: toIsoString(tool.reviewedAt),
        scheduledFor: toIsoString(tool.scheduledFor),
        publishedAt: toIsoString(tool.publishedAt),
        qualityScore: typeof tool.qualityScore === "number" ? tool.qualityScore : quality.qualityScore,
        qualityTier: tool.qualityTier || quality.qualityTier,
        qualityFlags:
            Array.isArray(tool.qualityFlags) && tool.qualityFlags.length > 0
                ? tool.qualityFlags
                : quality.qualityFlags,
        qualitySummary: (
            Array.isArray(tool.qualityFlags) && tool.qualityFlags.length > 0
                ? tool.qualityFlags
                : quality.qualityFlags
        ).join(" • "),
        isLikelyBot: quality.isLikelyBot,
        emailDomainMatch: quality.emailDomainMatch,
        emailTrust: quality.emailTrust,
        paymentStatus: tool.paymentStatus || "free",
        paymentAmountUsd: Number(tool.paymentAmountUsd) || 0,
        paymentNetwork: tool.paymentNetwork || "",
        paymentToken: tool.paymentToken || "",
        paymentTxHash: tool.paymentTxHash || "",
        paymentFrom: tool.paymentFrom || "",
        paidAt: toIsoString(tool.paidAt),
        category: categoryDoc || (tool.category ? { id: String(tool.category), _id: String(tool.category), name: "Uncategorized" } : null),
        categoryId: categoryDoc ? categoryDoc.id : tool.category ? String(tool.category) : null,
        isFeatured: Boolean(tool.isFeatured),
        isVerified: Boolean(tool.isVerified),
        rating: typeof tool.rating === "number" ? tool.rating : Number(tool.rating) || 0,
        dataCreated: toIsoString(tool.dataCreated),
    };
}

export function encodeSubmitterId(email) {
    return Buffer.from(String(email || "").trim().toLowerCase(), "utf-8").toString("base64url");
}

export function decodeSubmitterId(rawId) {
    if (!rawId || typeof rawId !== "string") return "";
    const decoded = rawId.trim();
    if (decoded.includes("@")) return decoded.toLowerCase();
    try {
        const text = Buffer.from(decoded, "base64url").toString("utf-8").trim().toLowerCase();
        return text.includes("@") ? text : "";
    } catch {
        return "";
    }
}

export function buildStatusQuery(statusFilter) {
    const val = String(statusFilter || "all").trim().toLowerCase();
    if (val === "pending") return { $or: [{ status: "pending" }, { status: false }] };
    if (val === "approved") return { $or: [{ status: "approved" }, { status: true }] };
    if (val === "scheduled") return { status: "scheduled" };
    if (val === "rejected") return { status: "rejected" };
    return null;
}

export function escapeRegex(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function parsePagination(searchParams, defaultLimit = 20, maxLimit = 100) {
    const pageRaw = parseInt(searchParams.get("page") || "1", 10);
    const limitRaw = searchParams.get("limit");
    const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;

    if (limitRaw === "0") {
        return { page: 1, limit: 0, skip: 0 };
    }

    const parsedLimit = limitRaw !== null ? parseInt(limitRaw, 10) : defaultLimit;
    const limit =
        Number.isFinite(parsedLimit) && parsedLimit > 0
            ? Math.min(parsedLimit, maxLimit)
            : defaultLimit;

    return { page, limit, skip: (page - 1) * limit };
}
