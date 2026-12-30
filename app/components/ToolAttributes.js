import { facets } from '@/lib/toolFacets.mjs';
import styles from './Discovery.module.css';

export default function ToolAttributes({ tool, setTool }) {
    function toggle(key, value, checked) {
        setTool(previous => {
            const current = previous[key] || [];
            return { ...previous, [key]: checked ? [...current, value] : current.filter(v => v !== value) };
        });
    }

    return (
        <section className={styles.attributes}>
            <h2>How people can use your tool</h2>
            <p>Select all that apply today. These choices help people find your tool in search. Leave anything uncertain blank.</p>
            {Object.entries(facets).map(([key, [label, options]]) => (
                <details key={key} open={['useCases', 'productTypes', 'platforms'].includes(key)}>
                    <summary>{label} <small>{tool[key]?.join(', ') || 'Optional'}</small></summary>
                    <div className={styles.options}>
                        {options.map(option => (
                            <label key={option}>
                                <input type="checkbox" checked={tool[key]?.includes(option) || false}
                                    onChange={event => toggle(key, option, event.target.checked)} />
                                {option}
                            </label>
                        ))}
                    </div>
                </details>
            ))}
        </section>
    );
}
