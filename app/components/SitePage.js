import Link from 'next/link';
import { pages, supportEmail } from '@/lib/sitePages.mjs';
import { absolute, metadataFor } from '@/lib/seo.mjs';
import JsonLd from './JsonLd';

export function pageMetadata(key) {
    const page = pages[key];
    return metadataFor('/' + key, page.title, page.description);
}

export default function SitePage({ pageKey }) {
    const { title, description, sections } = pages[pageKey];
    return (
        <article className="mx-auto w-[90%] max-w-3xl pt-36 pb-24 text-slate-300">
            <JsonLd data={{
                '@context': 'https://schema.org', '@type': pageKey === 'faq' ? 'FAQPage' : pageKey === 'contact' ? 'ContactPage' : 'WebPage',
                mainEntity: pageKey === 'faq' ? sections.map(([name, text]) => ({
                    '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text },
                })) : undefined,
                name: title, description, url: absolute('/' + pageKey), inLanguage: 'en',
            }} />
            <Link href="/" className="text-blue-300 hover:underline">Which AI</Link>
            <h1 className="text-white text-4xl md:text-5xl font-semibold tracking-tight mt-5">{title}</h1>
            <p className="text-lg mt-5 leading-8">{description}</p>
            {pageKey === 'contact' && <a className="inline-block bg-blue-600 rounded-xl px-5 py-3 mt-6 text-white" href={'mailto:' + supportEmail}>{supportEmail}</a>}
            <div className="mt-10 divide-y divide-slate-800 border-y border-slate-800">
                {sections.map(([heading, body]) => <section key={heading} className="py-7">
                    <h2 className="text-white font-semibold text-xl mb-3">{heading}</h2>
                    <p className="leading-8">{body}</p>
                </section>)}
            </div>
            {pageKey !== 'contact' && <p className="mt-8">Questions? Email <a className="text-blue-300 underline" href={'mailto:' + supportEmail}>{supportEmail}</a>.</p>}
            <nav aria-label="Related pages" className="mt-8 flex flex-wrap gap-x-6 gap-y-4 text-blue-300">
                {Object.entries(pages).filter(([key]) => key !== pageKey).map(([key, page]) =>
                    <Link key={key} href={'/' + key} className="hover:underline">{page.title}</Link>)}
            </nav>
        </article>
    );
}
