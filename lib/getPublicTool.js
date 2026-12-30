import { cache } from 'react';
import dbConnect from '@/app/api/server';
import aitools from '@/models/aitool';
import categories from '@/models/categories';
import fallbackData from '@/app/lib/fallbackData.json';
import { catalog } from './categoryCatalog.mjs';
import { publicProjection, publicListing } from '@/lib/publicListing.mjs';


function sample(slug) {
    const item = fallbackData.tools.find(t => t.slug === slug || t._id === slug);
    if (!item || ![true, 'approved'].includes(item.status)) return null;
    const lookup = id => [...fallbackData.categories, ...catalog].find(c => c._id === id);
    return {
        ...publicListing(item),
        category: lookup(item.category),
        additionalCategories: (item.additionalCategories || []).map(lookup).filter(Boolean),
    };
}

export const getPublicTool = cache(async slug => {
    try {
        await dbConnect();
        const criteria = /^[a-f\d]{24}$/i.test(slug) ? { $or: [{ slug }, { _id: slug }] } : { slug };
        const tool = await aitools.findOne(criteria)
            .select(publicProjection)
            .populate({ path: 'category additionalCategories', model: categories, select: 'name slug icon' })
            .lean();
        if (!tool) return null;
        if (![true, 'approved'].includes(tool.status)) return null;
        return JSON.parse(JSON.stringify(tool));
    } catch (error) {
        const fallback = sample(slug);
        if (fallback) return fallback;
        throw error;
    }
});
