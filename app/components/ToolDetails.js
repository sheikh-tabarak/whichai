'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { FiArrowUpRight, FiCheck, FiCheckCircle, FiChevronRight, FiCopy, FiMinus, FiShare2, FiX } from 'react-icons/fi';
import { facets } from '@/lib/toolFacets.mjs';
import ToolIcon from './ToolIcon';
import styles from './ToolDetails.module.css';

function Share({ name }) {
    const dialog = useRef(null);
    const [url, setUrl] = useState('');
    const [message, setMessage] = useState('');
    const encoded = encodeURIComponent(url);
    const text = encodeURIComponent(name + ' on Which AI');
    const links = {
        WhatsApp: 'https://wa.me/?text=' + text + '%20' + encoded,
        LinkedIn: 'https://www.linkedin.com/sharing/share-offsite/?url=' + encoded,
        X: 'https://twitter.com/intent/tweet?text=' + text + '&url=' + encoded,
        Facebook: 'https://www.facebook.com/sharer/sharer.php?u=' + encoded,
    };

    async function copy() {
        try {
            await navigator.clipboard.writeText(url);
            setMessage('Link copied');
        } catch {
            setMessage('Select the link above to copy it manually.');
        }
    }

    return <>
        <button className={styles.share} onClick={() => {
            setUrl(window.location.href);
            setMessage('');
            dialog.current.showModal();
        }}><FiShare2 /> Share</button>
        <dialog ref={dialog} className={styles.dialog} aria-labelledby="share-title">
            <div className={styles.row}>
                <h2 id="share-title">Share {name}</h2>
                <button aria-label="Close" onClick={() => dialog.current.close()}><FiX /></button>
            </div>
            <input aria-label="Tool link" value={url} readOnly onFocus={e => e.target.select()} />
            <button className={styles.visit} onClick={copy}><FiCopy /> Copy link</button>
            <p role="status">{message}</p>
            <div className={styles.links}>
                {Object.entries(links).map(([title, href]) => <a key={title} href={href} target="_blank" rel="noopener noreferrer">{title}</a>)}
            </div>
        </dialog>
    </>;
}

function Choices({ field, values }) {
    return <div className={styles.links}>
        {values.map(value => <Link key={value} href={{ pathname: '/tools', query: { [field]: value } }}>{value}</Link>)}
    </div>;
}

function ItemList({ title, items, negative }) {
    if (!items?.length) return null;
    return <section>
        <h2>{title}</h2>
        <ul className={styles.list}>
            {items.map((item, i) => <li key={i}>{negative ? <FiMinus /> : <FiCheck />}<span>{item}</span></li>)}
        </ul>
    </section>;
}

function website(link) {
    if (!link?.trim()) return null;
    try {
        const url = new URL(/^[a-z][\w+.-]*:/i.test(link) ? link : 'https://' + link);
        return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
    } catch {
        return null;
    }
}

export default function ToolDetails({ tool }) {
    const categories = [tool.category, ...(tool.additionalCategories || [])]
        .filter((c, i, all) => c?.name && all.findIndex(other => other?._id === c._id) === i);
    const details = Object.entries(facets).filter(([key]) => key !== 'useCases' && tool[key]?.length);
    const url = website(tool.link);
    const date = new Date(tool.publishedAt || tool.dataCreated || NaN);
    const overview = tool.longDescription?.trim();
    const hasOverview = overview && overview !== tool.description?.trim();

    return (
        <article className={styles.page}>
            <nav aria-label="Breadcrumb" className={styles.crumbs}>
                <Link href="/">Home</Link><FiChevronRight /><Link href="/tools">Tools</Link><FiChevronRight />
                <span aria-current="page">{tool.name}</span>
            </nav>
            <header className={styles.hero}>
                <ToolIcon tool={tool} className={styles.logo} />
                <div className={styles.title}>
                    <h1>{tool.name}</h1>
                    <div className={styles.meta}>
                        {tool.isVerified && <span><FiCheckCircle /> Verified</span>}
                        {tool.pricing && <span>{tool.pricing}</span>}
                        {url && <span>{new URL(url).hostname.replace(/^www\./, '')}</span>}
                    </div>
                </div>
                <div className={styles.actions}>
                    {url && <a href={url} target="_blank" rel="noopener noreferrer" className={styles.visit}>Visit website <FiArrowUpRight /></a>}
                    <Share name={tool.name} />
                </div>
                {tool.description && <p className={styles.summary}>{tool.description}</p>}
            </header>
            <div className={styles.layout}>
                <aside className={styles.specs}>
                    {categories.length > 0 && <section>
                        <h2>Categories</h2>
                        {categories.map(category => (
                            <Link className={styles.category} key={category._id}
                                href={{ pathname: '/tools', query: { category: category._id } }}>
                                {category.name}
                                {category._id === tool.category?._id && <small>Primary</small>}
                                <FiChevronRight />
                            </Link>
                        ))}
                    </section>}
                    {details.length > 0 && <section>
                        <h2>Tool details</h2>
                        <dl>{details.map(([key, [title]]) => (
                            <div className={styles.property} key={key}>
                                <dt>{title}</dt>
                                <dd><Choices field={key} values={tool[key]} /></dd>
                            </div>
                        ))}</dl>
                    </section>}
                    <div className={styles.credit}>
                        {Number.isFinite(date.getTime()) && <p>Listed {date.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</p>}
                        {tool.posted_by && <p>Submitted by {tool.posted_by}</p>}
                    </div>
                </aside>
                <div className={styles.content}>
                    {!!tool.useCases?.length && <section>
                        <h2>What you can do with {tool.name}</h2>
                        <Choices field="useCases" values={tool.useCases} />
                    </section>}
                    {hasOverview && <section><h2>Overview</h2><p className={styles.overview}>{overview}</p></section>}
                    <ItemList title="Key features" items={tool.features} />
                    {(!!tool.pros?.length || !!tool.cons?.length) && <div className={styles.tradeoffs}>
                        <ItemList title="Strengths" items={tool.pros} />
                        <ItemList title="Limitations" items={tool.cons} negative />
                    </div>}
                    {!!tool.tags?.length && <section>
                        <h2>Related searches</h2>
                        <Choices field="search" values={tool.tags} />
                    </section>}
                </div>
            </div>
        </article>
    );
}
