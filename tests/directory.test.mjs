import { test } from 'node:test';
import assert from 'node:assert/strict';
import { directoryFilter } from '../lib/directoryFilter.mjs';
import { validFacets, facets } from '../lib/toolFacets.mjs';

const filter = query => directoryFilter(new URLSearchParams(query));
const tool = { status: 'approved', name: 'C++ Studio', platforms: ['Web'], outputs: ['Code'], pricing: 'Free' };

test('each listing option matches in both the MongoDB query and the sample directory', () => {
    for (const [key, [, options]] of Object.entries(facets)) {
        for (const value of options) {
            const selected = filter({ [key]: value });
            assert.deepEqual(selected.query[key], { $in: [value] });
            assert.ok(selected.matches({ ...tool, [key]: [value] }));
        }
    }
});

test('any choice per group, all groups required, approval preserved', () => {
    const selected = filter('platforms=iOS&platforms=Web&outputs=Code&pricing=Free');
    assert.ok(selected.matches(tool));
    assert.ok(selected.matches({ ...tool, status: true }));
    assert.ok(!selected.matches({ ...tool, outputs: [] }));
    assert.ok(!selected.matches({ ...tool, status: 'pending' }));
    assert.ok(!selected.matches({ ...tool, pricing: 'Paid' }));
    assert.deepEqual(selected.query.platforms, { $in: ['iOS', 'Web'] });
});

test('legacy listings stay discoverable and search handles punctuation literally', () => {
    assert.ok(validFacets({}));
    assert.ok(filter({ search: 'C++' }).matches(tool));
    assert.ok(filter('search=web').matches(tool));
    assert.ok(!filter('search=.*').matches(tool));
    assert.ok(!filter('platforms=API').matches({ status: true }));
});

test('invalid filters and malformed submissions are rejected', () => {
    assert.equal(filter('platforms=Unknown'), null);
    assert.equal(filter('category=invalid'), null);
    assert.equal(validFacets({ inputs: 'Text' }), false);
    assert.equal(validFacets({ inputs: ['Text', 'Text'] }), false);
});

import { catalog, categoryOptions, searchCategories } from '../lib/categoryCatalog.mjs';

test('catalog IDs are filterable and matching live categories keep their IDs', () => {
    assert.equal(new Set(catalog.map(c => c.slug)).size, catalog.length);
    for (const item of catalog) assert.ok(filter({category: item._id}));
    const options = categoryOptions([{ name: catalog[0].name, _id: 'existing' }]);
    assert.equal(options.length, catalog.length);
    assert.equal(searchCategories(options, 'agentic')[0]._id, 'existing');
    assert.equal(searchCategories(options, 'PDF')[0].name, 'Document Processing & OCR');
    assert.equal(searchCategories(options, 'zzznothing').length, 0);
});

test('secondary categories match without losing search or approval conditions', () => {
    const id = catalog[1]._id;
    const f = filter({ category: id, search: 'studio' });
    const listing = { ...tool, category: catalog[0]._id, additionalCategories: [id] };
    assert.ok(f.matches(listing));
    assert.ok(!f.matches({ ...listing, status: 'pending' }));
    assert.ok(!f.matches({ ...listing, name: 'Other' }));
    assert.equal(f.query.$and.length, 2);
    assert.deepEqual(f.query.$and[0].$or[1].additionalCategories.$in, [id]);
});
