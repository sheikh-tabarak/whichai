'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { FiSearch, FiPlus, FiMenu, FiX } from 'react-icons/fi';
import Brand from './Brand';
import styles from './SiteChrome.module.css';

const links = [['/', 'Home'], ['/tools', 'Explore tools'], ['/about', 'About'], ['/faq', 'FAQ']];

export default function Header() {
    const pathname = usePathname();
    const [open, setOpen] = useState(false);
    const toggle = useRef(null);
    useEffect(() => setOpen(false), [pathname]);

    return (
        <header className={styles.header} onKeyDown={event => {
            if (open && event.key === 'Escape') {
                setOpen(false);
                toggle.current.focus();
            }
        }} onBlur={event => {
            if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
        }}>
            <div className={styles.bar} onClick={e => {
                if (e.target.closest('a')) setOpen(false);
            }}>
                <Brand />
                <nav aria-label="Main" className={styles.desktop}>
                    {links.map(([href, name]) => (
                        <Link key={href} href={href} aria-current={pathname === href ? 'page' : undefined}>{name}</Link>
                    ))}
                </nav>
                <div className={styles.actions}>
                    <Link className={styles.search} href="/search" aria-label="Search tools"><FiSearch /> <span>Search</span></Link>
                    <Link href="/submit-a-new-tool" className={styles.cta}><FiPlus /> Submit tool</Link>
                    <button ref={toggle} className={styles.menu} aria-label={open ? 'Close menu' : 'Open menu'}
                        aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen(!open)}>
                        {open ? <FiX /> : <FiMenu />}
                    </button>
                </div>
                <nav id="mobile-nav" aria-label="Mobile" className={styles.mobile} hidden={!open}>
                    {[...links, ['/contact', 'Contact']].map(([href, name]) => (
                        <Link key={href} href={href} aria-current={pathname === href ? 'page' : undefined}>{name}</Link>
                    ))}
                </nav>
            </div>
        </header>
    );
}
