'use client';

import Link from 'next/link';
import { FiArrowUpRight, FiImage } from 'react-icons/fi';
import ToolIcon from './ToolIcon';

export default function ToolCard({ tool, preview = false }) {
    const field = ['useCases', 'productTypes', 'platforms', 'integrations', 'deployment', 'access', 'inputs', 'outputs']
        .find(key => tool?.[key]?.length);
    const highlights = field ? tool[field] : [];
    const prefix = field === 'inputs' ? 'Accepts ' : field === 'outputs' ? 'Produces ' : '';
    const Wrapper = preview ? 'div' : Link;
    const props = preview ? {} : { href: '/tool/' + (tool.slug || tool._id) };
    return (
        <Wrapper {...props} className={`group flex flex-col min-w-0 w-full rounded-2xl border border-slate-800 bg-slate-900 p-6 ${preview ? '' : 'hover:border-blue-400 hover:bg-slate-800 transition-colors focus-visible:outline-blue-300'}`}>
            <div className="flex items-center gap-4">
                {preview && !tool?.link && !tool?.image ? <FiImage size={40} /> : <ToolIcon tool={tool} className="w-12 h-12 rounded-xl object-cover shrink-0" />}
                <div className="min-w-0 flex-1">
                    <h3 className="text-white font-semibold text-xl tracking-tight break-words">{tool?.name || 'Untitled tool'}</h3>
                    <p className="text-blue-300 text-sm break-words">{tool?.category?.name}</p>
                </div>
                {!preview && <FiArrowUpRight className="text-slate-400 group-hover:text-white shrink-0" size={21} />}
            </div>
            <p className="my-5 text-slate-300 text-sm leading-6 line-clamp-3 break-words">{tool?.description}</p>
            {highlights.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 mb-5 text-xs" aria-label="How to use this tool">
                    {highlights.slice(0, 2).map(item => (
                        <span key={item} className="rounded-md bg-blue-400/10 text-blue-200 px-2 py-1">{prefix}{item}</span>
                    ))}
                    {highlights.length > 2 && <span className="text-slate-400">+{highlights.length - 2} more</span>}
                </div>
            )}
            <div className="mt-auto pt-4 border-t border-slate-700 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-400">
                <span className="font-medium text-white">{tool?.pricing || 'Pricing unknown'}</span>
                {tool?.tags?.slice(0, 3).map((tag, i) => <span className="truncate" key={i}>{tag}</span>)}
                {tool?.tags?.length > 3 && <span>+{tool.tags.length - 3}</span>}
            </div>
        </Wrapper>
    );
}
