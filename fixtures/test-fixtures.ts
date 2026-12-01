import { test as base, expect, Page, Request, Route } from '@playwright/test';

/** Controls the fake enquiry backend and records what the browser tried to send it. */
export type FormMock = {
  respondWith(status: number, body?: object): void;
  /** Simulate the backend being unreachable (DNS/connection failure). */
  failNetwork(): void;
  /**
   * Simulate a slow server: requests stay "in flight" until the returned function is called,
   * which then answers them with whatever respondWith()/failNetwork() set last.
   */
  holdReplies(): () => Promise<void>;
  readonly requests: Request[];
  lastPayload(): Record<string, unknown>;
};

type Fixtures = {
  /** A normal page that FAILS the test afterwards if any uncaught JS error or 5xx response happened. */
  cleanPage: Page;
  /** A page in a 375x812 phone-sized touch context. */
  mobilePage: Page;
  /** Intercepts every call to the enquiry backend so no real form is ever submitted. */
  formMock: FormMock;
};

export const test = base.extend<Fixtures>({
  cleanPage: async ({ page }, use) => {
    const problems: string[] = [];
    page.on('pageerror', (err) => problems.push(`pageerror: ${err.message}`));
    page.on('response', (res) => {
      if (res.status() >= 500) problems.push(`${res.status()} ${res.url()}`);
    });

    await use(page);

    expect(problems, 'uncaught page errors or 5xx responses').toEqual([]);
  },

  mobilePage: async ({ browser, baseURL }, use) => {
    const context = await browser.newContext({
      baseURL,
      viewport: { width: 375, height: 812 },
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    await use(page);
    await context.close();
  },

  formMock: async ({ page }, use) => {
    let reply: { status: number; body: object } | 'network-failure' = { status: 200, body: { succeeded: true } };
    const requests: Request[] = [];
    let holding = false;
    const held: Route[] = [];

    const answer = (route: Route) =>
      reply === 'network-failure'
        ? route.abort('failed')
        : route.fulfill({ status: reply.status, json: reply.body });

    // Catch EVERYTHING sent to the backend host, not just the two known endpoints,
    // so an unexpected request can never reach production either.
    await page.route('https://platform.accurack.com.au/**', async (route) => {
      requests.push(route.request());
      if (holding) held.push(route);
      else await answer(route);
    });

    await use({
      holdReplies() {
        holding = true;
        return async () => {
          holding = false;
          // A held request may already have been cancelled by the page (e.g. its own timeout).
          for (const route of held.splice(0)) await answer(route).catch(() => {});
        };
      },
      respondWith(status, body = status < 400 ? { succeeded: true } : { error: 'Internal Server Error' }) {
        reply = { status, body };
      },
      failNetwork() {
        reply = 'network-failure';
      },
      requests,
      lastPayload: () => requests[requests.length - 1]?.postDataJSON(),
    });

    // Requests a test left on hold must not error out during teardown.
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  },
});

export { expect };
