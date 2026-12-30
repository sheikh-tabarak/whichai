import { NextResponse } from 'next/server';
import dbConnect from '../server';
import aitools from '@/models/aitool';
import sample from '@/app/lib/fallbackData.json';
import { budgets, finderUrl, rankTools } from '@/lib/finder.mjs';
import { interpretTask } from '@/lib/geminiFinder.mjs';

let windowStart = 0;
let requests = 0;

// Cap model calls per server instance. Local search stays available.
async function expand(task, detail) {
    const key = process.env.GEMINI_API_KEY?.trim();
    if (!key) return [];
    if (Date.now() - windowStart >= 60000) {
        windowStart = Date.now();
        requests = 0;
    }
    if (++requests > 20) return [];
    return interpretTask(task, detail, key, process.env.GEMINI_MODEL || undefined).catch(() => []);
}

async function listings() {
    try {
        await dbConnect();
        const tools = await aitools.find({ $or: [{ status: 'approved' }, { status: true }] })
            .select('name slug status description pricing tags features useCases productTypes platforms inputs outputs access deployment integrations')
            .lean();
        if (tools.length) return { tools, fallback: false };
    } catch {
        // Match the directory's offline behavior.
    }
    return { tools: sample.tools, fallback: true };
}

export async function POST(request) {
    const body = await request.json().catch(() => null);
    const { task, detail = '', budget } = body || {};
    if (typeof task !== 'string' || !task.trim() || task.length > 350 ||
        typeof detail !== 'string' || detail.length > 200 || typeof budget !== 'string' || !Object.hasOwn(budgets, budget)) {
        return NextResponse.json({ error: 'Invalid search' }, { status: 400 });
    }
    const [{ tools, fallback }, terms] = await Promise.all([listings(), expand(task, detail)]);
    return NextResponse.json({
        tools: rankTools(tools, { task: task.trim(), detail, budget }, terms),
        browseUrl: finderUrl({ task, detail, budget }, terms),
        fallback, assisted: terms.length > 0,
    });
}
