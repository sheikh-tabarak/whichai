import { Bone } from '@/app/components/Skeleton';
import styles from '@/app/components/ToolDetails.module.css';

export default function Loading() {
    return (
        <div className={styles.page} role="status" aria-label="Loading tool details">
            <Bone className="h-5 w-48" />
            <div className={styles.hero}>
                <Bone className={styles.logo} />
                <div className="space-y-3">
                    <Bone className="h-10 w-3/4" />
                    <Bone className="h-4 w-1/2" />
                </div>
                <div className={styles.actions}><Bone className="h-12 w-64 max-w-full" /></div>
                <div className={styles.summary}><Bone className="h-6 w-full" /></div>
            </div>
            <div className={styles.layout}>
                <div className={styles.specs}>
                    <Bone className="h-5 w-28" />
                    <div className="space-y-6 mt-6">
                        {['w-full','w-2/3','w-4/5','w-1/2'].map(w => <Bone key={w} className={'h-4 ' + w} />)}
                    </div>
                </div>
                <div className={styles.content}>
                    <div className="space-y-5">
                        <Bone className="h-7 w-2/5" />
                        <Bone className="h-4 w-full" />
                        <Bone className="h-4 w-11/12" />
                        <Bone className="h-4 w-3/4" />
                    </div>
                </div>
            </div>
        </div>
    );
}
