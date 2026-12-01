import { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';

export class HomePage extends BasePage {
  readonly primaryCta: Locator;
  readonly secondaryCta: Locator;

  constructor(page: Page) {
    super(page, '/');
    const main = page.getByRole('main');
    this.primaryCta = main.getByRole('link', { name: 'Book a Platform Demo' }).first();
    this.secondaryCta = main.getByRole('link', { name: /How It Works/ }).first();
  }
}
