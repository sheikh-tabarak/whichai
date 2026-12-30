import { useEffect, useState, useRef } from 'react';
import { FiChevronDown, FiSearch } from 'react-icons/fi';
import { searchCategories } from '@/lib/categoryCatalog.mjs';
import styles from './Discovery.module.css';

export default function CategoryPicker({ options, values, onChange }) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [index, setIndex] = useState(0);
    const input = useRef(null);

    const matches = searchCategories(options, query);
    const active = matches[index];

    useEffect(() => {
        input.current.setCustomValidity(values.length ? '' : 'Choose a category from the list.');
    }, [values.length]);

    useEffect(() => {
        if (open && active) document.getElementById('cat-' + active._id)?.scrollIntoView({ block: 'nearest' });
    }, [open, active, index]);

    function close() {
        setOpen(false);
        setQuery('');
        setIndex(0);
    }

    function choose(option) {
        onChange(values.includes(option._id)
            ? values.filter(id => id !== option._id)
            : [...values, option._id]);
        close();
    }

    function handleKey(event) {
        if (event.key === 'Escape') close();
        if (event.key === 'Enter' && open) {
            event.preventDefault();
            if (active) choose(active);
        }
        if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
            event.preventDefault();
            setOpen(true);
            const next = index + (event.key === 'ArrowDown' ? 1 : -1);
            setIndex(open && matches.length ? (next + matches.length) % matches.length : 0);
        }
    }

    return (
        <>
        <p className="text-sm text-slate-400">Choose one or more. The first is your primary category.</p>
        <div className={styles.tags}>
            {values.map((id, i) => {
                const name = options.find(c => c._id === id)?.name;
                return <button key={id} type="button" aria-label={'Remove ' + name}
                    onClick={() => onChange(values.filter(item => item !== id))}>
                    {i === 0 && 'Primary · '}{name} ×
                </button>;
            })}
        </div>
        <div className={styles.picker}>
            <FiSearch aria-hidden="true" />
            <input ref={input} id="tool-category" autoComplete="off" required={!values.length} role="combobox"
                aria-expanded={open} aria-controls="category-list" aria-autocomplete="list"
                aria-activedescendant={open && active ? 'cat-' + active._id : undefined}
                placeholder={values.length ? 'Add another category…' : 'Search categories…'}
                value={query}
                onClick={() => setOpen(true)} onFocus={() => setOpen(true)}
                onBlur={close} onKeyDown={handleKey}
                onChange={event => {
                    setOpen(true);
                    setQuery(event.target.value);
                    setIndex(0);

                }} />
            <FiChevronDown aria-hidden="true" />
            <div id="category-list" role="listbox" aria-multiselectable="true" aria-label="Categories" hidden={!open}>
                {matches.map((option, i) => (
                    <div key={option._id} role="option" id={'cat-' + option._id}
                        aria-selected={values.includes(option._id)} data-active={i === index}
                        onMouseDown={event => event.preventDefault()} onClick={() => choose(option)}>
                        {values.includes(option._id) && '✓ '}{option.name}
                    </div>
                ))}
                {!matches.length && <p role="status">No matches. Try a broader term.</p>}
            </div>
        </div>
        </>
    );
}
