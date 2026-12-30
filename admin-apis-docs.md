# WhichAI Admin API v2 Documentation

Complete reference for integrating **WhichAI** (`whichai`) with the centralized **Devinsol Admin** portal.

- **Local Base URL:** `http://localhost:3000/api/admin`
- **Production Base URL:** `https://whichai.sheikhtabarak.me/api/admin`
- **Platform Slug:** `whichai`
- **Database Engine:** MongoDB Atlas via Mongoose 8.4 (`whichai` database)
- **Runtime Safety:** Every route exports `runtime = "nodejs"` and `dynamic = "force-dynamic"`, initializes MongoDB lazily inside `try/catch`, returns JSON on all errors (never HTML 500), and externalizes `mongodb`, `mongoose`, and `sharp` in `next.config.mjs`.

---

## 1. Discovered Database Schema Inventory

| Collection | Primary Key | Key Fields | Status / Enums | Notes |
|---|---|---|---|---|
| `aitools` | `_id` (ObjectId, exposed as `id` & `_id`) | `name`, `slug` (unique), `description`, `longDescription`, `link`, `image`, `tags[]`, `pricing`, `features[]`, `pros[]`, `cons[]`, `posted_by`, `posted_by_email`, `status`, `rejectionReason`, `reviewedAt`, `category` (ref `categories`), `isFeatured`, `isVerified`, `rating`, `dataCreated` | Legacy mixed `status`: `true`/`"approved"` → `"approved"`, `false`/`"pending"` → `"pending"`, `"rejected"` → `"rejected"`. `pricing`: `Free`, `Freemium`, `Paid`, `Subscription` (case-insensitive filter). | 818 docs live at discovery time (112 approved, 706 pending, 0 rejected, 110 verified, 0 featured). All docs have `dataCreated`. |
| `categories` | `_id` (ObjectId, exposed as `id` & `_id`) | `name`, `slug` (unique, auto-slugified fallback if missing in legacy docs), `icon`, `description` | Computed `status`: `"populated"` (`toolCount > 0`) or `"empty"` (`toolCount === 0`) | 18 categories live at discovery time. Deletion blocked (`409`) if linked tools exist. |
| *(derived)* `submitters` | Base64url-encoded lowercase `posted_by_email` | `email`, `name`, `toolCount`, `approvedCount`, `pendingCount`, `rejectedCount`, `featuredCount`, `hasPending`, `firstSubmittedAt`, `lastSubmittedAt`, `toolsSummary` | `"pending"` (has pending tools), `"approved"` (approved only), `"rejected"` | Aggregated live from `aitools.posted_by_email` (533 unique submitter emails). No separate `users` collection exists. |

**Sensitive Data Policy:** No password hashes, payment secrets, or API keys exist in the WhichAI database. Submitter emails are returned only behind authenticated `/api/admin/*` routes.

**Traffic & Analytics Status:** Not tracked yet (`traffic.available: false`). No pageview, click, session, or search event collection exists in MongoDB. Recommended upgrade: add a lightweight `analytics_events` collection (or wire Vercel Web Analytics API) to track tool detail views, outbound link clicks, and search queries.

---

## 2. Authentication & CORS

### Authentication
All `/api/admin/*` endpoints (except `OPTIONS` preflights and `/auth/token` + `/auth/refresh`) require:
- **Primary (v2):** `Authorization: Bearer <ADMIN_JWT_TOKEN>` — HS256-signed JWT verified with `ADMIN_API_SECRET_KEY` (or legacy `JWT_SECRET`).
- **Backward Compatibility (v1):** `x-admin-api-key: <ADMIN_API_KEY>` (timing-safe comparison).

Missing/invalid/expired tokens return HTTP `401`:
```json
{ "error": "Unauthorized: Invalid or missing Bearer token" }
```

### CORS
Every route handles `OPTIONS` preflight returning **`204 No Content`**, and attaches these headers to all responses:
```
Access-Control-Allow-Origin: *
Access-Control-Allow-Methods: GET, POST, PATCH, DELETE, OPTIONS
Access-Control-Allow-Headers: Content-Type, Authorization, x-admin-api-key
```

---

## 3. Endpoint Reference

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/admin/health` | Heartbeat, DB connectivity check, live URL, and headline counts |
| `GET` | `/api/admin/manifest` | Complete dynamic Devinsol Admin blueprint (`navigation`, `kpis`, `charts`, `resources`) |
| `GET` | `/api/admin/overview?range=7d\|14d\|30d\|6m\|12m` | Real DB-aggregated KPIs, daily/monthly/category/pricing charts, `traffic`, `recentActivity`, `pendingQueues` |
| `GET` | `/api/admin/tools` | Paginated AI tools (`search`, `status`, `category`, `pricing`, `isFeatured`, `isVerified`, `sortBy`, `sortOrder`, `page`, `limit`). Returns `{ items, tools, pagination, counts }`. |
| `POST` | `/api/admin/tools` | Create a new AI tool (`name`, `description`, `category` required) |
| `GET` | `/api/admin/tools/:id` | Single tool detail + `related: { categoryToolCount, submitterToolCount }` |
| `PATCH` | `/api/admin/tools/:id` | Update allowlisted fields (`name`, `slug`, `description`, `longDescription`, `link`, `image`, `tags`, `pricing`, `features`, `pros`, `cons`, `posted_by`, `posted_by_email`, `status`, `category`, `isFeatured`, `isVerified`, `rating`, `rejectionReason`, or legacy `action: "approve"\|"reject"`) |
| `DELETE` | `/api/admin/tools/:id` | Permanently delete an AI tool (no cascade needed) |
| `POST` / `PATCH` | `/api/admin/tools/:id/approve` | Set `status: "approved"`, clear `rejectionReason`, stamp `reviewedAt` |
| `POST` / `PATCH` | `/api/admin/tools/:id/reject` | Set `status: "rejected"`, persist optional `{ "reason": "..." }`, stamp `reviewedAt` |
| `POST` / `PATCH` | `/api/admin/tools/:id/toggle-featured` | Toggle or explicitly set `{ "isFeatured": boolean }` |
| `POST` / `PATCH` | `/api/admin/tools/:id/verify` | Toggle or explicitly set `{ "isVerified": boolean }` |
| `GET` | `/api/admin/categories` | Paginated categories with real `toolCount`, `approvedCount`, `pendingCount`, `rejectedCount` + `counts: { all, populated, empty }` |
| `POST` | `/api/admin/categories` | Create a new category (`name` required, unique `slug`) |
| `GET` | `/api/admin/categories/:id` | Single category detail + counts + up to 20 sample tools |
| `PATCH` | `/api/admin/categories/:id` | Update `name`, `slug`, `icon`, `description` |
| `DELETE` | `/api/admin/categories/:id` | Delete an empty category (`409` if tools still reference it) |
| `GET` | `/api/admin/submitters` | Unique submitters aggregated from `aitools` (`search`, `status`, `sortBy`, `sortOrder`, `page`, `limit`) + `counts: { all, pending, approved, rejected }` |
| `GET` | `/api/admin/submitters/:id` | Submitter detail + all submitted tools (`:id` is base64url-encoded email or raw email) |
| `POST` / `PATCH` | `/api/admin/submitters/:id/approve` | Bulk-approve all pending tools from this submitter email |
| `POST` / `PATCH` | `/api/admin/submitters/:id/reject` | Bulk-reject all pending tools from this submitter email (optional `{ "reason": "..." }`) |
| `POST` | `/api/admin/auth/token` | *(Legacy)* Mint HS256 JWT using `ADMIN_API_KEY` |
| `POST` | `/api/admin/auth/refresh` | *(Legacy)* Refresh HS256 JWT for 30 days |

---

## 4. Quick Examples (`curl`)

```bash
# CORS Preflight (expects 204 No Content)
curl -i -X OPTIONS "https://whichai.sheikhtabarak.me/api/admin/manifest"

# Unauthorized check (expects 401 JSON)
curl -i "https://whichai.sheikhtabarak.me/api/admin/health"

# Health check
curl -H "Authorization: Bearer $ADMIN_JWT_TOKEN" \
  "https://whichai.sheikhtabarak.me/api/admin/health"

# Overview with 30-day real DB time-series
curl -H "Authorization: Bearer $ADMIN_JWT_TOKEN" \
  "https://whichai.sheikhtabarak.me/api/admin/overview?range=30d"

# Pending AI tools filtered by pricing
curl -H "Authorization: Bearer $ADMIN_JWT_TOKEN" \
  "https://whichai.sheikhtabarak.me/api/admin/tools?status=pending&pricing=Freemium&page=1&limit=20"

# Reject tool with reason
curl -X POST -H "Authorization: Bearer $ADMIN_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"reason":"Broken website URL"}' \
  "https://whichai.sheikhtabarak.me/api/admin/tools/<TOOL_ID>/reject"

# Toggle featured flag
curl -X POST -H "Authorization: Bearer $ADMIN_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"isFeatured":true}' \
  "https://whichai.sheikhtabarak.me/api/admin/tools/<TOOL_ID>/toggle-featured"
```

---

## 5. Required Production Environment Variables

Configure these in Vercel (or your production host):

- `MONGODB_URI` — MongoDB Atlas connection string
- `APP_NAME` — `WhichAI`
- `NEXT_PUBLIC_APP_URL` — `https://whichai.sheikhtabarak.me`
- `ADMIN_API_SECRET_KEY` — Secret used to verify HS256 Bearer JWTs (matches `JWT_SECRET` for backward compatibility)
- `ADMIN_JWT_TOKEN` — Optional reference copy of the issued token (portal holds this server-side as `WHICHAI_ADMIN_JWT_TOKEN`)
- `JWT_SECRET` — Legacy JWT secret (keep matching `ADMIN_API_SECRET_KEY` during transition)
- `ADMIN_API_KEY` — Legacy static API key for `x-admin-api-key` and `/auth/token`
