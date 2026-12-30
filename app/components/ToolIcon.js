'use client';

import { useState } from 'react';

// This is a browser publishable key. Never put a secret key here.
const key = process.env.NEXT_PUBLIC_LOGO_DEV_TOKEN || 'live_6a1a28fd-6420-4492-aeb0-b297461d9de2';

function sources(tool) {
    const urls = [];
    if (tool?.image && !/clearbit\.com|ai-finder\.net|img\.logo\.dev/i.test(tool.image)) {
        urls.push(tool.image);
    }
    if (tool?.link) {
        try {
            const url = new URL(/^https?:\/\//i.test(tool.link) ? tool.link : 'https://' + tool.link);
            const domain = url.hostname.replace(/^www\./, '');
            if (domain.includes('.') && !/^\d+[.\d]+$/.test(domain)) {
                const params = new URLSearchParams({
                    token: key, size: '100', retina: 'true', format: 'png', theme: 'dark',
                });
                urls.push('https://img.logo.dev/' + domain + '?' + params);
                urls.push('https://' + url.hostname + '/favicon.ico');
            }
        } catch {
            // A legacy listing may have an incomplete URL.
        }
    }
    if (tool?.category?.icon) urls.push(tool.category.icon);
    return [...new Set(urls)];
}

function Logo({ urls, name, className }) {
    const [index, setIndex] = useState(0);
    if (!urls[index]) {
        return <span aria-hidden="true" className={className + ' inline-grid place-items-center bg-slate-700 text-blue-100 font-semibold'}>
            {name.trim().slice(0, 2).toUpperCase()}
        </span>;
    }
    return <img className={className} src={urls[index]} alt={name}
        referrerPolicy="strict-origin-when-cross-origin" onError={() => setIndex(index + 1)} />;
}

export default function ToolIcon({ tool, className }) {
    const urls = sources(tool);
    return <Logo key={urls.join('|')} urls={urls} name={tool?.name || 'AI'} className={className} />;
}
