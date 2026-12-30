'use client';

import { useEffect, useState } from 'react';
import axios from 'axios';

function useCollection(url, field) {
    const [attempt, setAttempt] = useState(0);
    const [state, setState] = useState({ items: [], loading: true });

    useEffect(() => {
        const controller = new AbortController();
        setState({ items: [], loading: true });
        axios.get(url, { signal: controller.signal, timeout: 15000 })
            .then(({ data }) => {
                const items = field ? data?.[field] : data;
                if (!Array.isArray(items)) throw new Error('Invalid directory response');
                if (!controller.signal.aborted) {
                    setState({ items, fallback: data.pagination?.isFallback });
                }
            })
            .catch(() => {
                if (!controller.signal.aborted) setState({ items: [], error: true });
            });
        return () => controller.abort();
    }, [url, field, attempt]);

    return { ...state, retry: () => setAttempt(n => n + 1) };
}

export default function useDirectory() {
    const categories = useCollection('/api/categories');
    const tools = useCollection('/api/aitool?limit=12', 'tools');
    return { categories, tools };
}
