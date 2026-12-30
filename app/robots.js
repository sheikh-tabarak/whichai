import { origin } from '@/lib/seo.mjs';
export default function robots() {
    const baseUrl = origin;

    return {
        rules: {
            userAgent: '*',
            allow: '/',
            disallow: [
                '/api/auth/',
                '/api/admin/',
                '/admin/',
                '/dashboard/',
                '/private/',
            ],
        },
        sitemap: `${baseUrl}/sitemap.xml`,
    }
}
