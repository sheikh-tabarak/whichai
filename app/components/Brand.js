import Link from 'next/link';
import Image from 'next/image';
import styles from './SiteChrome.module.css';

export default function Brand() {
    return (
        <Link className={styles.brand} href="/" aria-label="Which AI home">
            <Image src="/favicon.svg" alt="" width={34} height={34} priority />
            <span>Which <b>AI</b></span>
        </Link>
    );
}
