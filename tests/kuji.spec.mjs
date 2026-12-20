import { test, expect } from '@playwright/test';

async function start(page, counts) {
  await page.goto('kuji/');
  await page.selectOption('#types', String(counts.length));
  for (const [i,count] of counts.entries()) {
    await page.locator('input[type=number]').nth(i).fill(String(count));
  }
  await page.click('form .primary');
  await expect(page.locator('#board')).toBeVisible();
}

test('kuji draws without replacement, confirms returns and clears only on confirmation', async ({page})=>{
  await start(page,[1,2]);
  for (let i=1;i<=3;i++) {
    await page.click('#skip');
    await expect(page.locator('#totals')).toContainText('已抽 '+i+' / 3');
    await page.waitForTimeout(420);
  }
  await expect(page.locator('#draw')).toBeDisabled();
  await expect(page.locator('article').first().locator('button')).toHaveCount(1);
  await expect(page.locator('article').last().locator('button')).toHaveCount(2);
  await page.click('.stubs button');
  await page.click('#back');
  await expect(page.locator('#skip')).toBeDisabled();
  await page.click('.stubs button');
  await page.click('#confirm');
  await expect(page.locator('#modal')).toBeHidden();
  await page.reload();
  await expect(page.locator('#totals')).toContainText('剩 1 張');
  await page.click('#skip');
  await expect(page.locator('#result strong')).toHaveText('A 賞');
  await page.click('#edit');
  await page.click('form .primary');
  await page.click('#back');
  await page.click('#cancel');
  await expect(page.locator('#skip')).toBeDisabled();
  await page.click('#edit');
  await page.click('form .primary');
  await page.click('#confirm');
  await expect(page.locator('#totals')).toContainText('已抽 0');
});

test('kuji prevents duplicate draws and persists before reveal', async ({page})=>{
  await start(page,[20]);
  await expect(page.locator('.stubs i')).toHaveCount(20);
  await page.dblclick('#draw');
  await expect(page.locator('#skip')).toBeDisabled();
  await expect(page.locator('#scene')).toHaveClass('revealed',{timeout:6500});
  await expect(page.locator('#totals')).toContainText('剩 19 張');
  await page.click('#draw');
  await expect(page.locator('#scene')).toHaveClass('playing');
  await page.reload();
  await expect(page.locator('#totals')).toContainText('剩 18 張');
  await expect(page.locator('#result')).toContainText('第 2 抽');
});

test('kuji mobile setup, validation and large prize pool', async ({page})=>{
  await page.setViewportSize({width:360,height:800});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('kuji/');
  await page.selectOption('#types','26');
  await expect(page.getByLabel('Z 賞張數')).toBeVisible();
  await page.selectOption('#types','1');
  await page.fill('input[type=number]','0');
  await page.click('form .primary');
  await expect(page.locator('#setup')).toBeVisible();
  await page.fill('input[type=number]','21');
  await page.fill('input[type=text],input[placeholder]', '舞會禮物');
  await page.click('form .primary');
  await page.click('#draw');
  await expect(page.locator('#result')).toContainText('舞會禮物');
  await expect(page.locator('.stubs button')).toHaveText('已抽 1 / 21');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(360);
  await page.click('.stubs button');
  await page.click('#choices button');
  await page.click('#confirm');
  await expect(page.locator('.stubs button')).toHaveText('已抽 0 / 21');
});

test('return stays pending until the storage lock is released', async ({page})=>{
  await start(page,[1]);
  await page.click('#skip');
  await page.click('.stubs button');
  await page.evaluate(()=>new Promise(ready=>{
    navigator.locks.request('nsysu-kuji-2026',()=>new Promise(release=>{
      window.releaseKuji = release;
      ready();
    }));
  }));
  await page.click('#confirm');
  await expect(page.locator('#confirm')).toBeDisabled();
  await expect(page.locator('#modal')).toBeVisible();
  await page.evaluate(()=>window.releaseKuji());
  await expect(page.locator('#modal')).toBeHidden();
  await page.reload();
  await expect(page.locator('#totals')).toContainText('剩 1 張');
});
