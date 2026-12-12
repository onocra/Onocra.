/** ONOCRA B55-P05D-03B-02 — inactive popularity API.
 * Deliberately no database binding, event collection, identifiers or synthetic ranks.
 * Activation requires a separately reviewed implementation and configuration.
 */
const responseHeaders = () => new Headers({
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store, max-age=0',
  'X-Content-Type-Options': 'nosniff',
});

function json(body, status = 200, extra = {}) {
  const headers = responseHeaders();
  for (const [key, value] of Object.entries(extra)) headers.set(key, value);
  return new Response(JSON.stringify(body), { status, headers });
}

const inactive = () => ({
  active: false,
  hits: [],
  comparisons: [],
  period: '',
});

export function onRequest({ request }) {
  switch (request.method) {
    case 'GET':
      return json(inactive());
    case 'HEAD':
      return new Response(null, { status: 200, headers: responseHeaders() });
    case 'POST':
      // Do not parse, persist or echo the request body. Reject all event writes.
      return json({ ...inactive(), error: 'tracking_disabled' }, 403);
    default:
      return json({ ...inactive(), error: 'method_not_allowed' }, 405, {
        Allow: 'GET, HEAD',
      });
  }
}
