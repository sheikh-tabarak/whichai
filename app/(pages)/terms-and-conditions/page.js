import SitePage, { pageMetadata } from '@/app/components/SitePage';

export const metadata = pageMetadata('terms-and-conditions');

export default function Page() {
    return <SitePage pageKey="terms-and-conditions" />;
}
