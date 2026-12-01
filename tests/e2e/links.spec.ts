import { test, expect } from '../../fixtures/test-fixtures';
import { HomePage } from '../../pages/HomePage';

// E2E-3. Links are read from the rendered page, then each one is checked with `request`
// (a cheap HTTP call) instead of clicking through every page.
test('E2E-3: footer, app-store and image links resolve cleanly', async ({ page, request }) => {
  const home = new HomePage(page);
  await home.goto();
  await home.footer.scrollIntoViewIfNeeded();

  await test.step('every footer link has a valid href that returns 200', async () => {
    const hrefs = await home.footerLinkHrefs();
    expect(hrefs).toEqual(expect.arrayContaining(['/privacy', '/terms', '/contact', '/demo']));
    for (const href of hrefs) {
      expect(href, 'footer link must not be empty or "#"').toMatch(/^\/|^https?:\/\//);
      const res = await request.get(href);
      expect(res.status(), href).toBe(200);
    }
  });

  await test.step('Google Play / App Store links (if present) point to the real stores', async () => {
    const storeLinks = home.appStoreLinks();
    const count = await storeLinks.count();
    if (count === 0) {
      // The site has no store badges today (checked 2026-12-01). Record it in the report instead of failing.
      test.info().annotations.push({ type: 'note', description: 'No Google Play / App Store links found on the site' });
      return;
    }
    for (const href of await storeLinks.evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''))) {
      expect(href).toMatch(/^https:\/\/(play\.google\.com|apps\.apple\.com)\//);
      expect((await request.get(href)).status(), href).toBeLessThan(400);
    }
  });

  await test.step('every image on the page loads', async () => {
    const sources = await home.imageSources();
    expect(sources.length).toBeGreaterThan(0);
    for (const src of sources) {
      const res = await request.get(src);
      expect(res.status(), src).toBe(200);
      expect(res.headers()['content-type'], src).toMatch(/^image\//);
    }
  });
});
