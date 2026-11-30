// HTTP smoke check for a running dev/preview server (no browser).
// Usage: node scripts/smoke.mjs [baseUrl]   (default http://127.0.0.1:3000)
const base = (process.argv[2] ?? process.env.SMOKE_URL ?? 'http://127.0.0.1:3000').replace(/\/$/, '')
const checks = [
  ['/', r => r.includes('<div id="root">') && r.includes('Wessel')],
  ['/fonts/PatrickHand-Regular.ttf', (_, res) => Number(res.headers.get('content-length') ?? 1) > 0],
  ['/favicon.png', (_, res) => (res.headers.get('content-type') ?? '').includes('image')],
]
let failed = 0
for (const [path, ok] of checks) {
  try {
    const res = await fetch(base + path)
    const body = (res.headers.get('content-type') ?? '').includes('text') ? await res.text() : ''
    const pass = res.ok && ok(body, res)
    console.log(`${pass ? 'ok  ' : 'FAIL'} ${res.status} ${path}`)
    if (!pass) failed++
  } catch (e) { console.log(`FAIL ${path} ${e}`); failed++ }
}
process.exit(failed ? 1 : 0)
