import { expect, test } from '@playwright/test';

test('documentation search navigates to a component with the keyboard', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Control+k');
  const dialog = page.getByRole('dialog', { name: 'Search documentation' });
  await expect(dialog).toBeVisible();
  const search = dialog.getByRole('searchbox');
  await expect(search).toBeFocused();
  await search.fill('data table');
  await expect(dialog.getByRole('link')).toHaveCount(1);
  await search.press('ArrowDown');
  await expect(dialog.getByRole('link', { name: /Data table/ })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#data-table$/);
  await expect(dialog).toBeHidden();
  await expect(page.locator('#data-table')).toBeFocused();
});

test('tabs, menus, and autocomplete can be operated without a pointer', async ({ page }) => {
  await page.goto('/#tabs');
  const profile = page.getByRole('tab', { name: 'Profile' });
  await profile.focus();
  await profile.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Security' })).toBeFocused();
  await expect(page.getByRole('tabpanel', { name: 'Security' })).toContainText('password');

  const menu = page.getByRole('button', { name: 'Project actions' });
  await menu.focus();
  await menu.press('ArrowDown');
  await expect(page.getByRole('menuitem', { name: 'Rename' })).toBeFocused();
  await page.keyboard.press('End');
  await expect(page.getByRole('menuitem', { name: 'Archive' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toBeHidden();
  await expect(menu).toBeFocused();

  const city = page.getByRole('combobox', { name: 'Office location' });
  await city.fill('lond');
  await city.press('ArrowDown');
  await expect(page.getByRole('option', { name: 'London' })).toHaveAttribute('aria-selected', 'true');
  await city.press('Enter');
  await expect(city).toHaveValue('London');
  await expect(city).toHaveAttribute('aria-expanded', 'false');
});

test('dialog restores focus and the toast offers a working undo action', async ({ page }) => {
  await page.goto('/#dialogs');
  const opener = page.getByRole('button', { name: 'Archive project' });
  await opener.click();
  const dialog = page.getByRole('dialog', { name: 'Archive this project?' });
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();

  await page.getByRole('button', { name: 'Show with undo' }).click();
  const notifications = page.getByRole('region', { name: 'Notifications' });
  await notifications.getByRole('button', { name: 'Undo' }).click();
  await expect(notifications.getByText('Project restored')).toBeVisible();
  await expect(notifications.getByText('Project archived')).toHaveCount(0);
});

test('table filters, sorts and keeps selection across pages', async ({ page }) => {
  await page.goto('/#data-table');
  const section = page.getByRole('region', { name: 'Data table' });
  const table = section.getByRole('table', { name: 'Projects' });
  await table.getByRole('checkbox', { name: 'Select Atlas' }).check();
  await section.getByRole('button', { name: 'Next' }).click();
  await expect(table.getByText('Atlas', { exact: true })).toHaveCount(0);
  await expect(section.getByText('1 selected')).toBeVisible();
  await section.getByRole('button', { name: 'Previous' }).click();
  await expect(table.getByRole('checkbox', { name: 'Select Atlas' })).toBeChecked();

  const filter = section.getByRole('searchbox', { name: 'Filter Projects' });
  await filter.fill('platform active');
  await expect(table.locator('tbody tr')).toHaveCount(4);
  const tasks = table.getByRole('columnheader', { name: 'Tasks' });
  await tasks.getByRole('button').click();
  await expect(tasks).toHaveAttribute('aria-sort', 'ascending');
  await expect(table.locator('tbody tr').first()).toContainText('Atlas');
  await filter.fill('no matching project');
  await expect(table.getByText('No rows match your filter.')).toBeVisible();
});

test('mobile docs keep the page within the viewport and persist a chosen theme', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Get started' })).toHaveCSS('color', 'rgb(255, 255, 255)');
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
  await page.getByLabel('Color theme').selectOption('dark');
  await expect(page.locator('html')).toHaveAttribute('data-bu-theme', 'dark');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(23, 19, 33)');
  await page.reload();
  await expect(page.getByLabel('Color theme')).toHaveValue('dark');
  await page.getByLabel('Color theme').selectOption('light');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(248, 248, 252)');
});
