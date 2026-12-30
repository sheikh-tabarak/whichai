import test from 'node:test';
import assert from 'node:assert/strict';
import { sitemapEntries, toolMetadata, toolSchema } from '../lib/seo.mjs';
import { publicListing } from '../lib/publicListing.mjs';
import { pages, feeNotice, reviewNotice } from '../lib/sitePages.mjs';

test('sitemap includes approved tools, legacy IDs and populated categories only', () => {
    const tools = [
        { status: true, _id: 'id', category: 'a', additionalCategories: ['b'] },
        { status: 'approved', slug: 'c++ & ai', publishedAt: '2025-05-01' },
        ...[false, 'pending', 'scheduled', 'rejected'].map(status => ({ status, slug: String(status), category: 'c' })),
    ];
    const entries = sitemapEntries(['/', '/'], ['a', 'b', 'c'].map(_id => ({ _id })), tools);
    assert.deepEqual(entries.map(e => new URL(e.url).pathname), ['/', '/tool/id', '/tool/c%2B%2B%20%26%20ai', '/category/a', '/category/b']);
    assert.equal(entries[2].lastModified.toISOString(), '2025-05-01T00:00:00.000Z');
    assert.equal(entries[0].lastModified, undefined);
});

test('public descriptions and schema use only listing information', () => {
    const tool = { name: 'Studio', slug: 'studio', description: 'Create images', category: {name:'Design'}, additionalCategories:[{name:'Art'}],
        pricing:'Freemium', inputs:['Text'], outputs:['Images'], platforms:['Web'], posted_by_email:'private', paymentTxHash:'private' };
    const meta = toolMetadata(tool);
    assert.ok(meta.alternates.canonical.endsWith('/tool/studio'));
    assert.equal(meta.openGraph.url, meta.alternates.canonical);
    const schema = toolSchema(tool);
    assert.deepEqual(schema.applicationCategory, ['Design','Art']);
    assert.ok(schema.featureList.includes('Produces: Images'));
    assert.equal(schema.aggregateRating, undefined);
    assert.ok(!JSON.stringify([meta, schema, publicListing(tool)]).includes('private'));
});

test('terms distinguish review from publication and disclose non-refundable fee', () => {
    assert.match(feeNotice, /\$1.*non-refundable/);
    assert.match(reviewNotice, /24 hours.*not guaranteed/);
    for (const slug of ['faq','terms-and-conditions','payments-and-refunds']) {
        const copy = JSON.stringify(pages[slug]);
        assert.ok(copy.includes(feeNotice) && copy.includes(reviewNotice));
    }
});
