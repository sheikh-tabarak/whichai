import HomePage from './components/HomePage';
import JsonLd from './components/JsonLd';
import { absolute, metadataFor } from '@/lib/seo.mjs';

export const metadata = metadataFor('/', 'AI tool finder and directory',
    'Describe a task to get AI tool recommendations, or compare tools for writing, coding, video and research by pricing, platform and integrations.');

export default function Home() {
    return <>
        <JsonLd data={{
            '@context': 'https://schema.org', '@type': 'WebSite', name: 'Which AI', url: absolute('/'),
            description: metadata.description, inLanguage: 'en',
            publisher: { '@type': 'Organization', name: 'SMT Digital Tech' },
        }} />
        <HomePage />
    </>;
}
