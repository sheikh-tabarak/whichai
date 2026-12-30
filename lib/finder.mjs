export const budgets = {
    any: 'Any budget',
    free: 'Free only',
    starter: 'Free or freemium',
    paid: 'Paid plans',
};

export function followUp(task) {
    const topics = [
        [/video|clip|reel|youtube/i, ['Edit existing footage', 'Generate videos from text', 'Create an avatar']],
        [/writ|blog|content|copy/i, ['Blog posts', 'Marketing copy', 'Proofreading']],
        [/code|coding|developer|website|programming/i, ['Build a website', 'Debug code', 'Code completion']],
        [/image|design|photo|logo/i, ['Generate images', 'Edit photos', 'Design a logo']],
        [/audio|music|voice|podcast/i, ['Generate music', 'Voiceovers', 'Transcribe audio']],
        [/meeting|notes|productivity/i, ['Summarize meetings', 'Organize notes', 'Automate tasks']],
    ];
    return topics.find(([pattern]) => pattern.test(task))?.[1] || ['Research', 'Writing', 'Data analysis', 'Automation'];
}

const ignored = new Set(('a an the of for is my me and to in on by from into with that it can you your i want need looking would like please help best ai tools tool search find which use using make create generate free paid freemium only budget any something about some do this or apps app platform software good am how what should could recommend without build building please able really some get').split(' '));
const synonyms = [
    'video videos footage clips reels',
    'image images photo photos illustration artwork',
    'coding code developer programming debug',
    'write writing writer copywriting blog posts',
    'summarize summaries summary summarization',
    'meetings meeting',
    'transcribe transcription transcripts',
    'voiceovers voiceover voice speech',
    'website websites webpage landing',
    'automate automation workflows',
    'edit editing editor',
    'analyse analyze analysis analytics',
    'slides presentations presentation',
    'translate translation languages',
].map(group => group.split(' '));

function words(text) {
    return [...new Set(text.toLowerCase().match(/[\p{L}\p{N}+#]+/gu) || [])]
        .filter(word => word.length > 1 && !ignored.has(word));
}

function terms(text) {
    return words(text).map(word => synonyms.find(group => group.includes(word)) || [word]);
}

const pricingByBudget = {
    any: [], free: ['Free'], starter: ['Free', 'Freemium'],
    paid: ['Paid', 'Subscription', 'Usage-based', 'Contact sales'],
};

export function finderUrl({ task, detail, budget }, expanded = []) {
    const params = new URLSearchParams({ finder: '1', search: task.trim() });
    if (detail) params.set('detail', detail);
    for (const price of pricingByBudget[budget]) params.append('pricing', price);
    for (const term of expanded) params.append('related', term);
    return '/tools?' + params;
}

export function finderRanking(params) {
    const task = params.get('search')?.trim();
    if (params.get('finder') !== '1' || !task) return null;
    const detail = (params.get('detail') || '').slice(0, 200);
    const expanded = params.getAll('related').slice(0, 6).map(t => t.slice(0, 60));
    // Directory pricing checkboxes already apply the budget before ranking.
    return tools => rankedListings(tools, { task: task.slice(0, 350), detail, budget: 'any' }, expanded);
}

function rankedListings(tools, { task, detail, budget }, expanded) {
    const primary = terms(task);
    const extra = terms(detail);
    const related = terms(expanded.join(' '));
    const allowed = pricingByBudget[budget];
    const websiteBuilder = /\b(website|webpage|landing page|site)\b/i.test(task) && /\b(build|builder|design|create|make|generate)\b/i.test(task);
    const matches = [];
    for (const tool of tools) {
        if (![true, 'approved'].includes(tool.status) || (allowed?.length && !allowed.includes(tool.pricing))) continue;
        const fields = [tool.name, tool.tags, tool.useCases, tool.productTypes, tool.platforms, tool.integrations,
            tool.inputs, tool.outputs, tool.access, tool.deployment].flat().join(' ');
        if (websiteBuilder && !/\b(website|webpage|web design|site builder|landing page|website builder)\b/i.test(fields + ' ' + tool.description)) continue;
        const focus = new Set(words(fields));
        const body = new Set(words([tool.description, ...(tool.features || [])].join(' ')));
        function score(groups) {
            return groups.reduce((sum, group) => sum + (group.some(t => focus.has(t)) ? 3 : group.some(t => body.has(t)) ? 1 : 0), 0);
        }
        const base = score(primary);
        const semantic = score(related);
        const refinement = score(extra);
        if (!base && !semantic && (primary.length || !refinement)) continue;
        if (primary.some(group => group.includes('video')) && !score([synonyms[0]]) && !semantic) continue;
        const exact = tool.name.toLowerCase() === task.toLowerCase();
        matches.push({ tool, score: (exact ? 100 : 0) + base * 3 + refinement * 2 + semantic });
    }
    return matches.sort((a,b) => b.score - a.score).map(({ tool }) => tool);
}

export function rankTools(tools, answers, expanded = []) {
    return rankedListings(tools, answers, expanded).slice(0, 4).map(tool => ({
        name: tool.name, slug: tool.slug || String(tool._id),
        description: tool.description, pricing: tool.pricing,
    }));
}
