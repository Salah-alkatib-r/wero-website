const routes = { staff: 'POST', 'staff-google': 'GET', google: 'GET', 'google-gift': 'POST', callback: 'GET', session: 'GET', order: 'POST', 'order-retry': 'POST', withdraw: 'POST',
  'wallet-convert': 'POST', 'gem-deposit': 'POST', subscription: 'POST', logout: 'POST' };

export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  const name = url.pathname.split('/').at(-1);
  const headers = new Headers({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff' });
  const reject = (status, error) => Response.json({ ok: false, error }, { status, headers });
  if (!Object.hasOwn(routes, name) || url.pathname !== `/account-api/${name}`) return reject(404, 'not-found');
  if (request.method !== routes[name]) return reject(405, 'method-not-allowed');
  if (url.origin !== 'https://werochat.app') return reject(403, 'invalid-origin');
  const origin = request.headers.get('Origin');
  if (name === 'staff') {
    if (request.headers.has('Origin') || request.headers.has('Sec-Fetch-Site')) return reject(403, 'invalid-origin');
    if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return reject(415, 'invalid-content');
  } else if ((origin && origin !== url.origin) || (request.method === 'POST' && origin !== url.origin)) return reject(403, 'invalid-origin');
  if (typeof env.WERO_ACCOUNT_PROXY_KEY !== 'string' || env.WERO_ACCOUNT_PROXY_KEY.length < 32) return reject(503, 'account-unavailable');
  const outbound = new Headers({ 'X-Wero-Account-Proxy': env.WERO_ACCOUNT_PROXY_KEY });
  for (const field of (name === 'staff' ? ['content-type'] : ['cookie', 'content-type', 'origin', 'x-wero-csrf'])) {
    if (request.headers.has(field)) outbound.set(field, request.headers.get(field));
  }
  // The public proxy forwards one fixed namespace to the official origin.
  try {
    const result = await fetch('https://api.werochat.app' + url.pathname + url.search, { method: request.method, headers: outbound,
      body: request.method === 'POST' ? request.body : undefined, redirect: 'manual' });
    for (const key of ['location', 'content-type']) if (result.headers.has(key)) headers.set(key, result.headers.get(key));
    const cookies = result.headers.getSetCookie?.() ?? result.headers.getAll('Set-Cookie');
    for (const cookie of cookies) headers.append('Set-Cookie', cookie);
    return new Response(result.body, { status: result.status, headers });
  } catch { return reject(502, 'account-unavailable'); }
}
