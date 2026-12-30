import SitePage, { pageMetadata } from '@/app/components/SitePage';

export const metadata = pageMetadata('payments-and-refunds');

export default function Page() {
    return <SitePage pageKey="payments-and-refunds" />;
}
