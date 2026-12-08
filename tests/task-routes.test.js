import test from 'node:test';
import assert from 'node:assert/strict';
import {pages, pagePaths, legacyHashes, resolvePath, scholarshipPath} from '../src/router.js';
import {shellSource} from './helpers/shell-source.js';
const main = shellSource();

test('every public page has one unique path and one rendered section', () => {
 const paths = Object.values(pagePaths);
 assert.equal(new Set(paths).size, paths.length);
 for (const page of pages) assert.ok(main.includes(`data-page="${page}"`), `missing page ${page}`);
 for (const [page, path] of Object.entries(pagePaths)) assert.equal(resolvePath(path).page, page);
});

test('route resolution accepts only published paths and public scholarship ids', () => {
 assert.deepEqual(resolvePath('/scholarships/eth-zurich-excellence'), {page: 'scholarship', id: 'eth-zurich-excellence'});
 assert.equal(resolvePath('/scholarships/').page, 'scholarships');
 assert.equal(resolvePath('/index.html').page, 'home');
 for (const path of ['/admin', '/scholarships/../admin', '/scholarships/a/b', '/scholarships/UPPER', '/profile/me', null]) {
  assert.equal(resolvePath(path).page, 'notfound', `unexpected route for ${String(path)}`);
 }
 assert.equal(resolvePath(undefined).page, 'home');
 assert.equal(scholarshipPath('a b'), '/scholarships/a%20b');
});

test('bookmarks from the single-page era redirect to the new pages', () => {
 assert.deepEqual(legacyHashes, {'#/find': '/scholarships', '#/check': '/check', '#/prepare': '/profile'});
 assert.match(main, /legacyHashes\[/);
});
