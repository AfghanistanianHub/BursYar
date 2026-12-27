import test from 'node:test';
import assert from 'node:assert/strict';
import {authHostCopy, authHostNotice, authHostStatus, configuredHosts, isAuthorizedHost, resolveAuthDomain} from '../src/auth-host.js';

test('only exact registered Google sign-in origins are treated as available', () => {
  assert.equal(isAuthorizedHost('bursyar.vercel.app'), true);
  assert.equal(isAuthorizedHost('localhost'), true);
  // The wrong-project default hostnames are not trusted and no preview is.
  assert.equal(isAuthorizedHost('bursyar.firebaseapp.com'), false);
  assert.equal(isAuthorizedHost('bursyar.web.app'), false);
  assert.equal(isAuthorizedHost('staging.borsiyeh.com'), false);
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

test('wildcards, malformed values and temporary Vercel deployment URLs are rejected', () => {
  const hosts = configuredHosts({VITE_AUTH_AUTHORIZED_HOSTS: '*.vercel.app, bursyar-git-x.vercel.app, bursyar.vercel.app, https://evil.test, bad host, staging.borsiyeh.com'});
  assert.equal(hosts.includes('*.vercel.app'), false);
  assert.equal(hosts.includes('bursyar-git-x.vercel.app'), false);
  assert.equal(hosts.includes('https://evil.test'), false);
  assert.equal(hosts.includes('bad host'), false);
  assert.equal(hosts.includes('staging.borsiyeh.com'), true);
  assert.equal(isAuthorizedHost('staging.borsiyeh.com', hosts), true);
  assert.equal(isAuthorizedHost('anything.vercel.app', hosts), false);
});

test('the account panel explains a preview address before the click and offers stable staging, never production', () => {
  const preview = authHostStatus({hostname: 'bursyar-git-design.vercel.app', env: {}});
  assert.equal(preview.available, false);
  assert.equal(preview.environment, 'preview');
  assert.equal(preview.host, 'bursyar-git-design.vercel.app');
  assert.equal(preview.productionUrl, null);
  assert.equal(preview.recoveryUrl, 'https://staging.borsiyeh.com');
  const notice = authHostNotice('en', preview);
  assert.ok(notice.body.includes('bursyar-git-design.vercel.app'));
  assert.match(notice.fix, /Authentication → Settings → Authorized domains/);
  assert.equal(notice.recoveryUrl, 'https://staging.borsiyeh.com');
  const live = authHostStatus({hostname: 'bursyar.vercel.app', env: {}});
  assert.equal(live.available, true);
  assert.equal(authHostNotice('en', live).available, true);
});

test('staging is available only when declared and never falls back to production', () => {
  const undeclared = authHostStatus({hostname: 'staging.borsiyeh.com', env: {}});
  assert.equal(undeclared.available, false);
  assert.equal(undeclared.environment, 'staging');
  assert.equal(undeclared.productionUrl, null);
  assert.equal(undeclared.recoveryUrl, null);
  const declared = authHostStatus({hostname: 'staging.borsiyeh.com', env: {VITE_AUTH_AUTHORIZED_HOSTS: 'staging.borsiyeh.com', VITE_PUBLIC_SITE_URL: 'https://bursyar.vercel.app'}});
  assert.equal(declared.available, true);
  assert.equal(declared.siteUrl, 'https://staging.borsiyeh.com');
  assert.equal(declared.productionUrl, null);
  assert.equal(declared.recoveryUrl, null);
});

test('only https origins are offered as the main site', () => {
  const status = authHostStatus({hostname: 'bursyar.vercel.app', env: {VITE_PUBLIC_SITE_URL: 'http://bursyar.vercel.app'}});
  assert.equal(status.siteUrl, 'https://bursyar.vercel.app');
  assert.equal(status.productionUrl, 'https://bursyar.vercel.app');
  const declared = authHostStatus({hostname: 'bursyar.vercel.app', env: {VITE_PUBLIC_SITE_URL: 'https://bursyar.af'}});
  assert.equal(declared.productionUrl, 'https://bursyar.af');
  assert.equal(declared.recoveryUrl, 'https://bursyar.af');
  const preview = authHostStatus({hostname: 'preview.example', env: {VITE_PUBLIC_SITE_URL: 'https://bursyar.af'}});
  assert.equal(preview.productionUrl, null);
  assert.equal(preview.recoveryUrl, 'https://staging.borsiyeh.com');
});

test('same-origin auth handler resolves only for an authorized https host and fails closed otherwise', () => {
  const env = {VITE_AUTH_HANDLER_MODE: 'same-origin', VITE_FIREBASE_AUTH_DOMAIN: 'afghanistanian-scholarships.firebaseapp.com', VITE_AUTH_AUTHORIZED_HOSTS: 'staging.borsiyeh.com'};
  assert.equal(resolveAuthDomain({env, hostname: 'staging.borsiyeh.com', origin: 'https://staging.borsiyeh.com'}), 'staging.borsiyeh.com');
  assert.equal(resolveAuthDomain({env: {...env, VITE_AUTH_AUTHORIZED_HOSTS: ''}, hostname: 'staging.borsiyeh.com', origin: 'https://staging.borsiyeh.com'}), null);
  assert.equal(resolveAuthDomain({env, hostname: 'staging.borsiyeh.com', origin: 'http://staging.borsiyeh.com'}), null);
  assert.equal(resolveAuthDomain({env, hostname: 'preview.vercel.app', origin: 'https://preview.vercel.app'}), null);
  assert.equal(resolveAuthDomain({env: {...env, VITE_AUTH_HANDLER_MODE: 'unknown'}, hostname: 'staging.borsiyeh.com', origin: 'https://staging.borsiyeh.com'}), null);
  assert.equal(resolveAuthDomain({env: {VITE_FIREBASE_AUTH_DOMAIN: 'afghanistanian-scholarships.firebaseapp.com'}, hostname: 'bursyar.vercel.app'}), 'afghanistanian-scholarships.firebaseapp.com');
  assert.equal(resolveAuthDomain({env: {}, hostname: 'bursyar.vercel.app'}), null);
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
