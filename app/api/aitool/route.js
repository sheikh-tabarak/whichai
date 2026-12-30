import { publicProjection, publicListing } from '@/lib/publicListing.mjs';
import { finderRanking } from '@/lib/finder.mjs';
import { catalog } from "@/lib/categoryCatalog.mjs";
import { directoryFilter } from "@/lib/directoryFilter.mjs";
import { validFacets } from "@/lib/toolFacets.mjs";
import { NextResponse } from "next/server";
import dbConnect from "../server";
import aitools from "../../../models/aitool";
import categories from "../../../models/categories";

export const dynamic = 'force-dynamic';
import axios from "axios";
import fs from 'fs';
import path from 'path';
import fallbackData from "../../lib/fallbackData.json";
import { evaluateToolQuality } from "@/lib/toolQualityChecks";
import { getPaymentConfig, verifyErc20Payment } from "@/lib/cryptoPayments";

const FALLBACK_PATH = path.join(process.cwd(), 'app/lib/fallbackData.json');

// Helper to update fallback JSON
async function updateFallbackJson() {
    try {
        await dbConnect();
        const [tools, cats] = await Promise.all([
            aitools.find({ $or: [{ status: "approved" }, { status: true }] }).select(publicProjection).lean(),
            categories.find({}).lean()
        ]);

        const data = {
            tools: tools.map(t => ({ ...t, _id: t._id.toString(), category: t.category?.toString() })),
            categories: cats.map(c => ({ ...c, _id: c._id.toString() }))
        };

        fs.writeFileSync(FALLBACK_PATH, JSON.stringify(data, null, 2));
    } catch (err) {
        console.error("Failed to update fallback JSON:", err);
    }
}

export async function GET(request) {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page')) || 1;
    const limit = parseInt(searchParams.get('limit')) || 24;
    const rank = finderRanking(searchParams);
    // Natural-language tasks are scored, not matched as literal phrases.
    if (rank) searchParams.delete('search');
    const filter = directoryFilter(searchParams);
    if (!filter) return NextResponse.json({ error: "Invalid tool filter" }, { status: 400 });
    const skip = (page - 1) * limit;

    function rankedPage(listings, isFallback = false) {
        const matches = rank(listings);
        const total = matches.length;
        const tools = matches.slice(skip, skip + limit);
        return NextResponse.json({
            tools, pagination: { total, pages: Math.ceil(total / limit), page, hasMore: skip + tools.length < total, isFallback }
        });
    }

    function samples() {
        const matches = fallbackData.tools.filter(filter.matches);
        if (rank) return rankedPage(matches.map(tool => ({
            ...publicListing(tool), category: fallbackData.categories.find(cat => cat._id === tool.category)
        })), true);
        const tools = matches.slice(skip, skip + limit).map(tool => ({
            ...publicListing(tool), category: fallbackData.categories.find(cat => cat._id === tool.category)
        }));
        return NextResponse.json({
            tools,
            pagination: {
                total: matches.length, pages: Math.ceil(matches.length / limit), page,
                hasMore: skip + limit < matches.length, isFallback: true
            }
        });
    }

    try {
        await dbConnect();
        const { query } = filter;
        if (rank) {
            const candidates = await aitools.find(query)
                .select('name slug status description pricing tags features useCases productTypes platforms inputs outputs access deployment integrations category image link')
                .populate('category', 'name slug icon').lean();
            if (!candidates.length && !await aitools.exists({ $or: [{ status: 'approved' }, { status: true }] })) return samples();
            return rankedPage(candidates);
        }
        const [tools, total] = await Promise.all([
            aitools.find(query).select(publicProjection)
                .populate('category')
                .sort({ isFeatured: -1, isVerified: -1, dataCreated: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            aitools.countDocuments(query)
        ]);

        if (!total && !filter.active) return samples();

        return NextResponse.json({
            tools,
            pagination: {
                total,
                pages: Math.ceil(total / limit),
                page,
                hasMore: skip + tools.length < total
            }
        });
    } catch (error) {
        console.error("API Error (Falling back to JSON):", error);

        return samples();
    }
}

export async function POST(request) {
    try {
        await dbConnect();

        const body = await request.json();
        if (!validFacets(body)) {
            return NextResponse.json({ ok: false, error: "Invalid tool attributes" }, { status: 400 });
        }
        const extra = body.additionalCategories ?? [];
        if (!Array.isArray(extra) || extra.some(id => typeof id !== 'string' || !/^[a-f0-9]{24}$/.test(id))) {
            return NextResponse.json({ error: "Invalid categories" }, { status: 400 });
        }
        const ids = [...new Set([body.category, ...extra])];
        const known = ids.filter(id => !catalog.some(topic => topic._id === id));
        if (known.some(id => typeof id !== 'string' || !/^[a-f0-9]{24}$/.test(id)) ||
            (known.length && await categories.countDocuments({ _id: { $in: known } }) !== known.length)) {
            return NextResponse.json({ error: "Choose an available category" }, { status: 400 });
        }
        const emailCount = body.posted_by_email
            ? await aitools.countDocuments({
                  posted_by_email: { $regex: `^${String(body.posted_by_email).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
                  $or: [{ status: "pending" }, { status: false }],
              })
            : 0;

        const quality = evaluateToolQuality(body, { submitterPendingCount: emailCount + 1 });

        // Hard-block obvious NSFW / prohibited spam at submission time
        if (quality.isNsfwOrSpam) {
            return NextResponse.json(
                { ok: false, error: "Submission rejected: prohibited content detected." },
                { status: 400 }
            );
        }

        // Enforce $1.00 direct-to-Binance crypto listing fee when enabled
        const paymentConfig = getPaymentConfig();
        let paymentFields = {
            paymentStatus: "free",
            paymentAmountUsd: 0,
            paymentNetwork: "",
            paymentToken: "",
            paymentTxHash: "",
            paymentFrom: "",
            paidAt: null,
        };

        const rawTxHash = String(body.paymentTxHash || "").trim().toLowerCase();
        const rawNetwork = String(body.paymentNetwork || "").trim().toLowerCase();

        if (paymentConfig.required || (paymentConfig.configured && rawTxHash)) {
            if (!rawTxHash || !rawNetwork) {
                return NextResponse.json(
                    {
                        ok: false,
                        error: `A $${paymentConfig.feeUsd.toFixed(2)} USDT/USDC payment is required to submit a listing. Complete payment and provide the transaction hash.`,
                    },
                    { status: 402 }
                );
            }

            const existingTx = await aitools.findOne({ paymentTxHash: rawTxHash }, "_id").lean();
            if (existingTx) {
                return NextResponse.json(
                    { ok: false, error: "This transaction hash has already been used for another listing." },
                    { status: 409 }
                );
            }

            const verification = await verifyErc20Payment({
                txHash: rawTxHash,
                networkId: rawNetwork,
                receiverAddress: paymentConfig.receiverAddress,
                minAmountUsd: paymentConfig.feeUsd,
            });

            if (!verification.verified) {
                return NextResponse.json(
                    { ok: false, error: verification.error || "Payment verification failed." },
                    { status: 402 }
                );
            }

            paymentFields = {
                paymentStatus: "paid",
                paymentAmountUsd: paymentConfig.feeUsd,
                paymentNetwork: verification.network,
                paymentToken: verification.token,
                paymentTxHash: verification.txHash,
                paymentFrom: verification.from,
                paidAt: new Date(),
            };
        }

        // Strip any client-supplied status/payment fields before saving
        const {
            status: _s,
            paymentStatus: _ps,
            paymentAmountUsd: _pa,
            paymentTxHash: _ptx,
            paymentToken: _ptk,
            paymentNetwork: _pn,
            paymentFrom: _pf,
            paidAt: _pd,
            isFeatured: _if,
            isVerified: _iv,
            ...safeBody
        } = body;

        // Force status to 'pending' for public submissions until admin/scheduled approval
        const newToolData = {
            ...safeBody,
            status: "pending",
            isFeatured: false,
            isVerified: false,
            qualityScore: quality.qualityScore,
            qualityTier: quality.qualityTier,
            qualityFlags: quality.qualityFlags,
            ...paymentFields,
        };
        const aitool = new aitools(newToolData);
        await aitool.validate();
        const resolved = await Promise.all(ids.map(async id => {
            const topic = catalog.find(item => item._id === id);
            if (!topic) return id;
            const { _id, name, slug } = topic;
            const category = await categories.findOneAndUpdate(
                { slug }, { $setOnInsert: { _id, name, slug } },
                { upsert: true, new: true }
            );
            return category._id.toString();
        }));
        const [primary, ...secondary] = new Set(resolved);
        aitool.category = primary;
        aitool.additionalCategories = secondary;
        const tooldata = await aitool.save();

        // Update fallback JSON in the background
        updateFallbackJson().catch(console.error);

        return NextResponse.json({
            tooldata,
            ok: true,
            quality: { score: quality.qualityScore, tier: quality.qualityTier },
            message: "Tool submitted successfully and is pending admin approval.",
        });
    } catch (error) {
        console.error(error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
