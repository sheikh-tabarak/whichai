import styles from './Discovery.module.css';

export function Bone({ className = '' }) {
    return <span aria-hidden="true" className={`block rounded-md bg-slate-700/60 motion-safe:animate-pulse ${className}`} />;
}

export function ToolSkeleton() {
    return (
        <div aria-hidden="true" className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
            <div className="flex items-center gap-4">
                <Bone className="h-12 w-12 rounded-xl" />
                <div className="flex-1 space-y-2">
                    <Bone className="h-5 w-3/4" />
                    <Bone className="h-3 w-1/2" />
                </div>
            </div>
            <div className="my-5 space-y-3 py-1">
                <Bone className="h-3 w-full" />
                <Bone className="h-3 w-11/12" />
                <Bone className="h-3 w-2/3" />
            </div>
            <div className="flex gap-4 border-t border-slate-700 pt-4">
                <Bone className="h-4 w-1/4" />
                <Bone className="h-4 w-2/5" />
            </div>
        </div>
    );
}

export function ToolSkeletons({ count = 6 }) {
    return Array.from({ length: count }, (_, i) => <ToolSkeleton key={i} />);
}

export function CategorySkeleton({ compact = false }) {
    return (
        <div role="status" aria-label="Loading categories"
            className={compact ? 'space-y-5 py-3 px-2' : 'flex flex-wrap gap-5 py-3'}>
            {['w-28', 'w-40', 'w-32', 'w-36', 'w-24'].map(width => (
                <div key={width} className="flex items-center gap-3">
                    {compact && <Bone className="w-4 h-4" />}
                    <Bone className={'h-3 ' + width} />
                </div>
            ))}
        </div>
    );
}

export function DirectorySkeleton() {
    return (
        <div className={styles.directory} role="status" aria-label="Loading directory">
            <Bone className="h-14 w-80 max-w-full" />
            <Bone className="mt-6 mb-8 h-14 rounded-xl" />
            <div className={styles.layout}>
                <div className="rounded-2xl bg-slate-900 p-5">
                    <Bone className="w-28 h-5" />
                    <div className="hidden min-[851px]:block mt-8"><CategorySkeleton compact /></div>
                </div>
                <div>
                    <Bone className="h-5 w-24 my-4" />
                    <div className={styles.grid}><ToolSkeletons /></div>
                </div>
            </div>
        </div>
    );
}
