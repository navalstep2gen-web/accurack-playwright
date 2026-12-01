import { test, expect } from '../../fixtures/test-fixtures';
import { BasePage } from '../../pages/BasePage';

// E2E-2. One independent test per link, generated from this table.
const NAV_LINKS = [
  { link: 'Home', url: '/', heading: /Manage Inspections/ },
  { link: 'How It Works', url: '/how-it-works', heading: 'How Accurack Works' },
  { link: 'Features', url: '/features', heading: 'Everything You Need' },
  { link: 'Pricing', url: '/pricing', heading: /Simple Pricing/ },
  { link: 'Compliance', url: '/compliance', heading: 'Compliance Made Simple' },
  { link: 'Blog', url: '/blog', heading: 'Insights & Resources' },
  { link: 'Contact', url: '/contact', heading: 'Contact Us' },
  { link: 'Book a Platform Demo', url: '/demo', heading: 'See Accurack in Action' },
];

test.describe('E2E-2: navigation and routing', () => {
  for (const { link, url, heading } of NAV_LINKS) {
    test(`nav link "${link}" opens ${url}`, async ({ cleanPage }) => {
      // Start somewhere other than the target so every click is a real navigation.
      const start = new BasePage(cleanPage, url === '/pricing' ? '/' : '/pricing');
      await start.goto();

      const response = await test.step(`click "${link}"`, () => start.clickNavLink(link));

      await test.step('destination URL, status and heading are correct', async () => {
        expect(response.status()).toBe(200);
        await expect(cleanPage).toHaveURL(url);
        await expect(start.heading).toHaveText(heading);
      });
    });
  }
});
