import { NextResponse } from "next/server";
import { getPaymentConfig } from "@/lib/cryptoPayments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
    try {
        const config = getPaymentConfig();
        return NextResponse.json(config);
    } catch (error) {
        return NextResponse.json(
            { error: "Failed to load payment configuration", message: error?.message },
            { status: 500 }
        );
    }
}
