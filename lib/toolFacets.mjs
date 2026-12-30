const formats = ['Text', 'Images', 'Audio', 'Video', 'Code', 'Documents', 'Structured data', '3D'];

export const prices = ['Free', 'Freemium', 'Paid', 'Subscription', 'Usage-based', 'Contact sales'];

export const facets = {
    useCases: ['Use case', [
        'Writing', 'Research', 'Translation', 'Image generation', 'Graphic design',
        'Video creation', 'Audio & music', 'Transcription', 'Coding', 'App building',
        'Data analysis', 'Meetings', 'Workflow automation', 'Customer support',
        'Sales', 'Marketing & SEO', 'Education', 'Model development'
    ]],
    productTypes: ['Product type', ['AI assistant', 'Agent', 'Creative tool', 'Automation platform', 'AI model', 'Developer platform', 'Plugin']],
    platforms: ['Platform', ['Web', 'iOS', 'Android', 'macOS', 'Windows', 'Linux', 'Browser extension', 'API', 'CLI']],
    inputs: ['Accepts', formats],
    outputs: ['Produces', formats],
    deployment: ['Deployment', ['Cloud', 'Self-hosted', 'On-device']],
    integrations: ['Integrations', ['Slack', 'Google Workspace', 'Microsoft 365', 'GitHub', 'Notion', 'Zapier', 'Webhooks', 'MCP']],
    access: ['Access options', ['Free trial', 'No sign-up', 'Open source', 'Open weights', 'Bring your own key']],
};

export function validFacets(tool) {
    return Object.entries(facets).every(([key, [, options]]) => {
        const values = tool[key];
        return values === undefined || (Array.isArray(values) &&
            values.length <= options.length && new Set(values).size === values.length &&
            values.every(value => options.includes(value)));
    });
}
