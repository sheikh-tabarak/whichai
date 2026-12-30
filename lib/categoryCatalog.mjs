// Stable IDs allow a new category to be selected before its first submission.
// Never renumber an entry. Existing database records take precedence.
const topics = [
    [1, 'AI Agents & Multi-Agent Systems', 'autonomous assistants orchestration agentic'],
    [2, 'Coding & Developer Tools', 'programming debugging code review IDE copilot'],
    [3, 'App & Website Builders', 'no-code low-code vibe coding web design'],
    [4, 'Image Generation & Illustration', 'text to image art drawing photos'],
    [5, 'Video Generation & Avatars', 'text to video animation talking head'],
    [6, 'Music & Audio Production', 'sound songs podcast mastering'],
    [7, 'Voice Generation & Dubbing', 'text to speech TTS cloning narration'],
    [8, '3D Modeling & Spatial Design', 'CAD architecture rendering assets'],
    [9, 'Graphic Design & Branding', 'logo UI UX mockups'],
    [10, 'Research & AI Search', 'citations papers literature discovery'],
    [11, 'Document Processing & OCR', 'PDF extraction scanning parsing'],
    [12, 'Knowledge Management & RAG', 'retrieval enterprise search knowledge base'],
    [13, 'Translation & Localization', 'multilingual languages subtitles'],
    [14, 'Meeting Notes & Transcription', 'minutes summaries speech to text'],
    [15, 'Presentations & Slides', 'pitch deck powerpoint'],
    [16, 'Productivity & Scheduling', 'calendar tasks planning time management'],
    [17, 'Workflow Automation & Integrations', 'connectors no-code triggers'],
    [18, 'Customer Support & Service', 'helpdesk tickets contact center'],
    [19, 'Sales & Lead Generation', 'CRM prospecting outreach'],
    [20, 'SEO & Content Optimization', 'keyword ranking search optimization'],
    [21, 'Social Media Management', 'posts scheduling influencers'],
    [22, 'E-commerce & Retail', 'shopping store product listings'],
    [23, 'Recruiting & HR', 'hiring human resources talent'],
    [24, 'Careers & Job Search', 'resume CV interviews'],
    [25, 'Legal & Contract Analysis', 'law compliance review'],
    [26, 'AI Models & Inference APIs', 'LLM hosting foundation models'],
    [27, 'Model Training & Fine-Tuning', 'datasets synthetic data labeling'],
    [28, 'AI Evaluation & Monitoring', 'LLMOps observability benchmarks testing'],
    [29, 'Robotics & Computer Vision', 'object detection industrial automation'],
    [30, 'Email & Inbox Management', 'replies mail assistant'],
];

export const catalog = topics.map(([id, name, keywords]) => ({
    _id: '67ac000000000000' + String(id).padStart(8, '0'),
    name, keywords,
    slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
}));

export function categoryOptions(existing) {
    const options = [...existing];
    for (const topic of catalog) {
        const index = options.findIndex(c => c._id === topic._id || c.slug === topic.slug ||
            c.name.trim().toLowerCase() === topic.name.toLowerCase());
        if (index < 0) options.push(topic);
        else options[index] = { ...options[index], keywords: topic.keywords };
    }
    return options.sort((a, b) => a.name.localeCompare(b.name));
}

export function searchCategories(options, text) {
    const words = text.toLowerCase().trim().split(/\s+/);
    return options.filter(({ name, keywords = '' }) => {
        const terms = (name + ' ' + keywords).toLowerCase();
        return words.every(word => terms.includes(word));
    });
}
