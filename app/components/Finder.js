'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { FiArrowRight, FiCornerDownLeft, FiVideo, FiEdit3, FiCode, FiRefreshCw, FiSearch } from 'react-icons/fi';
import { budgets, followUp } from '@/lib/finder.mjs';
import { Bone } from './Skeleton';
import styles from './Finder.module.css';

export default function Finder({ onPhase }) {
    const [task, setTask] = useState('');
    const [detail, setDetail] = useState(null);
    const [draft, setDraft] = useState('');
    const [budget, setBudget] = useState('');
    const [result, setResult] = useState(null);
    const [direct, setDirect] = useState(false);
    const pending = useRef(null);
    const input = useRef(null);

    const phase = budget && !result ? 'thinking' : result?.tools?.length ? 'found' : task || draft ? 'active' : 'idle';
    useEffect(() => { onPhase(phase); }, [phase, onPhase]);
    useEffect(() => () => pending.current?.abort(), []);

    function reset() {
        pending.current?.abort();
        setTask('');
        setDetail(null);
        setDraft('');
        setBudget('');
        setResult(null);
    }

    function answer(value) {
        if (!task) setTask(value);
        else setDetail(value);
        setDraft('');
    }

    async function recommend(choice) {
        pending.current?.abort();
        const controller = new AbortController();
        pending.current = controller;
        setBudget(choice);
        setResult(null);
        try {
            const response = await fetch('/api/finder', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ task, detail, budget: choice }),
                signal: controller.signal,
            });
            if (!response.ok) throw new Error();
            const data = await response.json();
            if (!controller.signal.aborted) setResult(data);
        } catch {
            if (!controller.signal.aborted) setResult({ error: true });
        }
    }

    const examples = { 'Edit a video': <FiVideo />, 'Write a blog post': <FiEdit3 />, 'Build a website': <FiCode /> };
    return (
        <div className={styles.finder}>
            {task && <div className={styles.conversation}>
                <div className={styles.top}>
                    <strong>Tool finder</strong>
                    <button onClick={reset}><FiRefreshCw /> Start over</button>
                </div>
                <p className={styles.reply}>{task}</p>
                <div aria-live="polite">
                    <p>What would you like to do specifically?</p>
                    {detail !== null && <>
                        <p className={styles.reply}>{detail || 'Keep it broad'}</p>
                        <p>What’s your budget?</p>
                        <div className={styles.choices}>
                            {Object.entries(budgets).map(([id, title]) => (
                                <button key={id} aria-pressed={budget === id} onClick={() => recommend(id)}>{title}</button>
                            ))}
                        </div>
                    </>}
                </div>
            </div>}
            {detail === null && <>
                <form className={styles.form} role="search" action="/search" onSubmit={e => {
                    if (direct && draft.trim()) return;
                    e.preventDefault();
                    if (draft.trim()) answer(draft.trim());
                }}>
                    <FiSearch aria-hidden="true" />
                    <input ref={input} name="search" required maxLength={task ? 200 : 350} value={draft}
                        onChange={e => setDraft(e.target.value)} autoComplete="off"
                        aria-label={task ? 'Describe your specific task' : direct ? 'Search tools' : 'What do you want to do?'}
                        placeholder={task ? 'Type your answer…' : direct ? 'Search by name or keyword' : 'What do you need help with?'} />
                    <button>{direct ? 'Search' : task ? 'Next' : 'Find tools'} <FiArrowRight /></button>
                </form>
                {!direct && <div className={styles.choices}>
                    {(task ? followUp(task) : Object.keys(examples)).map(item => <button key={item} onClick={() => answer(item)}>{!task && examples[item]}{item}</button>)}
                    {task && <button onClick={() => answer('')}>Skip</button>}
                </div>}
                {!task && <button className={styles.switch} onClick={() => { setDirect(!direct); input.current?.focus(); }}>
                    <FiCornerDownLeft /> {direct ? 'Ask the tool finder' : 'Search by keyword instead'}
                </button>}
            </>}
            {task && !budget && <p className={styles.note}>Your answers may be sent to Google Gemini to improve matches. Search links may contain your answers. Leave out sensitive information. <Link href="/privacy-policy" className="underline">Privacy policy</Link></p>}
            {budget && <div className={styles.results} aria-live="polite">
                {!result ? <>
                    <p role="status">Finding matches…</p>
                    {[1,2,3].map(i => <Bone key={i} className="h-20 mt-3" />)}
                </> : result.error ? <p>Search failed. <button onClick={() => recommend(budget)}>Try again</button></p> : <>
                    <p className={styles.note}>{result.assisted ? 'Gemini-assisted search' : 'Directory search'}{result.fallback && ' · Sample listings'}</p>
                    <h2>{result.tools.length ? 'Tools for your task' : 'No matching tools found'}</h2>
                    {!result.tools.length && <p>Try another budget or start over with a different task.</p>}
                    {result.tools.map(tool => <Link className={styles.match} key={tool.slug} href={'/tool/' + tool.slug}>
                        <strong>{tool.name}</strong><span>{tool.pricing}</span><FiArrowRight />
                        <p>{tool.description}</p>
                    </Link>)}
                    <Link className={styles.switch} href={result.browseUrl}>Browse all tools <FiArrowRight /></Link>
                </>}
            </div>}
        </div>
    );
}
