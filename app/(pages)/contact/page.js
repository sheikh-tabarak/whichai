import SitePage, { pageMetadata } from '@/app/components/SitePage';

export const metadata = pageMetadata('contact');

export default function Page() {
    return <SitePage pageKey="contact" />;
}
