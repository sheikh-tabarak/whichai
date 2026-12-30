import { useState } from 'react';
import { FiCheck, FiChevronDown, FiSearch, FiSliders } from 'react-icons/fi';
import { searchCategories } from '@/lib/categoryCatalog.mjs';
import { CategorySkeleton } from './Skeleton';
import styles from './Filters.module.css';

export default function DirectoryFilters({ groups, categories, active, label, update, reset, total }) {
    const [expanded, setExpanded] = useState(false);
    const [section, setSection] = useState(active[0]?.[0] || 'pricing');
    const [term, setTerm] = useState('');
    const heading = <><FiSliders aria-hidden="true" /> Filters {active.length > 0 && <span>{active.length}</span>}</>;

    function clear() {
        setTerm('');
        reset();
    }

    return (
        <aside className={styles.panel} aria-label="Filter tools">
            <div className={styles.header}>
                <h2>{heading}</h2>
                <button className={styles.toggle} aria-expanded={expanded} aria-controls="directory-options"
                    onClick={() => setExpanded(!expanded)}>{heading}<FiChevronDown /></button>
                <button className={styles.reset} disabled={!active.length && !term} onClick={clear}>Reset all</button>
            </div>
            <div id="directory-options" className={expanded ? styles.open : styles.closed}>
                {Object.entries(groups).map(([key, [title, values]]) => {
                    const selected = active.filter(([field]) => field === key).map(([, value]) => value);
                    const open = section === key;
                    const options = key === 'category' ? searchCategories(categories, term).map(c => c._id) : values;
                    return (
                        <div key={key} className={styles.group}>
                            <button className={styles.heading} aria-expanded={open} aria-controls={'filter-' + key}
                                onClick={() => setSection(open ? null : key)}>
                                {title}
                                {selected.length > 0 && <span>{selected.length}</span>}
                                <FiChevronDown aria-hidden="true" />
                            </button>
                            <div hidden={!open} id={'filter-' + key} className={styles.body}>
                                {key === 'category' && <label className={styles.find}>
                                    <FiSearch aria-hidden="true" />
                                    <input type="search" aria-label="Search categories" value={term}
                                        placeholder="Search categories" onChange={e => setTerm(e.target.value)} />
                                </label>}
                                <div className={styles.list} role="group" aria-label={title}>
                                    {options.map(value => (
                                        <label key={value}>
                                            <input type="checkbox" checked={selected.includes(value)} onChange={() => update(key, value)} />
                                            <FiCheck aria-hidden="true" />
                                            {label(key, value)}
                                        </label>
                                    ))}
                                    {key === 'category' && !categories.length ? <CategorySkeleton compact /> :
                                        !options.length && <p role="status">No matching categories</p>}
                                </div>
                            </div>
                        </div>
                    );
                })}
                <button className={styles.done} onClick={() => setExpanded(false)}>
                    {total == null ? 'View results' : `View ${total} ${total === 1 ? 'tool' : 'tools'}`}
                </button>
            </div>
        </aside>
    );
}
