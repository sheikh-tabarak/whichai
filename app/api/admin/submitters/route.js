import dbConnect from "@/app/api/server";
import { getSubmitterAggregations } from "@/lib/adminQueries";
import {
    validateAdminAuth,
    jsonResponse,
    errorResponse,
    handleCorsOptions,
    parsePagination,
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

        await dbConnect();

        const { searchParams } = new URL(request.url);
        const search = (searchParams.get("search") || "").trim().toLowerCase();
        const statusFilter = (searchParams.get("status") || "all").trim().toLowerCase();
        const sortBy = searchParams.get("sortBy") || "pendingCount";
        const sortOrder = searchParams.get("sortOrder") === "asc" ? 1 : -1;
        const { page, limit, skip } = parsePagination(searchParams, 20, 100);

        const allSubmitters = await getSubmitterAggregations();

        const counts = {
            all: allSubmitters.length,
            pending: allSubmitters.filter((s) => s.status === "pending").length,
            approved: allSubmitters.filter((s) => s.status === "approved").length,
            rejected: allSubmitters.filter((s) => s.status === "rejected").length,
        };

        let filtered = allSubmitters;
        if (["pending", "approved", "rejected"].includes(statusFilter)) {
            filtered = filtered.filter((s) => s.status === statusFilter);
        }

        if (search) {
            filtered = filtered.filter(
                (s) =>
                    s.email.toLowerCase().includes(search) ||
                    s.name.toLowerCase().includes(search) ||
                    s.toolsSummary.toLowerCase().includes(search)
            );
        }

        filtered.sort((a, b) => {
            if (["toolCount", "approvedCount", "pendingCount", "rejectedCount", "featuredCount"].includes(sortBy)) {
                const diff = (a[sortBy] - b[sortBy]) * sortOrder;
                if (diff !== 0) return diff;
                return String(b.lastSubmittedAt || "").localeCompare(String(a.lastSubmittedAt || ""));
            }
            if (sortBy === "lastSubmittedAt" || sortBy === "firstSubmittedAt") {
                return String(a[sortBy] || "").localeCompare(String(b[sortBy] || "")) * sortOrder;
            }
            const valA = String(a[sortBy] || a.email).toLowerCase();
            const valB = String(b[sortBy] || b.email).toLowerCase();
            return valA.localeCompare(valB) * sortOrder;
        });

        const total = filtered.length;
        const items = limit > 0 ? filtered.slice(skip, skip + limit) : filtered;

        return jsonResponse({
            items,
            pagination: {
                total,
                page,
                limit,
                totalPages: limit > 0 ? Math.max(1, Math.ceil(total / limit)) : 1,
            },
            counts,
        });
    } catch (error) {
        return errorResponse("Failed to list submitters", 500, error?.message);
    }
}
