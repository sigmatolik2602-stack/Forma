import tls from 'node:tls';
import { EnvHttpProxyAgent } from 'undici';

let agent;
export function providerFetch(url, options) {
  if (!(process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy)) {
    return fetch(url,options);
  }
  if (!agent) {
    const ca=tls.getCACertificates
      ? [...new Set([...tls.getCACertificates('default'),...tls.getCACertificates('system')])]
      : undefined;
    agent=new EnvHttpProxyAgent({requestTls:{ca},proxyTls:{ca}});
  }
  return fetch(url,{...options,dispatcher:agent});
}
