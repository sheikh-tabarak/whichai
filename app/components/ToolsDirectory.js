'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import axios from 'axios';
import { FiSearch, FiX } from 'react-icons/fi';
import { categoryOptions } from '@/lib/categoryCatalog.mjs';
import { facets, prices } from '@/lib/toolFacets.mjs';
import { Bone, DirectorySkeleton, ToolSkeletons } from './Skeleton';
import DirectoryFilters from './DirectoryFilters';
import ToolCard from './ToolCard';
import styles from './Discovery.module.css';

function update(key, value, replace = false) {
    const next = new URLSearchParams(key && key !== 'reset' ? window.location.search : '');
    next.delete('page');
    if (key === 'search' || key === 'detail') {
        next.delete('related');
        next.delete('detail');
        if (key === 'search') next.delete('finder');
    }
    if (key === 'reset') {
        if (value) next.set('search', value);
    } else if (key === 'page' || key === 'search') {
        if (value) next.set(key, value);
        else next.delete(key);
    } else if (key && key !== 'detail') {
        if (next.getAll(key).includes(value)) next.delete(key, value);
        else next.append(key, value);
    }
    const target = window.location.pathname + (next.size ? '?' + next : '');
    window.history[replace ? 'replaceState' : 'pushState'](null, '', target);
    if (key === 'page') window.scrollTo(0, 0);
}

function Directory() {
    const params = useSearchParams();
    const [categories, setCategories] = useState([]);

    const [result, setResult] = useState({});
    const [attempt, retry] = useState(0);
    const search = params.get('search') || '';
    const [draft, setDraft] = useState(search);
    const page = Math.max(1, parseInt(params.get('page'), 10) || 1);
    const query = params.toString();

    useEffect(() => {
        axios.get('/api/categories').then(({ data }) => setCategories(categoryOptions(data))).catch(() => setCategories(categoryOptions([])));
    }, [attempt]);

    useEffect(() => setDraft(search), [search]);
    useEffect(() => {
        if (draft === search) return;
        const timer = setTimeout(() => update('search', draft, true), 350);
        return () => clearTimeout(timer);
    }, [draft, search]);

    useEffect(() => {
        const controller = new AbortController();
        const request = new URLSearchParams(query);
        request.set('limit', '24');
        request.set('page', String(page));
        setResult({});
        axios.get('/api/aitool?' + request, { signal: controller.signal })
            .then(({ data }) => {
                if (!controller.signal.aborted) setResult(data);
            })
            .catch(() => {
                if (!controller.signal.aborted) setResult({ error: true });
            });
        return () => controller.abort();
    }, [query, page, attempt]);

    function reset() {
        setDraft('');
        update();
    }

    const groups = {
        category: ['Category', categories.map(c => c._id)],
        pricing: ['Pricing', prices],
        ...facets,
    };
    const label = (key, value) => key === 'category' ? categories.find(c => c._id === value)?.name || 'Category' : value;
    const active = Array.from(params).filter(([key]) => Object.hasOwn(groups, key));
    const { tools, pagination, error } = result;
    const loading = !error && !tools;

    return (
        <div className={styles.directory}>
            <h1>Explore AI tools</h1>
            <label className={styles.search}>
                <FiSearch aria-hidden="true" />
                <input type="search" value={draft} onChange={e => setDraft(e.target.value)}
                    aria-label="Search AI tools" placeholder="Search tools, tasks, or integrations" />
            </label>
            <div className={styles.layout}>
                <DirectoryFilters groups={groups} categories={categories} active={active} label={label}
                    update={update} reset={() => update('reset', draft)} total={pagination?.total} />
                <section className="min-w-0">
                    <div className={styles.resultsBar}>
                        <div className={styles.tags}>
                            {params.get('finder') === '1' && params.get('detail') && (
                                <button aria-label="Remove task refinement" onClick={() => update('detail')}>
                                    {params.get('detail')} <FiX />
                                </button>
                            )}
                            {active.map(([key, value]) => (
                                <button aria-label={'Remove ' + label(key, value)} key={key + value} onClick={() => update(key, value)}>
                                    {groups[key][0]} · {label(key, value)} <FiX />
                                </button>
                            ))}
                        </div>
                        <p role="status" className={styles.count}>
                            {error ? 'Couldn’t load results.' : loading ? <><span className="sr-only">Searching…</span><Bone className="w-20 h-4" /></> :
                                `${pagination.total} ${pagination.isFallback ? 'sample ' : ''}${pagination.total === 1 ? 'tool' : 'tools'}`}
                        </p>
                    </div>
                    {error && <button onClick={() => retry(attempt + 1)}>Try again</button>}
                    {tools?.length === 0 && <p>Try fewer filters or <button className="text-blue-300 underline" onClick={reset}>clear your search</button>.</p>}
                    <div className={styles.grid} aria-busy={loading}>
                        {loading ? <ToolSkeletons /> : tools?.map(tool => <ToolCard key={tool._id} tool={tool} />)}
                    </div>
                    {!loading && !error && (page > 1 || pagination?.hasMore) && (
                        <nav className={styles.pager} aria-label="Result pages">
                            <button disabled={page === 1} onClick={() => update('page', page - 1)}>Previous</button>
                            Page {page}
                            <button disabled={!pagination?.hasMore} onClick={() => update('page', page + 1)}>Next</button>
                        </nav>
                    )}
                </section>
            </div>
        </div>
    );
}

export default function ToolsDirectory() {
    return <Suspense fallback={<DirectorySkeleton />}><Directory /></Suspense>;
}
