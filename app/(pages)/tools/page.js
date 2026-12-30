import ToolsDirectory from '@/app/components/ToolsDirectory';
import { metadataFor } from '@/lib/seo.mjs';

export async function generateMetadata({ searchParams }) {
    const query = await searchParams;
    return metadataFor('/tools', 'Browse AI tools by category, platform and price',
        'Filter AI tools by task, budget, integrations, deployment and supported formats. Open a listing to compare features and limitations.',
        { noindex: Object.keys(query || {}).length > 0, imageTitle: 'Browse AI tools' });
}

export default function ToolsPage() {
    return <ToolsDirectory />;
}
