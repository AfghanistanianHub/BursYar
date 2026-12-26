// Local synthetic evidence for Mission 37. No network, no hosted service and no
// real client address is used. The addresses are RFC 5737 documentation ranges
// and private proxy stand-ins. Output goes to stdout.
//   node verification/mission37-local-probe.mjs [--baseline=<extracted-baseline-dir>]
import {writeFileSync} from 'node:fs';
import * as fixed from '../engine/request-limits.js';

const baselineArg=process.argv.find(arg=>arg.startsWith('--baseline='));
const baseline=baselineArg?await import(`${baselineArg.slice('--baseline='.length).replace(/\/$/,'')}/engine/request-limits.js`):null;
const outArg=process.argv.find(arg=>arg.startsWith('--out='));
const req=(xff,peer='10.25.100.135',extra={})=>({headers:{...(xff===undefined?{}:{'x-forwarded-for':xff}),...extra},socket:{remoteAddress:peer}});
const shapes={
 direct_forged_prefix:req('203.0.113.250, 198.51.100.23, 10.25.100.135'),
 vercel_rewritten_short:req('198.51.100.23, 10.25.100.135'),
 vercel_rewritten_with_edge:req('198.51.100.23, 192.0.2.44, 10.25.100.135')
};
const output={
 notice:'Synthetic RFC 5737 and private addresses only. The real client is 198.51.100.23; 203.0.113.250 is a forged prefix; 10.25.100.135 and 192.0.2.44 stand in for proxy or edge hops. Not a hosted measurement.',
 baseline:null,
 fixed:{}
};
if(baseline){
 output.baseline={static_hop_table:{}};
 for(let hops=0;hops<=5;hops++){
  const row={};
  for(const [name,r] of Object.entries(shapes))row[name]=baseline.clientAddress(r,hops);
  output.baseline.static_hop_table[`hops_${hops}`]=row;
 }
}
const proxied=fixed.createRequestLimits({BURSYAR_CLIENT_ADDRESS_MODE:'proxied',BURSYAR_TRUSTED_PROXY_CIDRS:'10.25.0.0/16,192.0.2.0/24'});
output.fixed.proxied={policy:{mode:proxied.clientAddress.mode,invalid:proxied.invalid},results:{}};
for(const [name,r] of Object.entries(shapes))output.fixed.proxied.results[name]=fixed.clientAddress(r,proxied.clientAddress);
output.fixed.proxied.untrustedPeer=fixed.clientAddress(req('198.51.100.23, 10.25.100.135','203.0.113.77'),proxied.clientAddress);
output.fixed.proxied.trustedOnlyChain=fixed.clientAddress(req('10.25.100.135, 10.25.101.2'),proxied.clientAddress);
output.fixed.proxied.malformedSuffix=fixed.clientAddress(req('198.51.100.23, not-an-ip'),proxied.clientAddress);
output.fixed.proxied.missingHeader=fixed.clientAddress(req(undefined),proxied.clientAddress);
output.fixed.proxied.ipv6Chain=fixed.clientAddress(req('2001:db8::10, 10.25.100.135'),proxied.clientAddress);
output.fixed.proxied.mappedAlias=fixed.clientAddress(req('::ffff:198.51.100.23, 10.25.100.135'),proxied.clientAddress);
const ipv6Proxy=fixed.createRequestLimits({BURSYAR_CLIENT_ADDRESS_MODE:'proxied',BURSYAR_TRUSTED_PROXY_CIDRS:'10.25.0.0/16,2001:db8:ffff::/48'});
output.fixed.proxied.ipv6TrustedProxySkipped=fixed.clientAddress(req('2001:db8::10, 2001:db8:ffff::1, 10.25.100.135'),ipv6Proxy.clientAddress);

const off=fixed.createRequestLimits({});
output.fixed.off={policy:off.clientAddress.mode,resultWithForwarded:fixed.clientAddress(shapes.direct_forged_prefix,off.clientAddress)};
const retired=fixed.createRequestLimits({BURSYAR_TRUSTED_PROXY_HOPS:'2'});
output.fixed.retired_hops={policy:retired.clientAddress.mode,invalid:retired.invalid,result:fixed.clientAddress(shapes.direct_forged_prefix,retired.clientAddress)};
const renderSocket=fixed.createRequestLimits({BURSYAR_CLIENT_ADDRESS_MODE:'socket',RENDER:'true'});
output.fixed.render_socket={policy:renderSocket.clientAddress.mode,invalid:renderSocket.invalid,result:fixed.clientAddress(req(undefined,'198.51.100.23'),renderSocket.clientAddress)};
const socket=fixed.createRequestLimits({BURSYAR_CLIENT_ADDRESS_MODE:'socket'});
output.fixed.socket={policy:socket.clientAddress.mode,resultWithForwarded:fixed.clientAddress(req('203.0.113.250, 10.25.100.135','198.51.100.23'),socket.clientAddress)};
const secret='synthetic-ingress-secret-for-probe-0123456789abcdef';
const ingress=fixed.createRequestLimits({BURSYAR_CLIENT_ADDRESS_MODE:'ingress',BURSYAR_INGRESS_SECRET:secret});
const ingressReq=headers=>req(headers['x-forwarded-for'],'10.25.100.135',headers);
output.fixed.ingress={policy:ingress.clientAddress.mode,
 explicit:fixed.clientAddress(ingressReq({'x-bursyar-ingress-secret':secret,'x-bursyar-client-ip':'198.51.100.23','x-forwarded-for':'203.0.113.250'}),ingress.clientAddress),
 xffOnlyRejected:fixed.clientAddress(ingressReq({'x-bursyar-ingress-secret':secret,'x-forwarded-for':'198.51.100.23, 10.25.100.135'}),ingress.clientAddress),
 missingSecret:fixed.clientAddress(ingressReq({'x-bursyar-client-ip':'198.51.100.23'}),ingress.clientAddress),
 wrongSecret:fixed.clientAddress(ingressReq({'x-bursyar-ingress-secret':`${secret}x`,'x-bursyar-client-ip':'198.51.100.23'}),ingress.clientAddress),
 authorized:{withSecret:fixed.ingressAuthorized(ingressReq({'x-bursyar-ingress-secret':secret}),ingress.clientAddress),withoutSecret:fixed.ingressAuthorized(ingressReq({}),ingress.clientAddress)}};
output.fixed.bucket_keys={
 ipv4:fixed.clientBucketKey('198.51.100.23'),
 ipv6:fixed.clientBucketKey('2001:db8:1:2::1'),
 ipv6Same64:fixed.clientBucketKey('2001:db8:1:2::ffff'),
 ipv6Other64:fixed.clientBucketKey('2001:db8:1:3::1')
};
for(const [name,env] of Object.entries({
 bad_mode:{BURSYAR_CLIENT_ADDRESS_MODE:'trust-all'},
 bad_cidr:{BURSYAR_CLIENT_ADDRESS_MODE:'proxied',BURSYAR_TRUSTED_PROXY_CIDRS:'0.0.0.0/0'},
 trailing_comma:{BURSYAR_CLIENT_ADDRESS_MODE:'proxied',BURSYAR_TRUSTED_PROXY_CIDRS:'10.25.0.0/16,'},
 short_secret:{BURSYAR_CLIENT_ADDRESS_MODE:'ingress',BURSYAR_INGRESS_SECRET:'too-short'}
})){
 const limits=fixed.createRequestLimits(env);
 output.fixed[`invalid_${name}`]={policy:limits.clientAddress.mode,invalid:limits.invalid,result:fixed.clientAddress(shapes.direct_forged_prefix,limits.clientAddress)};
}
const text=JSON.stringify(output,null,2);
if(outArg)writeFileSync(outArg.slice('--out='.length),`${text}\n`,'utf8');
process.stdout.write(`${text}\n`);
