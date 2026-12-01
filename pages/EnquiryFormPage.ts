import { expect, Locator, Page, Response } from '@playwright/test';
import { BasePage } from './BasePage';

export type Enquiry = { name: string; email: string; company: string; phone: string };

/** Shared behaviour of the Contact and Demo forms (same fields, same validation, same backend). */
export class EnquiryFormPage extends BasePage {
  readonly name: Locator;
  readonly email: Locator;
  readonly company: Locator;
  readonly phone: Locator;
  readonly submit: Locator;
  /** The same button while a request is in flight: disabled, with a "Sending..." style label. */
  readonly sendingButton: Locator;
  readonly successHeading: Locator;
  readonly errorBanner: Locator;

  constructor(page: Page, path: string, labels: { submit: string; sending: string; success: string }) {
    super(page, path);
    this.name = page.getByLabel('Name *');
    this.email = page.getByLabel('Email *');
    this.company = page.getByLabel('Company *');
    this.phone = page.getByLabel('Phone *');
    this.submit = page.getByRole('button', { name: labels.submit });
    this.sendingButton = page.getByRole('button', { name: labels.sending });
    this.successHeading = page.getByRole('heading', { name: labels.success });
    this.errorBanner = page.getByText('Something went wrong. Please try again.');
  }

  /**
   * The form is a React "island" that Astro only hydrates once it scrolls into view.
   * Typing before hydration gets wiped when React takes over, so wait for it first.
   * (Astro removes the `ssr` attribute from <astro-island> when hydration finishes.)
   */
  async goto(): Promise<Response | null> {
    const response = await super.goto();
    await this.submit.scrollIntoViewIfNeeded();
    const island = this.page.locator('astro-island', { has: this.submit });
    await expect(island).not.toHaveAttribute('ssr');
    return response;
  }

  fieldError(message: string): Locator {
    return this.page.getByText(message, { exact: true });
  }

  /** The form validates a field when focus leaves it, like a real user tabbing through. */
  async leaveField(field: Locator, value = ''): Promise<void> {
    await field.fill(value);
    await field.press('Tab');
  }

  /** Fills every field the form requires (subclasses add their own extra required fields). */
  async fillRequired(data: Enquiry): Promise<void> {
    await this.name.fill(data.name);
    await this.email.fill(data.email);
    await this.company.fill(data.company);
    await this.phone.fill(data.phone);
  }
}
