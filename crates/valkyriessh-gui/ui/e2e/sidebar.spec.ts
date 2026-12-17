import { expect, test } from '@playwright/test';

// Collapse is manual and sticky across a reload (tech-gui.md §2, Stage 1.1). Off
// Tauri the choice rides the localStorage mirror the ui store keeps, so a plain
// browser reload is a faithful stand-in for an app restart.
test('sidebar collapse persists across reload', async ({ page }) => {
  await page.goto('/');

  const collapse = page.getByRole('button', { name: 'Collapse sidebar' });
  await expect(collapse).toBeVisible();
  await collapse.click();

  // Collapsing swaps the header affordance to Expand.
  await expect(page.getByRole('button', { name: 'Expand sidebar' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Collapse sidebar' })).toHaveCount(0);

  await page.reload();

  // Sticky: still collapsed after the reload.
  await expect(page.getByRole('button', { name: 'Expand sidebar' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Collapse sidebar' })).toHaveCount(0);
});

// The chord is a first-class collapse path (tech-gui.md §2), so prove it is wired,
// not just the header button.
test('the ⌘B / Ctrl+B chord toggles collapse', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Collapse sidebar' })).toBeVisible();

  await page.keyboard.press('Control+b');
  await expect(page.getByRole('button', { name: 'Expand sidebar' })).toBeVisible();

  await page.keyboard.press('Control+b');
  await expect(page.getByRole('button', { name: 'Collapse sidebar' })).toBeVisible();
});

// Short windows: the five entry points (top) and four footer actions (bottom) are
// separate flex zones. Header and footer stay pinned, the middle nav scrolls, so
// the two sections must never draw over one another.
test('sidebar entry points and footer stay separate in a short window', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 320 });
  await page.goto('/');

  const sidebar = page.locator('.app-sidebar');
  const nav = sidebar.locator('nav');
  const footer = sidebar.locator('footer');
  await expect(footer).toBeVisible();

  const expectZoned = async () => {
    const [navBox, footerBox, asideBox] = await Promise.all([
      nav.boundingBox(),
      footer.boundingBox(),
      sidebar.boundingBox()
    ]);
    if (!navBox || !footerBox || !asideBox) throw new Error('sidebar zone is not rendered');
    expect(navBox.y + navBox.height).toBeLessThanOrEqual(footerBox.y + 1);
    expect(footerBox.y + footerBox.height).toBeLessThanOrEqual(asideBox.y + asideBox.height + 1);
  };

  await expectZoned();

  // All five entries stay reachable: the middle nav scrolls when height is scarce.
  await nav.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await expect(nav.getByRole('button', { name: 'Terminal' })).toBeInViewport();

  // Collapsing stacks the footer vertically; the taller rail still must not collide.
  await page.getByRole('button', { name: 'Collapse sidebar' }).click();
  await expectZoned();
});
