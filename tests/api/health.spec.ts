import { test, expect } from '../../fixtures/test-fixtures';
import { BASE_URL } from '../../playwright.config';

// API-1 uses only the `request` fixture: plain HTTP calls, no browser.
test('API-1: health check, headers and negative route', async ({ request }) => {
  await test.step('GET / returns 200 HTML in under 2000 ms', async () => {
    const started = Date.now();
    const res = await request.get('/');
    const elapsed = Date.now() - started;

    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toContain('text/html');
    expect(elapsed, `response took ${elapsed} ms`).toBeLessThan(2000);
  });

  await test.step('robots.txt is served as plain text and allows normal crawlers', async () => {
    const res = await request.get('/robots.txt');
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toContain('text/plain');
    // The site blocks AI crawlers, but search engines (the "User-agent: *" group) must stay allowed.
    const body = await res.text();
    const start = body.indexOf('User-agent: *');
    expect(start, 'robots.txt has a User-agent: * group').toBeGreaterThanOrEqual(0);
    const next = body.indexOf('User-agent:', start + 1);
    const wildcardGroup = body.slice(start, next === -1 ? undefined : next);
    expect(wildcardGroup).toMatch(/^Allow: \/\s*$/m);
    expect(wildcardGroup).not.toMatch(/^Disallow: \/\s*$/m);
  });

  await test.step('unknown route returns 404, not 200 or 500', async () => {
    const res = await request.get('/non-existent-test-route');
    expect(res.status()).toBe(404);
  });
});

test.describe('API-1b: transport, security headers and routing', () => {
  test('plain http:// redirects permanently to https://', async ({ request }) => {
    const httpUrl = BASE_URL.replace(/^https:/, 'http:');
    const res = await request.get(httpUrl, { maxRedirects: 0 });
    expect(res.status()).toBe(301);
    expect(res.headers()['location']).toMatch(/^https:\/\//);
  });

  test('security headers are present', async ({ request }) => {
    const headers = (await request.get('/')).headers();
    await test.step('HSTS is on and covers subdomains', async () => {
      const hsts = headers['strict-transport-security'] ?? '';
      expect(Number(/max-age=(\d+)/.exec(hsts)?.[1] ?? 0)).toBeGreaterThan(0);
      expect(hsts).toContain('includeSubDomains');
    });
    await test.step('MIME sniffing is disabled', async () => {
      expect(headers['x-content-type-options']).toBe('nosniff');
    });
    await test.step('a referrer policy is set', async () => {
      expect(headers['referrer-policy']).toBeTruthy();
    });
  });

  test('unknown blog post returns 404', async ({ request }) => {
    expect((await request.get('/blog/no-such-post')).status()).toBe(404);
  });
});

// Known bugs, found on 2026-12-01. test.fail() means "this is EXPECTED to fail":
// the run stays green while the bug exists, and Playwright flags it the day it gets fixed.
test.describe('API-1c: known site bugs', () => {
  test('www. subdomain should work or redirect (currently Cloudflare 521)', async ({ request }) => {
    test.skip(!BASE_URL.includes('accurack.com.au'), 'production-only check');
    test.fail(true, 'BUG: https://www.accurack.com.au returns 521 "web server is down"');
    const res = await request.get(BASE_URL.replace('://', '://www.'), { maxRedirects: 0 });
    expect(res.status()).toBeLessThan(400);
  });

  test('pages should be protected against clickjacking', async ({ request }) => {
    test.fail(true, 'GAP: no X-Frame-Options header and no CSP frame-ancestors');
    const headers = (await request.get('/')).headers();
    const protectedByXfo = /deny|sameorigin/i.test(headers['x-frame-options'] ?? '');
    const protectedByCsp = /frame-ancestors/i.test(headers['content-security-policy'] ?? '');
    expect(protectedByXfo || protectedByCsp).toBe(true);
  });

  test('HSTS "preload" should come with a max-age of at least 1 year', async ({ request }) => {
    test.fail(true, 'GAP: header says preload but max-age=10886400 (126 days); the preload list requires 31536000');
    const hsts = (await request.get('/')).headers()['strict-transport-security'] ?? '';
    test.skip(!hsts.includes('preload'), 'preload not requested');
    expect(Number(/max-age=(\d+)/.exec(hsts)?.[1] ?? 0)).toBeGreaterThanOrEqual(31_536_000);
  });

  test('sitemap.xml should exist for search engines', async ({ request }) => {
    test.fail(true, 'GAP: /sitemap.xml returns 404');
    expect((await request.get('/sitemap.xml')).status()).toBe(200);
  });
});
