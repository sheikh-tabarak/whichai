import Link from 'next/link';
import { FiArrowRight, FiArrowUpRight, FiCompass, FiLayers, FiPlus, FiSliders, FiUploadCloud } from 'react-icons/fi';
import { feeNotice, reviewNotice } from '@/lib/sitePages.mjs';
import styles from './HomeHelp.module.css';

const questions = [
    {
        title: 'How does the AI finder choose tools?',
        icon: FiCompass,
        answer: 'It compares your task and follow-up answer with the features and descriptions of approved tools. Your budget narrows the results. Choose “Browse all tools” to see more matches with the same filters.',
    },
    {
        title: 'How do I find free tools?',
        icon: FiSliders,
        answer: 'Select Free under Pricing. Include Freemium if you’re happy to use a limited free plan.',
        link: ['/tools?pricing=Free', 'Browse free tools'],
    },
    {
        title: 'How are listings reviewed?',
        icon: FiLayers,
        answer: 'We check submissions for a working website, a clear use case and accurate product details. Automated checks flag spam and prohibited content for review.',
        link: ['/submission-guidelines', 'Read the listing guidelines'],
    },
    {
        title: 'How do I list my tool?',
        icon: FiUploadCloud,
        answer: 'Submit your website, categories, pricing and a short description. ' + reviewNotice + ' ' + feeNotice,
        link: ['/payments-and-refunds', 'Payment policy'],
    },
];

function Ribbon() {
    return (
        <svg className={styles.ribbon} viewBox="0 0 650 320" fill="none" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
            <defs>
                <linearGradient id="thread" x1="0%" x2="100%" y1="0%" y2="20%">
                    <stop stopColor="#68deff" stopOpacity="0" />
                    <stop offset=".34" stopColor="#7cdfff" />
                    <stop offset=".62" stopColor="#6f8bff" />
                    <stop offset="1" stopColor="#dda5ff" />
                </linearGradient>
            </defs>
            <g stroke="url(#thread)" strokeWidth="1.25">
                {Array.from({ length: 64 }, (_, i) => (
                    <path key={i} opacity={.44 + .32 * Math.cos(i / 9)}
                        d={`M-20 ${230+i*2} C180 ${200-i*3} 184 ${-170+i*8} 358 ${90+i*2.7} S580 ${380-i*9} 710 ${-120+i*4}`} />
                ))}
            </g>
        </svg>
    );
}

export default function HomeHelp() {
    return <>
        <section className={styles.faq} aria-labelledby="home-faq">
            <div className={styles.intro}>
                <h2 id="home-faq">Frequently asked <span>questions</span></h2>
                <Link href="/faq">View all FAQs <FiArrowRight /></Link>
            </div>
            <div className={styles.questions}>
                {questions.map(({ title, icon: Icon, answer, link }, index) => (
                    <details key={title} name="home-questions" open={index === 0}>
                        <summary><Icon aria-hidden="true" />{title}<FiPlus aria-hidden="true" /></summary>
                        <div className={styles.answer}>
                            <p>{answer}</p>
                            {link && <Link href={link[0]}>{link[1]} <FiArrowUpRight /></Link>}
                        </div>
                    </details>
                ))}
            </div>
        </section>
        <section className={styles.banner} aria-labelledby="creator-title">
            <Ribbon />
            <h2 id="creator-title">Built an AI tool?</h2>
            <p>Help people discover what your tool can do.</p>
            <Link href="/submit-a-new-tool">Submit your tool <FiArrowRight /></Link>
        </section>
    </>;
}
