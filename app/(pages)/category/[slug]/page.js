import { cache } from 'react';
import { notFound } from 'next/navigation';
import dbConnect from '@/app/api/server';
import categories from '@/models/categories';
import aitools from '@/models/aitool';
import { approved } from '@/lib/publicListing.mjs';
import { absolute, breadcrumbs, categoryPath, metadataFor, toolPath } from '@/lib/seo.mjs';
import JsonLd from '@/app/components/JsonLd';
import CategoryDetails from '@/app/components/CategoryDetails';

export const dynamic = 'force-dynamic';

const load = cache(async slug => {
    await dbConnect();
    const filter = /^[a-f0-9]{24}$/i.test(slug) ? { $or: [{ slug }, { _id: slug }] } : { slug };
    const category = await categories.findOne(filter).lean();
    if (!category) notFound();
    const tools = await aitools.find({ $and: [approved, {
        $or: [{ category: category._id }, { additionalCategories: category._id }],
    }] }, 'name slug image link description tags pricing useCases productTypes platforms integrations deployment access inputs outputs category')
        .populate('category', 'name icon slug').sort({ isFeatured: -1, dataCreated: -1 }).lean();
    return JSON.parse(JSON.stringify({ category, tools }));
});

export async function generateMetadata({ params }) {
    const { category, tools } = await load((await params).slug);
    return metadataFor(categoryPath(category), category.name + ' – AI tools',
        category.description || `Compare ${category.name} tools by use case, platform and price. Explore features and follow links to the providers.`,
        { noindex: !tools.length, imageTitle: category.name });
}

export default async function CategoryPage({ params }) {
    const { category, tools } = await load((await params).slug);
    const path = categoryPath(category);
    return <>
        <JsonLd data={[breadcrumbs([['Tools', '/tools'], [category.name, path]]), {
            '@context': 'https://schema.org', '@type': 'CollectionPage',
            name: category.name, url: absolute(path),
            mainEntity: { '@type': 'ItemList', numberOfItems: tools.length,
                itemListElement: tools.map((tool, i) => ({
                    '@type': 'ListItem', position: i + 1, name: tool.name, url: absolute(toolPath(tool)),
                })),
            },
        }]} />
        <CategoryDetails category={category} tools={tools} />
    </>;
}
