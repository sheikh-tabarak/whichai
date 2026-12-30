import { facets, prices, validFacets } from './toolFacets.mjs';

const searchable = ['name', 'description', 'tags', 'features', ...Object.keys(facets)];

export function directoryFilter(params) {
    const selected = {};
    for (const key of ['category', 'pricing', ...Object.keys(facets)]) {
        const values = [...new Set(params.getAll(key).filter(v => v && v !== 'All'))];
        if (values.length) selected[key] = values;
    }
    if (!validFacets(selected) || selected.pricing?.some(p => !prices.includes(p)) ||
        selected.category?.some(id => !/^[a-f0-9]{24}$/i.test(id))) return null;

    const term = (params.get('search') || '').trim();
    const pattern = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const entries = Object.entries(selected);
    const query = { $or: [{ status: 'approved' }, { status: true }] };
    const conditions = [];
    for (const [key, values] of entries) {
        if (key === 'category') {
            conditions.push({ $or: [{ category: { $in: values } }, { additionalCategories: { $in: values } }] });
        } else query[key] = { $in: values };
    }
    if (term) conditions.push({ $or: searchable.map(key => ({ [key]: pattern })) });
    if (conditions.length) query.$and = conditions;

    return {
        query,
        active: Boolean(term || entries.length),
        matches(tool) {
            return (tool.status === true || tool.status === 'approved') &&
                entries.every(([key, values]) => values.some(value =>
                    [tool[key]].flat().includes(value) || (key === 'category' && tool.additionalCategories?.includes(value)))) &&
                (!term || searchable.some(key => [tool[key]].flat().some(v => typeof v === 'string' && pattern.test(v))));
        },
    };
}
