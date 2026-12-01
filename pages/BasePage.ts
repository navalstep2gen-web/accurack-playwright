import { Locator, Page, Response } from '@playwright/test';

/** Parts every Accurack page shares: top nav bar, mobile burger, H1 and footer. */
export class BasePage {
  readonly burger: Locator;
  readonly navBar: Locator;
  readonly heading: Locator;
  readonly footer: Locator;

  constructor(readonly page: Page, readonly path = '/') {
    this.burger = page.getByRole('button', { name: 'Toggle navigation' });
    // The footer also contains link lists, so pick the nav that holds the logo link.
    // (Not the burger: it is display:none on desktop, and role locators ignore hidden elements.)
    this.navBar = page
      .getByRole('navigation')
      .filter({ has: page.getByRole('link', { name: 'Accurack home' }) });
    this.heading = page.getByRole('heading', { level: 1 });
    this.footer = page.getByRole('contentinfo');
  }

  goto(): Promise<Response | null> {
    return this.page.goto(this.path);
  }

  navLink(name: string): Locator {
    return this.navBar.getByRole('link', { name, exact: true });
  }

  /** Clicks a nav link and returns the HTTP response of the page it lands on. */
  async clickNavLink(name: string): Promise<Response> {
    const navigation = this.page.waitForResponse(
      (r) => r.request().isNavigationRequest() && r.request().frame() === this.page.mainFrame()
    );
    await this.navLink(name).click();
    return navigation;
  }

  async footerLinkHrefs(): Promise<string[]> {
    const hrefs = await this.footer
      .getByRole('link')
      .evaluateAll((links) => links.map((a) => a.getAttribute('href') ?? ''));
    return [...new Set(hrefs)];
  }

  async imageSources(): Promise<string[]> {
    const srcs = await this.page
      .getByRole('img')
      .evaluateAll((imgs) => imgs.map((img) => (img as HTMLImageElement).currentSrc || (img as HTMLImageElement).src));
    return [...new Set(srcs.filter(Boolean))];
  }

  appStoreLinks(): Locator {
    return this.page.getByRole('link', { name: /google play|app store/i });
  }

  hasHorizontalOverflow(): Promise<boolean> {
    return this.page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
  }
}
