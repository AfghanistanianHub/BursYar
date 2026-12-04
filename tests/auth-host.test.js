import test from 'node:test';
import assert from 'node:assert/strict';
import {authHostCopy, authHostNotice, authHostStatus, configuredHosts, isAuthorizedHost} from '../src/auth-host.js';

test('only registered Google sign-in origins are treated as available', () => {
  assert.equal(isAuthorizedHost('bursyar.vercel.app'), true);
  assert.equal(isAuthorizedHost('localhost'), true);
  assert.equal(isAuthorizedHost('bursyar.firebaseapp.com'), true);
  assert.equal(isAuthorizedHost('bursyar-git-work-restore.vercel.app'), false);
  assert.equal(isAuthorizedHost('pv-e9baf59c-agent37.freebuff.site'), false);
  assert.equal(isAuthorizedHost('other-project.firebaseapp.com'), false);
  assert.equal(isAuthorizedHost('other-project.web.app'), false);
  assert.equal(isAuthorizedHost(''), false);
  assert.equal(isAuthorizedHost('evil-bursyar.vercel.app.attacker.tld'), false);
});

test('a deployment can declare the extra origins Firebase has registered', () => {
  const hosts = configuredHosts({VITE_AUTH_AUTHORIZED_HOSTS: ' Preview.BursYar.app, bursyar.vercel.app ,, '});
  assert.ok(hosts.includes('preview.bursyar.app'));
  assert.equal(hosts.filter((host) => host === 'bursyar.vercel.app').length, 1);
  assert.equal(isAuthorizedHost('preview.bursyar.app', hosts), true);
  assert.equal(isAuthorizedHost('other.bursyar.app', hosts), false);
});

test('the account panel explains a preview address before the click', () => {
  const preview = authHostStatus({hostname: 'bursyar-git-design.vercel.app', env: {}});
  assert.equal(preview.available, false);
  assert.equal(preview.host, 'bursyar-git-design.vercel.app');
  assert.equal(preview.productionUrl, 'https://bursyar.vercel.app');
  const notice = authHostNotice('en', preview);
  assert.ok(notice.body.includes('bursyar-git-design.vercel.app'));
  assert.match(notice.fix, /Authentication → Settings → Authorized domains/);
  const live = authHostStatus({hostname: 'bursyar.vercel.app', env: {}});
  assert.equal(live.available, true);
  assert.equal(authHostNotice('en', live).available, true);
});

test('only https origins are offered as the main site', () => {
  const status = authHostStatus({hostname: 'preview.example', env: {VITE_PUBLIC_SITE_URL: 'http://bursyar.vercel.app'}});
  assert.equal(status.productionUrl, 'https://bursyar.vercel.app');
  const declared = authHostStatus({hostname: 'preview.example', env: {VITE_PUBLIC_SITE_URL: 'https://bursyar.af'}});
  assert.equal(declared.productionUrl, 'https://bursyar.af');
});

test('sign-in host copy exists in English, Farsi and Pashto', () => {
  const keys = Object.keys(authHostCopy.en).sort();
  for (const language of ['fa', 'ps']) {
    assert.deepEqual(Object.keys(authHostCopy[language]).sort(), keys, language);
    assert.match(authHostCopy[language].title, /[\u0600-\u06ff]/, language);
    assert.match(authHostCopy[language].body('example.org'), /[\u0600-\u06ff]/, language);
    assert.match(authHostCopy[language].action, /[\u0600-\u06ff]/, language);
  }
});
