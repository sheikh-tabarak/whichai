import SitePage, { pageMetadata } from '@/app/components/SitePage';

export const metadata = pageMetadata('privacy-policy');

export default function Page() {
    return <SitePage pageKey="privacy-policy" />;
}
