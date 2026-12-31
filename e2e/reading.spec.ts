import { expect, test } from '@playwright/test';
import { boot } from './gate';

const dois = ['10.1002/j.1538-7305.1950.tb00463.x', '10.1137/0108018', '10.1109/TIT.1964.1053661', '10.1145/359168.359176', '10.1145/358746.358762', '10.1007/3-540-45465-9_21', '10.1109/TIT.1978.1055873', '10.1109/18.641542', '10.1007/978-3-662-04722-4'];

test('Further reading is initially visible outside main with pinned links in order', async ({ page }) => {
  await boot(page, 'dark');
  const section = page.locator('#further-reading');
  await expect(section).toBeVisible();
  await expect(section.getByRole('heading', { name: 'Further reading' })).toBeVisible();
  expect(await section.evaluate((node) => node.closest('main'))).toBeNull();
  await expect(section.locator('li')).toHaveCount(10);
  const links = section.locator('a[href^="https://doi.org/"]');
  await expect(links).toHaveCount(dois.length);
  expect(await links.evaluateAll((nodes) => nodes.map((node) => ({ text: node.textContent, href: (node as HTMLAnchorElement).href })))).toEqual(
    dois.map((doi) => ({ text: `doi:${doi}`, href: `https://doi.org/${doi}` })),
  );

  await page.getByRole('tab', { name: 'Challenge', exact: true }).click();
  await expect(page.locator('#challenge')).toBeVisible();
  await expect(section).toBeVisible();
});
