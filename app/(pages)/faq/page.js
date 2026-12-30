import SitePage, { pageMetadata } from '@/app/components/SitePage';

export const metadata = pageMetadata('faq');

export default function Page() {
    return <SitePage pageKey="faq" />;
}
