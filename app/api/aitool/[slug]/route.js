import { NextResponse } from 'next/server';
import { getPublicTool } from '@/lib/getPublicTool';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
    const { slug } = await params;
    try {
        const tool = await getPublicTool(slug);
        return tool ? NextResponse.json(tool) : NextResponse.json({ error: 'Tool not found' }, { status: 404 });
    } catch {
        return NextResponse.json({ error: 'Tool temporarily unavailable' }, { status: 503 });
    }
}
