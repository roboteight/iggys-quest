/* Runs on Cloudflare for /music/* only (see wrangler.jsonc), copied from Vector Run. Static assets always answer with the whole file, but
   Safari asks for audio in pieces and may refuse to play without them, and players need them to skip ahead. This
   answers those range requests with just the piece asked for. Anything else passes straight through. */

/** the first and last byte asked for; null to send the whole file (no range, or one we don't handle); 'bad' if it
    lies past the end */
export function rangeOf(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec((header ?? '').trim());
  if (!m || (!m[1] && !m[2])) return null;
  /* "-500" is the last 500 bytes */
  if (!m[1]) return Number(m[2]) && size ? [Math.max(0, size - Number(m[2])), size - 1] : 'bad';
  const a = Number(m[1]),
    b = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (m[2] && Number(m[2]) < a) return null;
  return a >= size ? 'bad' : [a, b];
}

export default {
  async fetch(req, env) {
    const res = await env.ASSETS.fetch(req);
    /* the site answers an unknown address with the app's page (its routes, like /play/rooftops, live in the page), so a
       song that isn't there would come back as that page: say "not found" instead */
    if (res.status === 200 && (res.headers.get('content-type') ?? '').startsWith('text/html'))
      return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
    if (res.status !== 200 || (req.method !== 'GET' && req.method !== 'HEAD')) return res;
    const h = new Headers(res.headers),
      range = req.headers.get('range'),
      same = req.headers.get('if-range');
    h.set('accept-ranges', 'bytes');
    if (req.method === 'HEAD' || !range || (same && same !== h.get('etag'))) return new Response(res.body, { status: 200, headers: h });
    /* (the asset's reply doesn't say how long it is, so the song, about 4 MB, is read in to measure and cut) */
    const song = await res.arrayBuffer(),
      size = song.byteLength,
      r = rangeOf(range, size);
    h.delete('content-length');
    if (!r) return new Response(song, { status: 200, headers: h });
    if (r === 'bad') {
      h.set('content-range', `bytes */${size}`);
      return new Response(null, { status: 416, headers: h });
    }
    h.set('content-range', `bytes ${r[0]}-${r[1]}/${size}`);
    return new Response(song.slice(r[0], r[1] + 1), { status: 206, headers: h });
  },
};
