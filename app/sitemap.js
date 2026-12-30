import dbConnect from './api/server';
import aitools from '@/models/aitool';
import categories from '@/models/categories';
import { approved } from '@/lib/publicListing.mjs';
import { sitemapEntries } from '@/lib/seo.mjs';
import { pages } from '@/lib/sitePages.mjs';

export const dynamic = 'force-dynamic';

export default async function sitemap() {
    await dbConnect();
    const [tools, topics] = await Promise.all([
        aitools.find(approved, 'slug status category additionalCategories publishedAt reviewedAt dataCreated updatedAt').lean(),
        categories.find({}, 'slug').lean(),
    ]);
    return sitemapEntries(['/', '/tools', '/about', '/submit-a-new-tool', ...Object.keys(pages).map(key => '/' + key)], topics, tools);
}
