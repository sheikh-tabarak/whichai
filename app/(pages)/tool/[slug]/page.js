import ToolDetails from '@/app/components/ToolDetails';
import { notFound } from 'next/navigation';
import { getPublicTool } from '@/lib/getPublicTool';

export const dynamic = 'force-dynamic';

import JsonLd from '@/app/components/JsonLd';
import { breadcrumbs, toolMetadata, toolPath, toolSchema } from '@/lib/seo.mjs';

export async function generateMetadata({ params }) {
    const tool = await getPublicTool((await params).slug);
    if (!tool) notFound();
    return toolMetadata(tool);
}

export default async function ToolPage({ params }) {
    const tool = await getPublicTool((await params).slug);
    if (!tool) notFound();
    return <>
        <JsonLd data={[toolSchema(tool), breadcrumbs([['Tools', '/tools'], [tool.name, toolPath(tool)]])]} />
        <ToolDetails tool={tool} />
    </>;
}
