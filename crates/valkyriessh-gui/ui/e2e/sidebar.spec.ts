import { expect, test, type Locator } from '@playwright/test';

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

// Short windows: the top entries and the footer must never overlap, and every
// button must stay reachable by scrolling the sidebar body when height is scarce.
test('sidebar entries and footer stay reachable in a short window', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 180 });
  await page.goto('/');

  const sidebar = page.locator('.app-sidebar');
  const body = sidebar.locator('.sidebar-body');
  const entries = sidebar.locator('.sidebar-entries');
  const footer = sidebar.locator('footer');

  const expectScrollMode = async () => {
    await expect
      .poll(() =>
        body.evaluate((el) => {
          return getComputedStyle(el).overflowY === 'auto' && el.scrollHeight > el.clientHeight;
        })
      )
      .toBe(true);
  };

  const expectNoOverlap = async () => {
    const [entriesBox, footerBox] = await Promise.all([
      entries.boundingBox(),
      footer.boundingBox()
    ]);
    if (!entriesBox || !footerBox) throw new Error('sidebar section is not rendered');
    expect(entriesBox.y + entriesBox.height).toBeLessThanOrEqual(footerBox.y + 1);
  };

  const expectReachable = async (scope: Locator) => {
    const buttons = scope.locator('button');
    const count = await buttons.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      await buttons.nth(i).scrollIntoViewIfNeeded();
      await expect(buttons.nth(i)).toBeInViewport();
    }
  };

  await expectScrollMode();
  await expectNoOverlap();
  await expectReachable(entries);
  await expectReachable(footer);

  // Collapsing stacks the footer vertically and enters scroll mode sooner.
  await page.getByRole('button', { name: 'Collapse sidebar' }).click();
  await expectScrollMode();
  await expectNoOverlap();
  await expectReachable(entries);
  await expectReachable(footer);
});
