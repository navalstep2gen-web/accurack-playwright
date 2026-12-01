import { Locator, Page } from '@playwright/test';
import { EnquiryFormPage } from './EnquiryFormPage';

export class DemoPage extends EnquiryFormPage {
  static readonly endpoint = '**/DemoEnquiry/submit';
  readonly companyType: Locator;
  readonly deployment: Locator;

  constructor(page: Page, plan?: 'standard' | 'white-label') {
    super(page, plan ? `/demo?plan=${plan}` : '/demo', {
      submit: 'Request Demo',
      sending: 'Submitting...',
      success: 'Demo Request Received!',
    });
    this.companyType = page.getByLabel('Company Type');
    this.deployment = page.getByLabel('Preferred deployment');
  }

  improvement(area: string): Locator {
    return this.page.getByRole('checkbox', { name: area });
  }
}
