import dbConnect from "@/app/api/server";
import aitools from "@/models/aitool";
import categories from "@/models/categories";
import {
    validateAdminAuth,
    jsonResponse,
    errorResponse,
    handleCorsOptions,
    isValidObjectId,
    escapeRegex,
} from "@/lib/adminAuth";
import {
    checkToolUrlStability,
    evaluateToolQuality,
    extractHost,
} from "@/lib/toolQualityChecks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS() {
    return handleCorsOptions();
}

/**
 * Live stability & quality audit for a single AI tool.
 */
export async function POST(request, { params }) {
    try {
        const auth = validateAdminAuth(request);
        if (!auth.authorized) return auth.response;

        const { id } = await params;
        if (!isValidObjectId(id)) {
            return errorResponse("Invalid AI Tool ID", 400);
        }

        await dbConnect();
        void categories;

        const tool = await aitools.findById(id).populate("category").lean();
        if (!tool) {
            return errorResponse("AI Tool not found", 404);
        }

        const host = extractHost(tool.link);
        const [urlCheck, submitterPendingCount, duplicateDoc] = await Promise.all([
            checkToolUrlStability(tool.link),
            tool.posted_by_email
                ? aitools.countDocuments({
                      posted_by_email: { $regex: `^${escapeRegex(tool.posted_by_email.trim())}$`, $options: "i" },
                      $or: [{ status: "pending" }, { status: false }],
                  })
                : Promise.resolve(0),
            host
                ? aitools.findOne(
                      {
                          _id: { $ne: tool._id },
                          $or: [{ status: "approved" }, { status: true }],
                          link: { $regex: escapeRegex(host), $options: "i" },
                      },
                      "_id name link"
                  ).lean()
                : Promise.resolve(null),
        ]);

        const quality = evaluateToolQuality(tool, {
            submitterPendingCount,
            isDuplicateHost: Boolean(duplicateDoc),
        });

        await aitools.updateOne(
            { _id: tool._id },
            {
                $set: {
                    qualityScore: quality.qualityScore,
                    qualityTier: quality.qualityTier,
                    qualityFlags: quality.qualityFlags,
                },
            }
        );

        return jsonResponse({
            ok: true,
            id: String(tool._id),
            name: tool.name,
            quality,
            urlCheck,
            submitterPendingCount,
            duplicateOf: duplicateDoc
                ? { id: String(duplicateDoc._id), name: duplicateDoc.name, link: duplicateDoc.link }
                : null,
            safeToPublish:
                urlCheck.ok &&
                urlCheck.isHttps &&
                quality.qualityTier === "verified_human" &&
                !duplicateDoc,
        });
    } catch (error) {
        return errorResponse("Failed to run tool quality check", 500, error?.message);
    }
}

export async function GET(request, context) {
    return POST(request, context);
}
