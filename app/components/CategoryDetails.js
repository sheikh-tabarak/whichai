import Link from 'next/link';
import ToolCard from './ToolCard';

export default function CategoryDetails({ category, tools }) {
    return (
        <div className="mx-auto w-[92%] max-w-screen-xl pt-36 pb-24">
            <nav aria-label="Breadcrumb" className="flex flex-wrap gap-3 text-sm text-blue-300">
                <Link href="/">Home</Link> / <Link href="/tools">Tools</Link> /
                <span className="text-slate-300">{category.name}</span>
            </nav>
            <h1 className="mt-10 text-4xl md:text-6xl font-semibold tracking-tight text-white">{category.name}</h1>
            <p className="my-6 max-w-3xl leading-8 text-slate-300">
                {category.description || `Compare ${category.name} tools by task, price and platform.`}
            </p>
            <div className="flex items-center justify-between border-t border-slate-800 py-6">
                <h2 className="text-xl font-semibold">{tools.length} {tools.length === 1 ? 'tool' : 'tools'}</h2>
                <Link className="text-blue-300" href={{ pathname: '/tools', query: { category: category._id } }}>Refine results</Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {tools.map(tool => <ToolCard key={tool._id} tool={tool} />)}
            </div>
            {!tools.length && <p>No published tools in this category yet.</p>}
        </div>
    );
}
