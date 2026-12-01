import { test, expect } from '../../fixtures/test-fixtures';
import { HomePage } from '../../pages/HomePage';

// E2E-1. `cleanPage` fails this test afterwards if any JS error or 5xx response happened.
test('E2E-1: home page renders hero and CTA with zero runtime errors', async ({ cleanPage }) => {
  const home = new HomePage(cleanPage);

  await test.step('page loads with the right title', async () => {
    const res = await home.goto();
    expect(res?.status()).toBe(200);
    await expect(cleanPage).toHaveTitle('Home | Accurack');
  });

  await test.step('hero section and primary CTA are visible', async () => {
    await expect(home.heading).toContainText('Manage Inspections');
    await expect(home.primaryCta).toBeVisible();
    await expect(home.primaryCta).toHaveAttribute('href', '/demo');
    await expect(home.secondaryCta).toBeVisible();
  });

  await test.step('scroll to the footer so lazy-loaded sections and assets load too', async () => {
    await home.footer.scrollIntoViewIfNeeded();
    await expect(home.footer).toBeVisible();
  });

  await test.step('primary CTA opens the demo page', async () => {
    await home.primaryCta.click();
    await expect(cleanPage).toHaveURL('/demo');
    await expect(home.heading).toHaveText('See Accurack in Action');
  });
});
