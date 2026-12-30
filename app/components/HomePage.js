'use client';

import Link from 'next/link';
import { useState } from 'react';
import { FiArrowRight, FiChevronDown } from 'react-icons/fi';
import useDirectory from './useDirectory';
import { CategorySkeleton, ToolSkeletons } from './Skeleton';
import HomeHelp from './HomeHelp';
import FinderOrb from './FinderOrb';
import Finder from './Finder';
import ToolCard from './ToolCard';
import styles from './HomePage.module.css';

function Categories({ collection }) {
    const [expanded, setExpanded] = useState(false);
    const { items, loading, error, retry } = collection;
    if (error) return <button className={styles.retry} onClick={retry}>Reload categories</button>;
    if (loading) return <CategorySkeleton />;
    if (!items.length) return null;
    return (
        <nav aria-label="Browse by category" className={styles.categories}>
            {(expanded ? items : items.slice(0, 5)).map(cat => (
                <Link key={cat.slug || cat._id} href={'/category/' + (cat.slug || cat._id)}>{cat.name}</Link>
            ))}
            {items.length > 5 && (
                <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
                    {expanded ? 'Show fewer' : 'All categories'} <FiChevronDown />
                </button>
            )}
        </nav>
    );
}

export default function HomePage() {
    const [phase, setPhase] = useState('idle');
    const { categories, tools } = useDirectory();
    return (
        <div className={styles.page}>
            <section className={styles.hero}>
                <FinderOrb phase={phase} />
                <div className={styles.intro}>
                    <h1>Ask AI to find<br /><em>the right AI tool.</em></h1>
                    <p>Describe your task, answer two quick questions and get a shortlist that fits your budget.</p>
                </div>
                <Finder onPhase={setPhase} />
            </section>
            <Categories collection={categories} />
            <section aria-labelledby="tools-heading">
                <div className={styles.heading}>
                    <h2 id="tools-heading">{tools.fallback ? 'Sample tools' : 'Explore AI tools'}</h2>
                    <Link href="/tools">View all tools <FiArrowRight /></Link>
                </div>
                {tools.loading ? <div className={styles.grid} role="status" aria-label="Loading tools">
                    <ToolSkeletons />
                </div> : tools.error ? <p role="alert">Tools couldn’t load. <button className={styles.retry} onClick={tools.retry}>Try again</button></p>
                    : tools.items.length ? <div className={styles.grid}>
                        {tools.items.map(tool => <ToolCard key={tool._id || tool.slug} tool={tool} />)}
                    </div> : <p>No tools available yet.</p>}
            </section>
            <HomeHelp />
        </div>
    );
}
