import { test, expect } from '@playwright/test';

test('350 balls across a round, a supplemental draw, reload and exhaustion', async ({page}) => {
  test.setTimeout(90000);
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
  }, {timeout:65000, intervals:[0]}).toBe('0');
  await expect(page.locator('.complete .ball')).toHaveCount(347);
  const all = [...first,...await page.locator('.ball').allTextContents()].map(Number).sort((a,b)=>a-b);
  expect(all).toEqual(Array.from({length:350},(_,i)=>401+i));
  await expect(page.locator('#remaining')).toHaveText('0');
  await expect(page.locator('#extra')).toBeDisabled();
  await expect(page.locator('#start')).toBeDisabled();
});

test('poster gives way to the stage and an interrupted rolling ball keeps its number', async ({page}) => {
  const storageKey = 'nsysu-christmas-2026-bingo-v1-401';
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

test('balls wait on the shelf for the whole round and reset needs confirmation', async ({page}) => {
  await page.goto('bingo/');
  await expect(page.getByRole('heading',{level:1})).toHaveText('摸彩');
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now()+2000));
  await page.locator('#count').fill('3');
  await page.locator('#start').click();
  await expect(page.locator('#status')).toHaveText('開獎中…');
  await expect(page.locator('#reset')).toBeDisabled();
  // Sample the interiors of the three occupied canvas slots, above the shelf.
  const shelf = () => page.locator('canvas').evaluate(canvas => {
    const ctx = canvas.getContext('2d');
    return [920,869,818].map(x => ctx.getImageData(x,352,1,1).data[3] > 0);
  });
  for (let n=1;n<=3;n++) {
    await page.clock.runFor(1000);
    await expect(page.locator('.ball')).toHaveCount(n);
    expect(await shelf()).toEqual([1,2,3].map(slot => slot <= n));
  }
  await page.clock.runFor(2000);
  expect(await shelf()).toEqual([false,false,false]);
  await expect(page.locator('.complete .ball')).toHaveCount(3);
  await page.locator('#reset').click();
  await page.locator('#cancelReset').click();
  await expect(page.locator('#remaining')).toHaveText('347');
  await page.locator('#reset').click();
  await page.locator('#confirmReset').click();
  await expect(page.locator('#poster')).toBeVisible();
  await page.reload();
  await expect(page.locator('#remaining')).toHaveText('350');
  await expect(page.locator('.ball')).toHaveCount(0);
  await expect(page.locator('#reset')).toBeDisabled();
});

test('return needs confirmation per occurrence and survives reopening', async ({page}) => {
  await page.goto('bingo/');
  await expect(page.locator('#range')).toHaveText('401–750');
  await page.locator('#total').fill('1');
  await expect(page.locator('#range')).toHaveText('401–401');
  await page.locator('#start').click();
  await expect(page.locator('.complete .ball')).toHaveText('401');
  await page.locator('summary').click();
  const entry = page.locator('#history button').first();
  await entry.click();
  await page.locator('#cancelReturn').click();
  await expect(page.locator('#remaining')).toHaveText('0');
  await entry.click();
  await page.locator('#confirmReturn').click();
  await expect(entry).toBeDisabled();
  await expect(page.locator('#remaining')).toHaveText('1');
  await page.reload();
  await page.locator('#start').click();
  await expect(page.locator('#roundTitle')).toContainText('2');
  await expect(page.locator('.complete .ball')).toHaveText('401');
  if (!await page.locator('details').evaluate(d => d.open)) await page.locator('summary').click();
  await expect(entry).toHaveText('401 已放回');
  await expect(entry).toBeDisabled();
  await expect(page.locator('#history button').last()).toBeEnabled();
});
