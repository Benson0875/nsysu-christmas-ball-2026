import { test, expect } from '@playwright/test';

test('350 balls across a round, a supplemental draw, reload and exhaustion', async ({page}) => {
  await page.goto('bingo/');
  await expect(page.locator('#total')).toHaveValue('350');
  await page.locator('#count').fill('2');
  await page.locator('#start').click();
  await expect(page.locator('#start')).toBeDisabled();
  await expect(page.locator('.ball')).toHaveCount(1);
  await page.reload();
  await expect(page.locator('.ball')).toHaveCount(1);
  await expect(page.locator('.complete .ball')).toHaveCount(2);
  await page.locator('#extra').click();
  await expect(page.locator('.complete .ball')).toHaveCount(3);
  const first = await page.locator('.ball').allTextContents();
  await page.locator('#count').fill('348');
  await page.locator('#start').click();
  await expect(page.locator('#remaining')).toHaveText('347');
  await page.locator('#count').fill('347');
  await page.clock.install();
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.locator('#start').click();
  await expect(page.locator('#status')).toHaveText('開獎中…');
  await expect.poll(async () => {
    await page.clock.runFor(60000);
    return page.locator('#remaining').textContent();
  }, {timeout:20000, intervals:[0]}).toBe('0');
  await expect(page.locator('.complete .ball')).toHaveCount(347);
  const all = [...first,...await page.locator('.ball').allTextContents()].map(Number).sort((a,b)=>a-b);
  expect(all).toEqual(Array.from({length:350},(_,i)=>i+1));
  await expect(page.locator('#remaining')).toHaveText('0');
  await expect(page.locator('#extra')).toBeDisabled();
  await expect(page.locator('#start')).toBeDisabled();
});

test('poster gives way to the stage and an interrupted rolling ball keeps its number', async ({page}) => {
  const storageKey = 'nsysu-christmas-2026-bingo-v1';
  await page.goto('bingo/');
  await expect(page.locator('#poster')).toBeVisible();
  await expect(page.locator('.scene')).toBeHidden();
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now()+2000));
  await page.locator('#start').click();
  await expect(page.locator('.scene')).toBeVisible();
  await expect(page.locator('#poster')).toBeHidden();
  const reserved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).rolling, storageKey);
  expect(reserved).toBeGreaterThan(0);
  await page.clock.runFor(480);
  await page.reload();
  await expect(page.locator('#status')).toHaveText('開獎中…');
  await page.clock.runFor(1000);
  await expect(page.locator('#latest')).toHaveText(String(reserved));
  await expect(page.locator('.complete .ball')).toHaveText(String(reserved));
});
