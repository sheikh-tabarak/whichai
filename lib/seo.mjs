import { facets } from './toolFacets.mjs';

export const origin = new URL(process.env.NEXT_PUBLIC_APP_URL || 'https://whichai.sheikhtabarak.me').origin;
export const absolute = path => new URL(path, origin).href;
export const toolPath = tool => '/tool/' + encodeURIComponent(tool.slug || tool._id);
export const categoryPath = category => '/category/' + encodeURIComponent(category.slug || category._id);

export function metadataFor(path, title, description, options = {}) {
    const image = absolute('/api/og?' + new URLSearchParams({ title: options.imageTitle || title, subtitle: options.subtitle || 'AI tools directory', type: 'Which AI' }));
    const full = title + ' | Which AI';
    return {
        title: { absolute: full }, description,
        alternates: { canonical: absolute(path) },
        openGraph: { title: full, description, siteName: 'Which AI', type: 'website', url: absolute(path),
            images: [{ url: image, width: 1200, height: 630, alt: title }] },
        twitter: { card: 'summary_large_image', title: full, description, images: [image] },
        ...(options.noindex ? { robots: { index: false, follow: true } } : {}),
    };
}

export function toolMetadata(tool) {
    const summary = tool.description?.trim() || tool.longDescription?.trim() || tool.category?.name || 'AI software';
    const details = [tool.pricing, ...(tool.platforms || []).slice(0, 2)].filter(Boolean).join(' · ');
    const text = [details, summary].filter(Boolean).join(' — ').replace(/\s+/g, ' ');
    const description = text.length > 165 ? text.slice(0, 162).replace(/\s+\S*$/, '') + '…' : text;
    return metadataFor(toolPath(tool), tool.name + ' – Features and pricing', description,
        { imageTitle: tool.name, subtitle: tool.category?.name || 'AI software' });
}

export function toolSchema(tool) {
    const categories = [tool.category, ...(tool.additionalCategories || [])].filter(c => c?.name);
    const attributes = Object.entries(facets).flatMap(([field, [label]]) =>
        (tool[field] || []).map(value => label + ': ' + value));
    if (tool.pricing) attributes.push('Pricing model: ' + tool.pricing);
    return {
        '@context': 'https://schema.org', '@type': 'SoftwareApplication',
        name: tool.name, url: absolute(toolPath(tool)), description: tool.description || tool.longDescription,
        applicationCategory: categories.map(c => c.name),
        operatingSystem: tool.platforms?.filter(p => ['iOS','Android','macOS','Windows','Linux'].includes(p)),
        featureList: [...(tool.features || []), ...attributes], keywords: tool.tags,
        ...(tool.pricing === 'Free' ? { isAccessibleForFree: true } : {}),
    };
}

export function breadcrumbs(entries) {
    return { '@context': 'https://schema.org', '@type': 'BreadcrumbList',
        itemListElement: [['Home', '/'], ...entries].map(([name, path], i) => ({
            '@type': 'ListItem', position: i + 1, name, item: absolute(path),
        })) };
}

export function sitemapEntries(paths, categories, tools) {
    const entries = new Map();
    function add(path, date) {
        const url = absolute(path);
        const entry = { url };
        if (date && Number.isFinite(Date.parse(date)) && new Date(date) <= new Date()) entry.lastModified = new Date(date);
        entries.set(url, entry);
    }
    paths.forEach(path => add(path));
    const linked = new Set();
    for (const tool of tools) {
        if (![true, 'approved'].includes(tool.status) || !(tool.slug || tool._id)) continue;
        add(toolPath(tool), tool.updatedAt || tool.publishedAt || tool.reviewedAt || tool.dataCreated);
        for (const id of [tool.category, ...(tool.additionalCategories || [])]) linked.add(String(id));
    }
    for (const category of categories) {
        if (linked.has(String(category._id))) add(categoryPath(category));
    }
    return [...entries.values()];
}
