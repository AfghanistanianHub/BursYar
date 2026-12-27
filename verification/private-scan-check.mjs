// Reads one private file on the owner's own computer and prints only counts.
// It never prints, saves or sends the text, and blocks every outside request.
// Run: node verification/private-scan-check.mjs /path/outside/the/repository/file.pdf
// Options: MODE=high, LOW_MEMORY=1, OCR_LANGUAGE=eng|fas|pus
import {chromium} from '@playwright/test';
import {createServer} from 'vite';
import {realpathSync, statSync} from 'node:fs';
import {dirname, extname, relative, resolve, isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = realpathSync(resolve(dirname(fileURLToPath(import.meta.url)), '..'));
const file = realpathSync(resolve(process.argv[2] ?? ''));
const inside = relative(root, file);
if (!statSync(file).isFile()) throw Error('Give the path of one PDF, JPG or PNG file.');
if (!inside.startsWith('..') && !isAbsolute(inside)) throw Error('Move the file out of the repository folder first, so that it cannot be committed.');

const vite = await createServer({root, server: {host: '127.0.0.1', port: 0}, logLevel: 'error'});
await vite.listen();
const origin = 'http://127.0.0.1:' + vite.httpServer.address().port;
const browser = await chromium.launch();
try {
  const page = await (await browser.newContext()).newPage();
  let blocked = 0, sent = 0;
  await page.route('**/*', route => {
    const request = route.request();
    if (/^https?:/.test(request.url()) && !request.url().startsWith(origin + '/')) { blocked++; return route.abort(); }
    if (request.method() !== 'GET') { sent++; return route.abort(); }
    return route.continue();
  });
  let crashed = false;
  page.on('crash', () => { crashed = true; });
  await page.route(origin + '/private-check', route => route.fulfill({contentType: 'text/html', body: '<!doctype html><input type=file>'}));
  await page.goto(origin + '/private-check');
  // The browser opens the file from its path; its name is not used anywhere.
  await page.locator('input').setInputFiles(file);
  const started = Date.now();
  const result = await Promise.race([
    new Promise(done => page.on('crash', () => done(null))),
    page.evaluate(async ({mode, lowMemory, ocrLanguage, extension}) => {
      const {extractDocumentText} = await import('/src/document-extraction.js');
      const picked = document.querySelector('input').files[0];
      const read = await extractDocumentText(new File([picked], 'private' + extension, {type: picked.type}), {mode, lowMemory, ocrLanguage});
      const pages = read.review?.pages ?? [];
      return {
        pages: read.pageProvenance?.pageCount ?? 1, read: read.pageProvenance?.selectedPages.length ?? 1, unfinished: read.unfinishedPages?.length ?? 0,
        characters: read.text.length, flagged: pages.filter(item => item.status === 'review').length
      };
    }, {mode: process.env.MODE === 'high' ? 'high' : 'standard', lowMemory: process.env.LOW_MEMORY === '1', ocrLanguage: process.env.OCR_LANGUAGE ?? 'eng', extension: extname(file).toLowerCase()})
      .catch(error => ({failed: /^[A-Za-z]+$/.test(error?.message?.split('\n')[0]?.replace(/^.*Error: /, '') ?? '') ? error.message.split('\n')[0].replace(/^.*Error: /, '') : 'unknown error'}))
  ]);
  const seconds = Math.round((Date.now() - started) / 100) / 10;
  console.log(JSON.stringify({...(crashed || !result ? {crashed: true} : result), seconds, outsideRequestsBlocked: blocked, uploadsBlocked: sent}));
} finally {
  await browser.close();
  await vite.close();
}
