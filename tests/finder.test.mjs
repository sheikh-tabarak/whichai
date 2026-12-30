import test from 'node:test';
import assert from 'node:assert/strict';
import { rankTools, followUp } from '../lib/finder.mjs';
import { interpretTask } from '../lib/geminiFinder.mjs';

const tool = { status: 'approved', slug: 'editor', name: 'Editor', pricing: 'Free', description: 'Video editing for social media' };
const query = { task: 'Edit a video', detail: 'Edit existing footage', budget: 'free' };

test('recommendations respect publication status, budget and public fields', () => {
    const results = rankTools([{ ...tool, posted_by_email: 'private' }, { ...tool, status: 'pending' },
        { ...tool, pricing: 'Paid' }, { ...tool, pricing: 'Freemium' }], query);
    assert.equal(results.length, 1);
    assert.ok(!Object.hasOwn(results[0], 'posted_by_email'));
    assert.ok(followUp(query.task).includes(query.detail));
});

test('irrelevant descriptions do not qualify as website builders', () => {
    const tools = [{ ...tool, description: 'Pull receipts from websites' }, { ...tool, name: 'Sitekick', description: 'Landing page builder' }];
    assert.deepEqual(rankTools(tools, { ...query, task: 'Build a website', detail: '' }).map(t => t.name), ['Sitekick']);
});

test('Gemini supplies related terms only, never listings', async t => {
    assert.deepEqual(await interpretTask('test', '', ''), []);
    t.mock.method(globalThis, 'fetch', async (url, options) => {
        assert.ok(!url.includes('test-key'));
        assert.equal(options.headers['x-goog-api-key'], 'test-key');
        return Response.json({ candidates: [{ content: { parts: [{ text: '["video", 123, "invented tool"]' }] } }] });
    });
    const terms = await interpretTask('shorts', '', 'test-key');
    assert.deepEqual(terms, ['video', 'invented tool']);
    const results = rankTools([tool], { ...query, task: 'shorts', detail: '' }, terms);
    assert.deepEqual(results.map(item => item.slug), ['editor']);
});

test('no irrelevant results when no terms match', () => {
    assert.deepEqual(rankTools([tool], { ...query, task: 'astrophysics' }), []);
});

import { finderUrl, finderRanking } from '../lib/finder.mjs';
import { directoryFilter } from '../lib/directoryFilter.mjs';

test('browse link preserves answers, prices and expansion and returns all ranked matches', () => {
    const answers = { task: 'Edit a video', detail: 'Edit existing footage & captions', budget: 'starter' };
    const url = new URL(finderUrl(answers, ['subtitles']), 'http://localhost');
    const params = url.searchParams;
    assert.equal(params.get('detail'), answers.detail);
    assert.deepEqual(params.getAll('pricing'), ['Free', 'Freemium']);
    const rank = finderRanking(params);
    params.delete('search');
    const filter = directoryFilter(params);
    const tools = Array.from({ length: 8 }, (_, i) => ({
        ...tool, slug: String(i), pricing: i === 0 ? 'Paid' : 'Freemium', tags: i === 7 ? ['subtitles'] : [],
    }));
    const all = rank(tools.filter(filter.matches));
    assert.equal(all.length, 7);
    assert.equal(all[0].slug, '7');
    assert.deepEqual(all.slice(0,4).map(t => t.slug), rankTools(tools, answers, ['subtitles']).map(t => t.slug));
    assert.equal(finderRanking(new URLSearchParams('search=edit')), null);
});
