import { facets } from './toolFacets.mjs';

export const publicFields = [
    '_id', 'slug', 'name', 'image', 'link', 'description', 'longDescription',
    'category', 'additionalCategories', 'tags', 'features', 'pros', 'cons',
    'pricing', 'isVerified', 'isFeatured', 'posted_by', 'dataCreated', 'publishedAt',
    'status', ...Object.keys(facets),
];

export const publicProjection = Object.fromEntries(publicFields.map(key => [key, 1]));
export const publicListing = tool => Object.fromEntries(publicFields.map(key => [key, tool[key]]));
export const approved = { $or: [{ status: 'approved' }, { status: true }] };
