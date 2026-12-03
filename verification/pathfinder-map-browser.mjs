import assert from 'node:assert/strict';
import {preview} from 'vite';
import {chromium} from 'playwright';

const server = await preview({preview:{host:'127.0.0.1',port:0,strictPort:true}});
const address = server.httpServer.address();
let browser;
try {
  browser = await chromium.launch();
  for (const language of ['en','fa','ps']) {
    const page = await browser.newPage({
      viewport:{width:390,height:844},
      reducedMotion:language === 'ps' ? 'reduce' : 'no-preference',
    });
    const errors = [];
    const assets = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => assets.push(request.url()));
    await page.addInitScript(value => localStorage.setItem('bursyar-language',value), language);
    await page.goto('http://127.0.0.1:' + address.port);
    const map = page.locator('.pathfinder-map');
    assert.ok(!assets.some(url => url.includes('pathfinder-map-')));
    assert.equal(await page.locator('html').getAttribute('lang'), language);
    await map.locator('summary').click({timeout:8000});
    const links = map.locator('.react-flow__node a');
    await links.first().waitFor({timeout:8000});
    assert.equal(await links.count(), 5);
    const attribution = map.locator('.react-flow__attribution a');
    await attribution.waitFor({timeout:8000});
    for (const target of [...await links.all(), attribution]) {
      const size = await target.boundingBox();
      assert.ok(size && size.width >= 24 && size.height >= 24,
        `${language}: map link must measure at least 24×24 CSS px (${JSON.stringify(size)})`);
    }
    assert.equal(await links.first().getAttribute('href'), '#research-explorer-mount');
    await links.first().click({timeout:8000});
    assert.equal(await page.locator('details.resources').getAttribute('open'), '');
    assert.deepEqual(errors, []);
    console.log(language, '5 nodes, lazy loading, linked disclosure');
    await page.close();
  }
} finally {
  await browser?.close();
  await new Promise(resolve => server.httpServer.close(resolve));
}
