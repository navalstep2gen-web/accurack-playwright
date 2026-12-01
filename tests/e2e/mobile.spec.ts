import { test, expect } from '../../fixtures/test-fixtures';
import { HomePage } from '../../pages/HomePage';

// E2E-4. `mobilePage` is a 375x812 touch-screen context.
test('E2E-4: mobile menu toggles and the page has no horizontal overflow', async ({ mobilePage }) => {
  const home = new HomePage(mobilePage);
  await home.goto();

  await test.step('burger is shown and the menu starts closed', async () => {
    await expect(home.burger).toBeVisible();
    await expect(home.navLink('Pricing')).toBeHidden();
  });

  await test.step('tapping the burger opens the menu', async () => {
    await home.burger.click();
    await expect(home.burger).toHaveAttribute('aria-expanded', 'true');
    await expect(home.navLink('Pricing')).toBeVisible();
  });

  await test.step('tapping it again closes the menu', async () => {
    await home.burger.click();
    await expect(home.burger).toHaveAttribute('aria-expanded', 'false');
    await expect(home.navLink('Pricing')).toBeHidden();
  });

  await test.step('page is no wider than the screen (scrollWidth <= clientWidth)', async () => {
    expect(await home.hasHorizontalOverflow()).toBe(false);
  });

  await test.step('a menu link navigates on mobile', async () => {
    await home.burger.click();
    await home.navLink('Pricing').click();
    await expect(mobilePage).toHaveURL('/pricing');
  });
});
