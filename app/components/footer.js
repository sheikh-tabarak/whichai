import Link from 'next/link';
import { FiArrowUp, FiGithub, FiInstagram, FiLinkedin } from 'react-icons/fi';
import Brand from './Brand';
import styles from './SiteChrome.module.css';

const groups = [
    ['Discover', [['/', 'AI finder'], ['/tools', 'All tools'], ['/search', 'Search'], ['/about', 'About us']]],
    ['For creators', [['/submit-a-new-tool', 'Submit a tool'], ['/submission-guidelines', 'Listing guidelines'], ['/payments-and-refunds', 'Payments and refunds']]],
    ['Support', [['/faq', 'FAQs'], ['/contact', 'Contact us'], ['/privacy-policy', 'Privacy policy'], ['/terms-and-conditions', 'Terms and conditions']]],
];

export default function Footer() {
    return (
        <footer className={styles.footer}>
            <div className={styles.columns}>
                <div className={styles.identity}>
                    <Brand />
                    <p>Find AI tools for the way you work. Compare features, platforms and pricing in one place.</p>
                    <div className={styles.socials}>
                        <a href="https://github.com/sheikh-tabarak/whichai" aria-label="GitHub"><FiGithub /></a>
                        <a href="https://linkedin.com/in/sheikhtabarak" aria-label="LinkedIn"><FiLinkedin /></a>
                        <a href="https://instagram.com/sheikhtabarak.me" aria-label="Instagram"><FiInstagram /></a>
                    </div>
                </div>
                {groups.map(([title, links]) => (
                    <nav key={title} aria-label={title}>
                        <h2>{title}</h2>
                        {links.map(([href, label]) => <Link href={href} key={href}>{label}</Link>)}
                    </nav>
                ))}
            </div>
            <div className={styles.bottom}>
                <span>© {new Date().getFullYear()} Which AI</span>
                <span>Built by <a href="https://www.sheikhtabarak.me">Muhammad Tabarak</a> · <a href="https://app.sheikhtabarak.me">SMT Apps</a></span>
                <a href="#page-top">Back to top <FiArrowUp /></a>
            </div>
        </footer>
    );
}
