import { NextResponse } from "next/server";
import dbConnect from "@/app/api/server";
import aitools from "@/models/aitool";
import { getPaymentConfig, isValidTxHash, CRYPTO_NETWORKS, verifyErc20Payment } from "@/lib/cryptoPayments";
import { isValidObjectId } from "@/lib/adminAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
    try {
        const body = await request.json().catch(() => null);
        if (!body || typeof body !== "object") {
            return NextResponse.json({ ok: false, error: "Invalid JSON request body." }, { status: 400 });
        }

        const config = getPaymentConfig();
        if (!config.configured) {
            return NextResponse.json(
                { ok: false, error: "Crypto payments are not configured yet on this server." },
                { status: 503 }
            );
        }

        const txHash = String(body.txHash || "").trim().toLowerCase();
        const networkId = String(body.network || "bsc").trim().toLowerCase();
        const toolId = body.toolId ? String(body.toolId).trim() : "";

        if (!CRYPTO_NETWORKS[networkId]) {
            return NextResponse.json(
                { ok: false, error: "Unsupported network. Choose BSC (BEP-20) or Polygon." },
                { status: 400 }
            );
        }
        if (!isValidTxHash(txHash)) {
            return NextResponse.json(
                { ok: false, error: "Invalid transaction hash format (expected 0x followed by 64 hex chars)." },
                { status: 400 }
            );
        }

        await dbConnect();

        // Anti-replay: block reusing the same transaction hash for multiple tool listings
        const existingTx = await aitools
            .findOne(
                { paymentTxHash: txHash, ...(toolId && isValidObjectId(toolId) ? { _id: { $ne: toolId } } : {}) },
                "_id name"
            )
            .lean();

        if (existingTx) {
            return NextResponse.json(
                {
                    ok: false,
                    error: "This transaction hash has already been used for another listing.",
                },
                { status: 409 }
            );
        }

        const verification = await verifyErc20Payment({
            txHash,
            networkId,
            receiverAddress: config.receiverAddress,
            minAmountUsd: config.feeUsd,
        });

        if (!verification.verified) {
            return NextResponse.json(
                { ok: false, error: verification.error },
                { status: 400 }
            );
        }

        // If attaching directly to an existing submitted tool, mark it paid
        if (toolId) {
            if (!isValidObjectId(toolId)) {
                return NextResponse.json({ ok: false, error: "Invalid toolId." }, { status: 400 });
            }
            const updated = await aitools.findByIdAndUpdate(
                toolId,
                {
                    $set: {
                        paymentStatus: "paid",
                        paymentAmountUsd: config.feeUsd,
                        paymentNetwork: verification.network,
                        paymentToken: verification.token,
                        paymentTxHash: verification.txHash,
                        paymentFrom: verification.from,
                        paidAt: new Date(),
                    },
                },
                { new: true }
            );
            if (!updated) {
                return NextResponse.json({ ok: false, error: "Tool not found." }, { status: 404 });
            }
        }

        return NextResponse.json({
            ok: true,
            message: `Payment verified: ${verification.amount} ${verification.token} on ${verification.networkName}.`,
            payment: verification,
        });
    } catch (error) {
        return NextResponse.json(
            { ok: false, error: "Payment verification failed.", message: error?.message },
            { status: 500 }
        );
    }
}
