import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

for (const theme of ['light', 'dark']) {
  test(`documentation passes automated accessibility checks in ${theme} mode`, async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Color theme').selectOption(theme);
    const scan = () => new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();

    const { violations } = await scan();
    expect(violations).toEqual([]);

    await page.getByRole('button', { name: 'Search docs' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    const search = await scan();
    expect(search.violations).toEqual([]);
  });
}
