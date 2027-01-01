#!/usr/bin/env node
// Authentication environment-contract validator.
//
//   node scripts/validate-auth-environment.mjs
//       Offline repository invariants only. Safe for CI and for every branch.
//
//   node scripts/validate-auth-environment.mjs --env production|staging|preview|local
//       Run in the deployment environment with its real variables. Fails closed
//       on drift, on missing values, and on staging/preview using production
//       Firebase, origin, backend or storage settings. Secret values are never
//       printed; only variable names and non-secret expected values are named.
import {readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const rootDefault = dirname(dirname(fileURLToPath(import.meta.url)));
export const CONTRACT_PATH = 'config/auth-environments.json';
export const LOOPBACK_HOSTS = Object.freeze(['localhost', '127.0.0.1']);
const PROJECT_ID = /^[a-z][a-z0-9-]{4,62}$/;
// Preview sign-in stays off until the owner authorizes it. A preview build then
// passes only when it carries no Firebase setting at all.
export const PREVIEW_AUTH_DISABLED = 'auth_disabled';
const FIREBASE_VARIABLES = Object.freeze(['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_PROJECT_ID', 'VITE_FIREBASE_AUTH_DOMAIN', 'FIREBASE_PROJECT_ID', 'FIREBASE_WEB_API_KEY']);
const HOST_LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

export function loadContract(root = rootDefault) {
 return JSON.parse(readFileSync(resolve(root, CONTRACT_PATH), 'utf8'));
}

export function parseHosts(value) {
 return String(value ?? '').split(',').map(entry => entry.trim().toLowerCase()).filter(Boolean);
}

function normalizeHost(value) {
 const raw = String(value ?? '').trim().toLowerCase();
 if (!raw) return null;
 if (LOOPBACK_HOSTS.includes(raw)) return raw;
 if (raw.length > 253 || raw.includes('*') || raw.includes('/') || raw.includes('@') || raw.includes(':') || raw.startsWith('.') || raw.endsWith('.')) return null;
 const labels = raw.split('.');
 return labels.length >= 2 && labels.every(label => HOST_LABEL.test(label)) ? raw : null;
}

function isLoopbackHost(host) {
 const value = String(host ?? '').trim().toLowerCase();
 return LOOPBACK_HOSTS.includes(value) || value === '::1' || value === '[::1]';
}

function hostOf(url) {
 try { return new URL(String(url)).hostname.toLowerCase(); } catch { return null; }
}

function protocolOf(url) {
 try { return new URL(String(url)).protocol; } catch { return null; }
}

function temporaryVercelHost(host, productionHost) {
 return host.endsWith('.vercel.app') && host !== productionHost;
}

function arrayEquals(a, b) {
 return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((value, index) => value === b[index]);
}

// Match the reviewed vercel.json header source forms used in this repository:
// "/(.*)", "/((?!__/auth/).*)", "/__/auth/(.*)", "/api/:path*" and "/health".
// The negative-lookahead app rule must not match /__/auth/* helper pages, so
// the app policy and the Firebase helper policy never overlap.
export function sourceMatchesPath(source, pathname) {
 let pattern = String(source ?? '');
 if (pattern.endsWith(':path*')) pattern = `${pattern.slice(0, -':path*'.length)}(.*)`;
 if (!/^\/[A-Za-z0-9_./()?!*:\\-]*$/.test(pattern)) return false;
 try { return new RegExp(`^${pattern}$`).test(String(pathname ?? '')); } catch { return false; }
}

// Vercel applies a header or rewrite rule only when every `has` condition holds
// and no `missing` condition does. Only exact host conditions are reviewed here;
// anything else is treated as not applying and is reported by the validator.
export function ruleAppliesTo(rule, { host, pathname }) {
 if (!sourceMatchesPath(rule?.source, pathname)) return false;
 const wanted = String(host ?? '').toLowerCase();
 const holds = condition => condition?.type === 'host' && String(condition.value ?? '').toLowerCase() === wanted;
 return (rule?.has ?? []).every(holds) && !(rule?.missing ?? []).some(holds);
}

function cspDirective(csp, name) {
 const match = new RegExp(`(?:^|;)\\s*${name}\\s+([^;]*)`).exec(String(csp ?? ''));
 return match ? match[1].trim() : '';
}

function directiveSources(csp, name) {
 return cspDirective(csp, name).split(/\s+/).filter(Boolean);
}

function failureCollector() {
 const checks = [];
 const failures = [];
 const ownerActions = [];
 const add = (ok, label) => { checks.push({ ok: Boolean(ok), label }); if (!ok) failures.push(label); return Boolean(ok); };
 return { checks, failures, ownerActions, add };
}

function renderVars(renderYaml) {
 const vars = {};
 let current = '';
 for (const line of renderYaml.split('\n')) {
  const key = line.match(/^\s*-\s*key:\s*([A-Z0-9_]+)\s*$/);
  if (key) { current = key[1]; continue; }
  const value = line.match(/^\s+value:\s*(.*?)\s*$/);
  if (value && current) { vars[current] = value[1].replace(/^['"]|['"]$/g, ''); current = ''; }
 }
 return vars;
}

// Static invariants of the contract itself. A staging/preview environment with
// status owner_action_required and null Firebase fields passes the offline
// contract while still recording its open deployment actions; deployment mode
// rejects the same null fields.
export function validateContract(contract) {
 const { checks, failures, ownerActions, add } = failureCollector();
 add(contract && contract.schemaVersion === 1, 'contract schemaVersion is 1');
 add(Array.isArray(contract?.authHandlerModes) && contract.authHandlerModes.includes('firebase-hosted') && contract.authHandlerModes.includes('same-origin'), 'contract lists the two reviewed auth handler modes');
 const backendEnv = contract?.backendEnvironmentVariables ?? {};
 add(Array.isArray(backendEnv.required) && backendEnv.required.includes('FIREBASE_WEB_API_KEY'), 'contract lists FIREBASE_WEB_API_KEY as a required backend variable');
 add(backendEnv.firebaseWebApiKey === 'FIREBASE_WEB_API_KEY', 'contract names FIREBASE_WEB_API_KEY for the backend account check');
 const envs = contract?.environments ?? {};
 const production = envs.production ?? {};
 const staging = envs.staging ?? {};
 const preview = envs.preview ?? {};
 const local = envs.local ?? {};
 const planned = envs.planned_public ?? {};
 const productionHost = String(contract?.productionHost ?? '').toLowerCase();
 const productionAuthDomain = String(contract?.environments?.production?.firebaseAuthDomain ?? '').toLowerCase();

 add(production.environment === 'production' && production.status === 'active', 'production is the active production environment');
 add(production.siteUrl === `https://${productionHost}` && productionHost === 'bursyar.vercel.app', 'production site is https://bursyar.vercel.app');
 add(PROJECT_ID.test(String(production.firebaseProjectId ?? '')), 'production names one valid Firebase project');
 add(production.firebaseAuthDomain === `${production.firebaseProjectId}.firebaseapp.com`, 'production authDomain is the exact Firebase handler domain for its project');
 add(contract.authHandlerModes?.includes(production.authHandlerMode), `production auth handler mode is reviewed (${production.authHandlerMode})`);
 add(production.authHandlerMode === 'same-origin', 'production selects the same-origin auth handler proxy');
 add(protocolOf(production.backendUrl) === 'https:', 'production backend URL is https');
 add(production.storageScope === 'production', 'production storage scope is production');
 add(production.origin === production.siteUrl && production.continueUrlBase === production.siteUrl, 'production CORS origin and continue URL base equal its site URL');
 add(production.enrollmentMode === 'closed_pilot' && production.reviewEnrollment === false, 'production enrollment is the closed pilot without review enrollment');
 const productionHosts = Array.isArray(production.authorizedHosts) ? production.authorizedHosts : [];
 add(productionHosts.includes(productionHost), 'production authorized hosts include the exact production host');
 add(productionHosts.every(host => host === productionHost), 'production authorized hosts contain only the exact registered production host');
 add(!productionHosts.some(host => String(host).includes('*') || temporaryVercelHost(String(host), productionHost)), 'production authorized hosts contain no wildcard or temporary deployment URL');

 add(staging.environment === 'staging', 'staging declares the staging environment');
 add(contract.stagingHost === 'staging.borsiyeh.com' && staging.siteUrl === 'https://staging.borsiyeh.com', 'staging uses the stable hostname https://staging.borsiyeh.com');
 add(staging.origin === staging.siteUrl && staging.continueUrlBase === staging.siteUrl, 'staging origin and continue URL base equal the stable staging URL');
 add(arrayEquals(staging.authorizedHosts, ['staging.borsiyeh.com']), 'staging authorizes only the exact stable staging hostname');
 add(protocolOf(staging.backendUrl) === 'https:' && staging.backendUrl === contract.reviewBackendUrl, 'staging routes to the isolated review backend');
 add(staging.storageScope === 'review' && staging.reviewEnrollment === true, 'staging uses the review storage scope with review enrollment');
 add(staging.enrollmentMode === 'closed_pilot', 'staging keeps closed-pilot enrollment');
 add(contract.authHandlerModes?.includes(staging.authHandlerMode), `staging auth handler mode is reviewed (${staging.authHandlerMode})`);
 const stagingProject = staging.firebaseProjectId ?? null;
 const stagingDomain = staging.firebaseAuthDomain ?? null;
 if (stagingProject === null && stagingDomain === null) {
  add(staging.status === 'owner_action_required', 'staging records owner action while its separate Firebase project is unconfigured');
  ownerActions.push('staging: configure a separate non-production Firebase project and authDomain in the contract (owner action).');
 } else {
  add(PROJECT_ID.test(String(stagingProject ?? '')), 'staging Firebase project ID is valid when configured');
  add(stagingProject !== production.firebaseProjectId, 'staging Firebase project differs from production');
  add(stagingDomain === `${stagingProject}.firebaseapp.com`, 'staging authDomain is the exact handler domain for its own project');
  add(String(stagingDomain ?? '').toLowerCase() !== productionAuthDomain, 'staging authDomain differs from production');
  add(hostOf(staging.siteUrl) !== productionHost, 'staging site host differs from production');
  add(hostOf(staging.siteUrl) === normalizeHost(hostOf(staging.siteUrl)), 'staging site host is normalized');
  add(!temporaryVercelHost(hostOf(staging.siteUrl) ?? '', productionHost), 'staging is not a temporary Vercel deployment URL');
 }
 add(staging.firebaseProjectId !== production.firebaseProjectId, 'staging never names the production Firebase project');
 add(staging.firebaseAuthDomain !== production.firebaseAuthDomain, 'staging never names the production Firebase authDomain');
 add(staging.backendUrl !== production.backendUrl, 'staging never names the production backend');
 add(staging.storageScope !== production.storageScope, 'staging never uses production storage');
 add(!(staging.authorizedHosts ?? []).includes(productionHost), 'staging authorized hosts never include production');
 add(!(staging.authorizedHosts ?? []).some(host => String(host).includes('*') || temporaryVercelHost(String(host), productionHost)), 'staging authorized hosts contain no wildcard or temporary deployment URL');
 if (staging.status === 'owner_action_required' && stagingProject === null) {
  add(Array.isArray(staging.ownerActions) && staging.ownerActions.length > 0, 'staging owner actions are written down');
 }

 add(preview.environment === 'preview', 'preview declares the preview environment');
 add(preview.siteUrl === null && preview.origin === null && preview.continueUrlBase === null, 'preview claims no stable origin or continue URL');
 add(arrayEquals(preview.authorizedHosts, []), 'preview authorizes no temporary deployment hostname');
 add(preview.trustTemporaryVercelUrls === false, 'preview never trusts temporary *.vercel.app URLs automatically');
 const previewAuthDisabled = preview.status === PREVIEW_AUTH_DISABLED;
 if (previewAuthDisabled) {
  add(preview.googleSignIn === false && preview.emailSignIn === false, 'preview has every sign-in method off until the owner authorizes it');
  add((preview.firebaseProjectId ?? null) === null && (preview.firebaseAuthDomain ?? null) === null, 'preview with sign-in off names no Firebase project');
 } else {
  add(preview.googleSignIn === false && preview.emailSignIn === true, 'preview hides Google auth and keeps email sign-in as the only configured method');
 }
 const previewProject = preview.firebaseProjectId ?? null;
 const previewDomain = preview.firebaseAuthDomain ?? null;
 if (previewProject === null && previewDomain === null) {
  add(preview.status === 'owner_action_required' || previewAuthDisabled, 'preview records owner action while its non-production Firebase project is unconfigured');
  ownerActions.push(previewAuthDisabled
   ? 'preview: limit the shared VITE_FIREBASE_* variables to Production in Vercel, so preview builds carry no Firebase settings (owner action).'
   : 'preview: configure the separate review Firebase project and mark preview active before a preview build can pass (owner action).');
 } else {
  add(PROJECT_ID.test(String(previewProject ?? '')), 'preview Firebase project ID is valid when configured');
  add(previewDomain === `${previewProject}.firebaseapp.com`, 'preview authDomain is the exact handler domain for its own project');
  add(previewProject !== production.firebaseProjectId, 'preview Firebase project differs from production');
  add(String(previewDomain ?? '').toLowerCase() !== productionAuthDomain, 'preview authDomain differs from production');
 }
 add(preview.firebaseProjectId !== production.firebaseProjectId, 'preview never names the production Firebase project');
 add(preview.firebaseAuthDomain !== production.firebaseAuthDomain, 'preview never names the production authDomain');
 add(preview.backendUrl === contract.reviewBackendUrl && preview.storageScope === 'review', 'preview routes to the review backend and review storage scope');
 add(preview.backendUrl !== production.backendUrl, 'preview never routes to the production backend');
 add(preview.authHandlerMode === 'firebase-hosted', 'preview uses the default handler without a same-origin proxy for temporary hosts');
 add(Array.isArray(preview.ownerActions) && preview.ownerActions.length > 0, 'preview owner actions are written down');

 add(local.environment === 'local' && local.status === 'active', 'local is the active local environment');
 add(protocolOf(local.siteUrl) === 'http:' && isLoopbackHost(hostOf(local.siteUrl)), 'local site URL is loopback http development');
 add(local.origin === local.siteUrl && local.continueUrlBase === local.siteUrl, 'local origin and continue URL base equal localhost');
 add(local.firebaseProjectId === 'demo-bursyar' && local.emulatorOnly === true, 'local uses only the demo Firebase emulator project');
 add(local.firebaseAuthDomain === '127.0.0.1:9099', 'local authDomain is the Auth emulator loopback address');
 add(local.backendUrl !== production.backendUrl && local.storageScope === 'local', 'local backend and storage are not production');
 add((local.authorizedHosts ?? []).every(host => isLoopbackHost(host)), 'local authorized hosts are loopback only');
 add(local.authHandlerMode === 'firebase-hosted' && local.reviewEnrollment === false && local.enrollmentMode === 'closed_pilot', 'local uses the default emulator handler and closed pilot');

 add(planned.status === 'planned_not_active', 'planned public domains are explicitly inactive');
 add(arrayEquals(planned.hosts, ['borsiyeh.com', 'www.borsiyeh.com', 'borsiyeh.org']), 'planned public domains are exactly borsiyeh.com, www.borsiyeh.com and borsiyeh.org');
 add(planned.siteUrl === null && arrayEquals(planned.authorizedHosts, []), 'planned public domains are not active sites or authorized hosts');
 for (const domain of planned.hosts ?? []) {
  add(normalizeHost(domain) === domain, `planned domain ${domain} is a valid exact hostname`);
  add(!productionHosts.includes(domain), `planned domain ${domain} is not in active production authorized hosts before activation`);
  for (const key of ['staging', 'preview', 'local']) {
   add(!(envs[key]?.authorizedHosts ?? []).includes(domain), `planned domain ${domain} is not authorized in ${key}`);
  }
 }

 // Cross-environment hygiene: explicit hosts only, https outside loopback.
 for (const key of ['production', 'staging', 'preview', 'local']) {
  for (const host of envs[key]?.authorizedHosts ?? []) {
   const value = String(host);
   add(normalizeHost(value) === value, `${key} authorized host ${value} is an exact normalized hostname`);
   add(!value.includes('*'), `${key} authorized host ${value} is not a wildcard`);
   add(isLoopbackHost(value) || !temporaryVercelHost(value, productionHost), `${key} authorized host ${value} is not a temporary deployment URL`);
  }
 }
 add(productionHost !== String(contract.stagingHost ?? '').toLowerCase(), 'production and staging hostnames differ');
 return { checks, failures, ownerActions };
}

function checkVariable(add, source, key, expected, { required = true, allowUnset = false } = {}) {
 const present = Object.prototype.hasOwnProperty.call(source, key) && source[key] !== undefined && source[key] !== null && String(source[key]) !== '';
 if (!present) {
  if (allowUnset) return true;
  if (required) { add(false, `${key} is required for this deployment`); return false; }
  return true;
 }
 const actual = String(source[key]);
 const ok = actual === String(expected);
 add(ok, `${key} matches the environment contract${ok ? ` (${expected})` : ` (expected ${expected})`}`);
 return ok;
}

function checkReviewUidList(add, source, key) {
 const raw = String(source[key] ?? '').trim();
 if (!raw) { add(false, `${key} is required for the review service allowlist`); return false; }
 try {
  const list = JSON.parse(raw);
  const valid = Array.isArray(list) && list.length > 0 && list.length <= 100 && list.every(uid => typeof uid === 'string' && /^[A-Za-z0-9_-]{4,128}$/.test(uid)) && new Set(list).size === list.length && !list.includes('*');
  add(valid, `${key} is a bounded unique synthetic review UID list`);
  return valid;
 } catch {
  add(false, `${key} is valid JSON`);
  return false;
 }
}

// Vercel reports the deployment level in VERCEL_ENV. A hosted build must name
// the matching contract environment; a declaration cannot relabel a production
// deployment as preview/local (or a preview deployment as production) to avoid
// required configuration or to publish the wrong project.
export function vercelEnvironmentForLevel(level) {
 const value = String(level ?? '').trim().toLowerCase();
 if (value === 'production') return 'production';
 if (value === 'preview') return 'preview';
 if (value === 'development') return 'local';
 if (value === 'staging') return 'staging';
 return null;
}

// Vercel reports only production, preview or development in VERCEL_ENV. A custom
// environment such as "staging" is VERCEL_ENV=preview with its own name in
// VERCEL_TARGET_ENV. Both must agree: production cannot be renamed, a preview
// cannot claim to be production, and an unknown or contradictory pair resolves
// to nothing, so the build stops.
// https://vercel.com/docs/environment-variables/system-environment-variables
export function vercelDeploymentTarget(env = process.env) {
 const level = String(env?.VERCEL_ENV ?? '').trim().toLowerCase();
 const target = String(env?.VERCEL_TARGET_ENV ?? '').trim().toLowerCase();
 const refused = reason => ({ environment: null, variable: 'VERCEL_ENV', level, target, reason });
 if (!level) return refused('VERCEL_ENV is required for a Vercel deployment build');
 if (!['production', 'preview', 'development'].includes(level)) return refused(`VERCEL_ENV ${level} is not a reviewed deployment environment`);
 if (!target || target === level) return { environment: vercelEnvironmentForLevel(level), variable: 'VERCEL_ENV', level, target, reason: null };
 if (level === 'preview' && target === 'staging') return { environment: 'staging', variable: 'VERCEL_TARGET_ENV', level, target, reason: null };
 return refused(`VERCEL_TARGET_ENV ${target} is not a reviewed environment for VERCEL_ENV ${level}`);
}

export function validateDeployment({ contract, environment, env = process.env }) {
 const { checks, failures, ownerActions, add } = failureCollector();
 const name = String(environment ?? '').trim().toLowerCase();
 const spec = contract?.environments?.[name];
 if (!spec || name === 'planned_public') {
  add(false, `environment ${name || '(missing)'} is a deployable contract environment`);
  return { checks, failures, ownerActions };
 }
 const production = contract.environments.production;
 const productionHost = String(contract.productionHost).toLowerCase();
 const source = env ?? {};
 add(typeof spec.environment === 'string', `${name} declares its environment kind`);
 const isVercelBuild = String(source.VERCEL ?? '') === '1';
 const isRenderBuild = Boolean(String(source.RENDER ?? '').trim()) && String(source.RENDER).trim().toLowerCase() !== 'false';
 const isHostedBuild = isVercelBuild || isRenderBuild;
 if (isHostedBuild) {
  // Hosted builds must never use the loopback emulator environment (C50-05).
  add(name !== 'local', 'local environment is refused in hosted Vercel or Render builds');
  if (isVercelBuild) {
   const deployed = vercelDeploymentTarget(source);
   if (!deployed.environment) add(false, deployed.reason);
   else add(name === deployed.environment, `VITE_AUTH_ENVIRONMENT matches ${deployed.variable} (${deployed.variable === 'VERCEL_ENV' ? deployed.level : deployed.target})`);
  }
  if (isRenderBuild && !String(source.VITE_AUTH_ENVIRONMENT ?? '').trim()) {
   add(false, 'VITE_AUTH_ENVIRONMENT is required for a hosted Render build');
  }
 }

 const previewAuthDisabled = name === 'preview' && spec.status === PREVIEW_AUTH_DISABLED;
 if (previewAuthDisabled) {
  // Sign-in off is a complete, reviewed state of its own. Any Firebase setting,
  // above all a production one shared with previews, stops the build.
  for (const key of FIREBASE_VARIABLES) add(String(source[key] ?? '') === '', `${key} is unset while preview sign-in is off`);
  if (FIREBASE_VARIABLES.some(key => String(source[key] ?? '') !== '')) add(false, 'preview sign-in is off, but Firebase settings reach this build (owner action required: limit them to Production)');
  add(parseHosts(source.VITE_AUTH_AUTHORIZED_HOSTS).length === 0, 'VITE_AUTH_AUTHORIZED_HOSTS is empty for preview builds');
  add(String(source.VITE_PUBLIC_SITE_URL ?? '') === '', 'VITE_PUBLIC_SITE_URL is unset for preview builds');
  checkVariable(add, source, 'VITE_AUTH_ENVIRONMENT', spec.environment, { allowUnset: isVercelBuild });
  checkVariable(add, source, 'VITE_AUTH_HANDLER_MODE', spec.authHandlerMode, { allowUnset: true });
  add(String(source.BURSYAR_ORIGIN ?? '') === '', 'preview does not set a production origin');
  if (failures.length) ownerActions.push(...(spec.ownerActions ?? []));
  return { checks, failures, ownerActions };
 }
 if (spec.firebaseProjectId === null || spec.firebaseAuthDomain === null) {
  add(false, `${name} Firebase project and authDomain are configured in the contract (owner action required)`);
  ownerActions.push(`${name}: configure a separate non-production Firebase project and authDomain in the contract before deployment.`);
  ownerActions.push(...(spec.ownerActions ?? []));
 } else {
  add(PROJECT_ID.test(String(spec.firebaseProjectId)), `${name} contract Firebase project ID is valid`);
  if (name !== 'local') add(spec.firebaseAuthDomain === `${spec.firebaseProjectId}.firebaseapp.com`, `${name} contract authDomain matches its Firebase project`);
 }

 checkVariable(add, source, 'VITE_AUTH_ENVIRONMENT', spec.environment);
 if (name === 'production') {
  add(spec.status === 'active', 'production contract is active');
  checkVariable(add, source, 'VITE_FIREBASE_PROJECT_ID', spec.firebaseProjectId);
  checkVariable(add, source, 'VITE_FIREBASE_AUTH_DOMAIN', spec.firebaseAuthDomain);
  checkVariable(add, source, 'VITE_AUTH_HANDLER_MODE', spec.authHandlerMode);
  checkVariable(add, source, 'VITE_PUBLIC_SITE_URL', spec.siteUrl);
  add(arrayEquals(parseHosts(source.VITE_AUTH_AUTHORIZED_HOSTS), spec.authorizedHosts), `VITE_AUTH_AUTHORIZED_HOSTS is exactly ${spec.authorizedHosts.join(',')}`);
  add(Boolean(String(source.VITE_FIREBASE_API_KEY ?? '').trim()), 'VITE_FIREBASE_API_KEY is present (value not printed)');
  checkVariable(add, source, 'BURSYAR_ORIGIN', spec.origin);
  checkVariable(add, source, 'FIREBASE_PROJECT_ID', spec.firebaseProjectId);
  add(/^[A-Za-z0-9_-]{10,200}$/.test(String(source.FIREBASE_WEB_API_KEY ?? '').trim()), 'FIREBASE_WEB_API_KEY is present and well-formed for the production backend (value not printed)');
  const scope = String(source.BURSYAR_STORAGE_SCOPE ?? '').trim();
  add(scope === '' || scope === 'production', 'BURSYAR_STORAGE_SCOPE is production (or unset)');
  add(!source.BURSYAR_REVIEW_PILOT_UIDS_JSON, 'production has no review UID allowlist');
  add(String(source.RENDER_EXTERNAL_URL ?? '') !== contract.reviewBackendUrl, 'production is not the review service URL');
  const enrollment = String(source.BURSYAR_ENROLLMENT_MODE ?? '').trim();
  add(enrollment === '' || enrollment === 'closed_pilot', 'production enrollment mode stays closed_pilot (or unset)');
 } else if (name === 'staging') {
  add(spec.status === 'active' || spec.firebaseProjectId !== null, 'staging contract has its separate Firebase project configured');
  // A deployment cannot pass while the contract still records an owner action.
  if (spec.status !== 'active') add(false, 'staging contract status is active (owner action required before deployment)');
  checkVariable(add, source, 'VITE_FIREBASE_PROJECT_ID', spec.firebaseProjectId ?? '');
  checkVariable(add, source, 'VITE_FIREBASE_AUTH_DOMAIN', spec.firebaseAuthDomain ?? '');
  checkVariable(add, source, 'VITE_AUTH_HANDLER_MODE', spec.authHandlerMode);
  checkVariable(add, source, 'VITE_PUBLIC_SITE_URL', spec.siteUrl);
  add(arrayEquals(parseHosts(source.VITE_AUTH_AUTHORIZED_HOSTS), spec.authorizedHosts), `VITE_AUTH_AUTHORIZED_HOSTS is exactly ${spec.authorizedHosts.join(',')}`);
  add(Boolean(String(source.VITE_FIREBASE_API_KEY ?? '').trim()), 'VITE_FIREBASE_API_KEY is present (value not printed)');
  add(String(source.VITE_FIREBASE_PROJECT_ID ?? '') !== production.firebaseProjectId, 'staging Vercel build never uses the production Firebase project');
  add(String(source.VITE_FIREBASE_AUTH_DOMAIN ?? '').toLowerCase() !== String(production.firebaseAuthDomain).toLowerCase(), 'staging Vercel build never uses the production authDomain');
  add(String(source.VITE_FIREBASE_PROJECT_ID ?? '') === String(spec.firebaseProjectId ?? ''), 'staging Vercel build uses its own contract Firebase project');
  add(String(source.VITE_AUTH_AUTHORIZED_HOSTS ?? '').split(',').map(value => value.trim().toLowerCase()).filter(Boolean).every(host => host === 'staging.borsiyeh.com'), 'staging declares no host other than staging.borsiyeh.com');
  checkVariable(add, source, 'BURSYAR_ORIGIN', spec.origin);
  checkVariable(add, source, 'FIREBASE_PROJECT_ID', spec.firebaseProjectId ?? '');
  add(/^[A-Za-z0-9_-]{10,200}$/.test(String(source.FIREBASE_WEB_API_KEY ?? '').trim()), 'FIREBASE_WEB_API_KEY is present and well-formed for the staging backend (value not printed)');
  checkVariable(add, source, 'BURSYAR_STORAGE_SCOPE', spec.storageScope);
  checkVariable(add, source, 'RENDER_EXTERNAL_URL', spec.backendUrl);
  checkReviewUidList(add, source, 'BURSYAR_REVIEW_PILOT_UIDS_JSON');
  add(String(source.BURSYAR_ORIGIN ?? '') !== production.origin, 'staging Render origin is not production');
  add(String(source.BURSYAR_ORIGIN ?? '') === spec.origin, 'staging Render origin is the stable staging URL');
  add(String(source.BURSYAR_STORAGE_SCOPE ?? '') === 'review', 'staging storage scope is review');
  add(String(source.FIREBASE_PROJECT_ID ?? '') !== production.firebaseProjectId, 'staging Render backend never verifies production Firebase tokens');
  add(String(source.BURSYAR_ENROLLMENT_MODE ?? '').trim() === '' || String(source.BURSYAR_ENROLLMENT_MODE ?? '').trim() === 'closed_pilot', 'staging enrollment mode stays closed_pilot');
  add(!['production', 'public_beta'].includes(String(source.BURSYAR_STORAGE_SCOPE ?? '')), 'staging never uses production scope or public beta');
 } else if (name === 'preview') {
  add(spec.status === 'active', 'preview contract is active and aligned before a preview build is authorized');
  if (spec.status !== 'active') ownerActions.push('preview: align the review Firebase project and set contract status active (owner action).');
  // Vercel preview build environment only; backend route is the shared review service.
  add(String(source.VITE_FIREBASE_PROJECT_ID ?? '') !== production.firebaseProjectId, 'preview Vercel build never uses the production Firebase project');
  add(String(source.VITE_FIREBASE_AUTH_DOMAIN ?? '').toLowerCase() !== String(production.firebaseAuthDomain).toLowerCase(), 'preview Vercel build never uses the production authDomain');
  add(parseHosts(source.VITE_AUTH_AUTHORIZED_HOSTS).length === 0, 'VITE_AUTH_AUTHORIZED_HOSTS is empty for preview builds');
  checkVariable(add, source, 'VITE_AUTH_HANDLER_MODE', spec.authHandlerMode);
  add(String(source.VITE_PUBLIC_SITE_URL ?? '') === '', 'VITE_PUBLIC_SITE_URL is unset for preview builds');
  add(String(source.VITE_FIREBASE_PROJECT_ID ?? '') !== '' && String(source.VITE_FIREBASE_PROJECT_ID ?? '') === String(spec.firebaseProjectId ?? ''), 'preview build uses the contract review Firebase project');
  add(String(source.BURSYAR_ORIGIN ?? '') === '' || String(source.BURSYAR_ORIGIN ?? '') === spec.origin?.toString(), 'preview does not set a production origin');
 } else if (name === 'local') {
  checkVariable(add, source, 'VITE_FIREBASE_PROJECT_ID', spec.firebaseProjectId);
  checkVariable(add, source, 'VITE_FIREBASE_AUTH_DOMAIN', spec.firebaseAuthDomain);
  checkVariable(add, source, 'VITE_AUTH_HANDLER_MODE', spec.authHandlerMode);
  checkVariable(add, source, 'VITE_PUBLIC_SITE_URL', spec.siteUrl);
  add(parseHosts(source.VITE_AUTH_AUTHORIZED_HOSTS).every(host => isLoopbackHost(host)), 'local authorized hosts are loopback only');
  add(String(source.VITE_FIREBASE_PROJECT_ID ?? '') !== production.firebaseProjectId, 'local build never uses the production Firebase project');
  add(String(source.VITE_FIREBASE_AUTH_DOMAIN ?? '').toLowerCase() !== String(production.firebaseAuthDomain).toLowerCase(), 'local build never uses the production authDomain');
  checkVariable(add, source, 'BURSYAR_ORIGIN', spec.origin);
  checkVariable(add, source, 'FIREBASE_PROJECT_ID', spec.firebaseProjectId);
 }
 if (name === 'production') add(hostOf(source.VITE_PUBLIC_SITE_URL) === productionHost, 'production VITE_PUBLIC_SITE_URL is the production host');
 if (name === 'staging') add(hostOf(source.VITE_PUBLIC_SITE_URL) === String(contract.stagingHost).toLowerCase(), 'staging VITE_PUBLIC_SITE_URL is the stable staging host');
 if (name === 'staging') add(hostOf(source.VITE_PUBLIC_SITE_URL) !== productionHost, 'staging VITE_PUBLIC_SITE_URL never points at production');
 if (name === 'staging' || name === 'preview') {
  add(String(source.VITE_FIREBASE_PROJECT_ID ?? '') !== production.firebaseProjectId, `${name} never shares the production Firebase project`);
 }
 return { checks, failures, ownerActions };
}

export function validateRepository({ root = rootDefault, environment } = {}) {
 const { checks, failures, ownerActions, add } = failureCollector();
 let contract;
 try { contract = loadContract(root); } catch (error) {
  add(false, `auth environment contract parses (${error.message})`);
  return { checks, failures, ownerActions };
 }
 const contractVerdict = validateContract(contract);
 checks.push(...contractVerdict.checks);
 failures.push(...contractVerdict.failures);
 ownerActions.push(...contractVerdict.ownerActions);

 let vercel;
 try { vercel = JSON.parse(readFileSync(resolve(root, 'vercel.json'), 'utf8')); } catch (error) {
  add(false, `vercel.json parses (${error.message})`);
  return { checks, failures, ownerActions };
 }
 const production = contract.environments.production;
 const productionHost = String(contract.productionHost).toLowerCase();
 const rewrites = Array.isArray(vercel.rewrites) ? vercel.rewrites : [];
 const hostCondition = row => Array.isArray(row?.has) && row.has.length === 1 && row.has[0]?.type === 'host' ? String(row.has[0].value ?? '').toLowerCase() : null;

 const authRows = rewrites.filter(row => String(row?.source ?? '').startsWith('/__/auth') || String(row?.source ?? '').startsWith('/__/firebase'));
 // Only active, configured, non-emulator HTTPS contract hosts may have an auth
 // handler rewrite, and each host must target its own Firebase authDomain.
 const activeAuthHosts = new Map();
 for (const entry of Object.values(contract.environments ?? {})) {
  if (!entry || entry.status !== 'active' || entry.emulatorOnly || !entry.firebaseAuthDomain) continue;
  if (protocolOf(entry.origin) !== 'https:') continue;
  const host = hostOf(entry.origin);
  if (!host || isLoopbackHost(host) || normalizeHost(host) !== host) continue;
  activeAuthHosts.set(host, String(entry.firebaseAuthDomain).toLowerCase());
 }
 activeAuthHosts.set(productionHost, String(production.firebaseAuthDomain).toLowerCase());
 const expectedAuthRows = [
  ['/__/auth/:path*', `https://${production.firebaseAuthDomain}/__/auth/:path*`],
  ['/__/firebase/init.json', `https://${production.firebaseAuthDomain}/__/firebase/init.json`]
 ];
 for (const [source, destination] of expectedAuthRows) {
  const row = authRows.find(entry => entry.source === source && hostCondition(entry) === productionHost);
  add(Boolean(row), `vercel.json declares the ${source} auth handler rewrite`);
  add(Boolean(row) && hostCondition(row) === productionHost, `${source} rewrite is scoped exactly to ${productionHost}`);
  add(Boolean(row) && row.destination === destination, `${source} rewrite targets ${destination}`);
 }
 add(authRows.every(row => hostCondition(row) !== null), 'every /__/auth and /__/firebase rewrite is host-scoped (never a catch-all to production auth)');
 add(authRows.every(row => activeAuthHosts.has(hostCondition(row))), 'every /__/auth and /__/firebase rewrite targets an active contract host');
 add(authRows.every(row => {
  const domain = activeAuthHosts.get(hostCondition(row));
  return Boolean(domain) && row.destination === `https://${domain}${row.source}`;
 }), 'every auth handler rewrite targets its own contract Firebase authDomain');
 add(authRows.every(row => !String(row.source ?? '').includes(':*') || String(row.source).endsWith(':path*')), 'auth handler rewrites use only the reviewed :path* wildcard');
 add((contract.environments.planned_public.hosts ?? []).every(host => !authRows.some(row => hostCondition(row) === host)), 'planned public domains have no active auth handler rewrite');
 const staging = contract.environments.staging ?? {};
 const stagingHost = hostOf(staging.origin) ?? String(contract.stagingHost).toLowerCase();
 const stagingConfigured = staging.status === 'active' && Boolean(staging.firebaseAuthDomain);
 if (stagingConfigured) {
  const stagingRows = authRows.filter(row => hostCondition(row) === stagingHost);
  add(stagingRows.some(row => row.source === '/__/auth/:path*' && row.destination === `https://${staging.firebaseAuthDomain}/__/auth/:path*`), 'staging has its own host-scoped auth handler rewrite to its own Firebase project');
  add(stagingRows.some(row => row.source === '/__/firebase/init.json' && row.destination === `https://${staging.firebaseAuthDomain}/__/firebase/init.json`), 'staging has its own host-scoped Firebase init rewrite to its own project');
  add(stagingRows.every(row => hostCondition(row) !== productionHost && !String(row.destination ?? '').includes(production.firebaseAuthDomain)), 'staging auth rewrite never targets the production Firebase project');
 } else {
  add(!authRows.some(row => hostCondition(row) === stagingHost), 'staging auth rewrites are absent until staging Firebase is configured');
 }

 const rewritesApiProduction = rewrites.find(row => row.source === '/api/:path*' && hostCondition(row) === productionHost);
 const fallbackApi = rewrites.find(row => row.source === '/api/:path*' && hostCondition(row) === null && !row.missing);
 add(Boolean(rewritesApiProduction && rewritesApiProduction.destination?.startsWith(`${production.backendUrl}/api/`)), 'production host API rewrite targets the production backend');
 add(Boolean(fallbackApi && !String(fallbackApi.destination ?? '').includes(hostOf(production.backendUrl) ?? '??')), 'non-production hosts keep the review backend fallback');
 add(!rewrites.some(row => String(row.source ?? '').startsWith('/__') && !activeAuthHosts.has(hostCondition(row))), 'no unregistered, temporary or planned host receives auth handler rewrites');

 const headerRules = Array.isArray(vercel.headers) ? vercel.headers : [];
 const ruleCsp = entry => {
  const item = (entry?.headers ?? []).find(header => String(header?.key ?? '').toLowerCase() === 'content-security-policy');
  return item ? String(item.value ?? '') : '';
 };
 const cspRules = headerRules.map(entry => ({source: String(entry?.source ?? ''), has: entry?.has, missing: entry?.missing, csp: ruleCsp(entry)})).filter(entry => entry.csp);
 // A policy may be limited to one exact contract host. Any other condition could
 // hide a policy from this check, so it is refused.
 add(cspRules.every(entry => [entry.has, entry.missing].every(list => list === undefined || (Array.isArray(list) && list.length === 1 && list[0]?.type === 'host' && activeAuthHosts.has(String(list[0].value ?? '').toLowerCase())))), 'every Content-Security-Policy condition names one exact active contract host');
 add(cspRules.every(entry => !(sourceMatchesPath(entry.source, '/__/auth/iframe') && sourceMatchesPath(entry.source, '/'))), 'no Content-Security-Policy rule applies to both app pages and /__/auth/* helper pages');
 // Each active host is checked with the policies it is really served. It must get
 // exactly one app policy and one helper policy, and they may name only its own
 // Firebase project. An unregistered (preview) host is served the shared policy.
 const unregisteredHost = 'unregistered-preview.vercel.app';
 for (const [host, authDomain] of [...activeAuthHosts, [unregisteredHost, String(production.firebaseAuthDomain).toLowerCase()]]) {
  const label = host === productionHost ? '' : host === unregisteredHost ? 'unregistered host: ' : `${host}: `;
  const applies = (entry, pathname) => ruleAppliesTo(entry, {host, pathname});
  const appRules = cspRules.filter(entry => applies(entry, '/') && !applies(entry, '/__/auth/iframe'));
  const helperRules = cspRules.filter(entry => applies(entry, '/__/auth/iframe') && applies(entry, '/__/auth/handler') && !applies(entry, '/'));
  add(appRules.length === 1, `${label}vercel.json declares exactly one separate app Content-Security-Policy rule`);
  add(helperRules.length === 1, `${label}vercel.json declares exactly one separate Firebase auth helper Content-Security-Policy rule`);
  const appRule = appRules[0];
  const helperRule = helperRules[0];
  const appCsp = appRule?.csp ?? '';
  const helperCsp = helperRule?.csp ?? '';
  add(sourceMatchesPath(appRule?.source ?? '', '/') && sourceMatchesPath(appRule?.source ?? '', '/index.html'), `${label}app CSP applies to application and asset routes`);
  add(!sourceMatchesPath(appRule?.source ?? '', '/__/auth/iframe') && !sourceMatchesPath(appRule?.source ?? '', '/__/auth/handler'), `${label}app CSP never applies to /__/auth/* Firebase helper pages`);
  add(sourceMatchesPath(helperRule?.source ?? '', '/__/auth/iframe') && sourceMatchesPath(helperRule?.source ?? '', '/__/auth/handler') && sourceMatchesPath(helperRule?.source ?? '', '/__/auth/iframe.js') && !sourceMatchesPath(helperRule?.source ?? '', '/'), `${label}Firebase helper CSP applies only to /__/auth/* routes`);

  const appFrameSources = directiveSources(appCsp, 'frame-src');
  const appConnectSources = directiveSources(appCsp, 'connect-src');
  const appScriptSources = directiveSources(appCsp, 'script-src');
  add(appFrameSources.includes("'self'"), `${label}CSP frame-src includes 'self' for the same-origin auth iframe`);
  add(appFrameSources.includes('https://accounts.google.com'), `${label}app CSP frame-src allows Google account framing`);
  add(appFrameSources.includes(`https://${authDomain}`), `${label}app CSP frame-src allows the exact Firebase auth domain https://${authDomain}`);
  const firebaseOrigins = csp => [...String(csp).matchAll(/https?:\/\/[^\s;]*\.(?:firebaseapp\.com|web\.app)[^\s;]*/gi)].map(match => match[0].toLowerCase());
  add(firebaseOrigins(appCsp).every(source => source === `https://${authDomain}`), `${label}app CSP names only the host's own exact contract Firebase origin`);
  add(firebaseOrigins(helperCsp).every(source => source === `https://${authDomain}`), `${label}Firebase helper CSP names only the host's own exact contract Firebase origin`);
  add(!appCsp.includes('*.firebaseapp.com') && !appCsp.includes('*.vercel.app'), `${label}CSP contains no wildcard Firebase or Vercel origin`);
  add(!/frame-src[^;]*\*\.vercel\.app/.test(appCsp), `${label}CSP never trusts a wildcard Vercel preview origin`);
  add(!appFrameSources.some(source => source.includes('*')) && !appConnectSources.some(source => source.includes('*')), `${label}CSP frame-src and connect-src contain no wildcard authentication origins`);
  add(!appScriptSources.includes("'unsafe-inline'"), `${label}app CSP script-src does not allow inline scripts`);
  add(appScriptSources.includes('https://apis.google.com') && appScriptSources.includes('https://www.gstatic.com'), `${label}app CSP script-src keeps the reviewed Google sign-in scripts`);
  add(appConnectSources.includes("'self'"), `${label}CSP connect-src includes 'self' for same-origin auth handler requests`);
  add(!appConnectSources.includes('https://bursyar-api.onrender.com'), `${label}CSP connect-src still excludes the backend host`);
  add(cspDirective(appCsp, 'frame-ancestors') === "'self'", `${label}app CSP frame-ancestors is 'self'`);
  add(Boolean(helperCsp) && !helperCsp.includes('*'), `${label}Firebase helper CSP contains no wildcard origin`);
  const helperScriptSources = directiveSources(helperCsp, 'script-src');
  add(helperScriptSources.includes("'unsafe-inline'"), `${label}Firebase helper CSP allows the helper page inline bootstrap script`);
  add(helperScriptSources.includes("'self'"), `${label}Firebase helper CSP script-src includes 'self' for same-origin helper scripts`);
  add(directiveSources(helperCsp, 'frame-src').includes(`https://${authDomain}`), `${label}Firebase helper CSP frame-src allows the exact auth domain https://${authDomain}`);
  add(cspDirective(helperCsp, 'frame-ancestors') === "'self'", `${label}Firebase helper CSP frame-ancestors is 'self'`);
  add(cspDirective(helperCsp, 'object-src') === "'none'", `${label}Firebase helper CSP object-src is 'none'`);
 }

 const renderYaml = readFileSync(resolve(root, 'render.yaml'), 'utf8');
 const vars = renderVars(renderYaml);
 add(vars.FIREBASE_PROJECT_ID === production.firebaseProjectId, 'render.yaml Firebase project matches the production contract');
 add(/key:\s*FIREBASE_WEB_API_KEY\b[\s\S]{0,80}sync:\s*false/.test(renderYaml), 'render.yaml declares FIREBASE_WEB_API_KEY as a dashboard secret (sync: false)');
 add(vars.BURSYAR_ORIGIN === production.origin, 'render.yaml CORS origin matches the production contract');
 add(vars.BURSYAR_STORAGE_SCOPE === undefined || vars.BURSYAR_STORAGE_SCOPE === 'production', 'render.yaml production storage scope is production (or default)');
 add(vars.BURSYAR_ENROLLMENT_MODE === undefined || vars.BURSYAR_ENROLLMENT_MODE === 'closed_pilot', 'render.yaml does not enable public beta');
 add(vars.BURSYAR_REVIEW_PILOT_UIDS_JSON === undefined, 'render.yaml production service has no review UID allowlist');

 let workflow = '';
 try { workflow = readFileSync(resolve(root, '.github/workflows/web-checks.yml'), 'utf8'); } catch { /* checked below */ }
 add(workflow.includes('npm run validate:auth-env'), 'CI verify/release gate runs npm run validate:auth-env');
 add(workflow.includes('mission48'), 'CI has a dedicated Mission 48 authentication regression job');
 add(workflow.includes('mission50'), 'CI has dedicated Mission 50 real-SDK and real-CSP authentication regressions');

 let envExample = '';
 try { envExample = readFileSync(resolve(root, '.env.example'), 'utf8'); } catch { /* checked below */ }
 add(envExample.includes('VITE_AUTH_ENVIRONMENT='), '.env.example documents VITE_AUTH_ENVIRONMENT');
 add(envExample.includes('VITE_AUTH_HANDLER_MODE='), '.env.example documents VITE_AUTH_HANDLER_MODE');
 add(envExample.includes('VITE_AUTH_AUTHORIZED_HOSTS='), '.env.example documents VITE_AUTH_AUTHORIZED_HOSTS');
 add(envExample.includes('FIREBASE_WEB_API_KEY'), '.env.example documents FIREBASE_WEB_API_KEY');

 let packageJson = {};
 try { packageJson = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')); } catch { /* checked below */ }
 add(String(packageJson?.scripts?.build ?? '').includes('scripts/build.mjs'), 'npm run build enforces the environment guard before Vite builds');

 const mergedChecks = [...new Map(checks.map(check => [check.label, check])).values()];
 const mergedFailures = [...new Set(failures)];
 return { checks: mergedChecks, failures: mergedFailures, ownerActions: [...new Set(ownerActions)] };
}

export function main(argv = process.argv.slice(2), env = process.env) {
 const envIndex = argv.findIndex(arg => arg === '--env' || arg.startsWith('--env='));
 let environment = null;
 if (envIndex >= 0) environment = argv[envIndex].includes('=') ? argv[envIndex].split('=').slice(1).join('=') : argv[envIndex + 1];
 const json = argv.includes('--json');
 const root = rootDefault;
 const repo = validateRepository({ root, environment });
 let deployment = { checks: [], failures: [], ownerActions: [] };
 let contract = null;
 try { contract = loadContract(root); } catch { /* repository verdict already reports it */ }
 if (environment && contract) deployment = validateDeployment({ contract, environment, env });
 const checks = [...repo.checks, ...deployment.checks];
 const failures = [...new Set([...repo.failures, ...deployment.failures])];
 const ownerActions = [...new Set([...repo.ownerActions, ...deployment.ownerActions])];
 if (json) {
  console.log(JSON.stringify({ mode: environment ? 'deployment' : 'static', environment: environment ?? null, passed: failures.length === 0, checks, failures, ownerActions }, null, 2));
 } else {
  for (const check of checks) if (check.ok) console.log(`PASS ${check.label}`);
  for (const failure of failures) console.log(`FAIL ${failure}`);
  for (const action of ownerActions) console.log(`OWNER ACTION ${action}`);
  console.log(failures.length ? `\n${failures.length} auth environment check${failures.length === 1 ? '' : 's'} failed.` : '\nAuth environment contract checks passed.');
 }
 return failures.length === 0 ? 0 : 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
 process.exitCode = main();
}
