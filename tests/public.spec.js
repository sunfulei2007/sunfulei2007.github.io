const { test, expect } = require('@playwright/test');
const fs = require('fs');

test('all pages are public with no gate files or password markup', () => {
  expect(fs.existsSync('gate.js')).toBe(false);
  expect(fs.existsSync('gate.css')).toBe(false);
  expect(fs.readFileSync('CNAME', 'utf8').trim()).toBe('sunfulei.com');
  expect(fs.existsSync('.nojekyll')).toBe(true);

  const pages = [
    'index.html',
    'memoir/index.html',
    'cooking/index.html',
    'huozhe/index.html',
    'media/index.html',
    'thoughts/index.html',
  ];
  for (const file of pages) {
    const html = fs.readFileSync(file, 'utf8');
    expect(html, file).not.toContain('gate.js');
    expect(html, file).not.toContain('gate.css');
    expect(html, file).not.toContain('gate-root');
    expect(html, file).not.toContain('gate-open');
    expect(html, file).not.toContain('请先验证');
  }

  for (const file of ['index.html', 'memoir/index.html', 'media/index.html', 'data/media.json', 'thoughts/index.html', 'data/thoughts.json']) {
    const text = fs.readFileSync(file, 'utf8');
    expect(text, file).not.toContain('赵媛媛');
    expect(text, file).not.toContain('孙嘉妍');
    expect(text, file).not.toContain('崔浩');
    expect(text, file).not.toContain('友谊苑');
    expect(text, file).not.toContain('窑头小区');
    expect(text, file).not.toContain('xsec_token');
    expect(text, file).not.toContain('person-zhaoyuanyuan');
    expect(text, file).not.toContain('person-sunjiayan');
    expect(text, file).not.toContain('65 万');
    expect(text, file).not.toContain('20 万');
    expect(text, file).not.toContain('88 平');
    expect(text, file).not.toContain('黄色光碟');
  }

  const home = fs.readFileSync('index.html', 'utf8');
  expect(home).toContain('孙福磊');
  expect(home).toContain('猴哥');
  expect(home).toContain('南菜园村');
  expect(home).toContain('ZYY');
  expect(home).toContain('SJY');
  expect(home).toContain('href="/media/"');
  expect(home).toContain('href="/thoughts/"');
});

test('records page loads text, photos, and Douyin videos cleanly', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));

  await page.goto('/thoughts/');
  await expect(page.getByRole('heading', { name: '我的记录' })).toBeVisible();
  await expect(page.locator('#grid .card')).toHaveCount(59);

  await page.locator('#mainTabs button', { hasText: '文字' }).click();
  await expect(page.locator('#grid .card')).toHaveCount(36);
  await page.locator('#subFilters button', { hasText: '奇思妙想' }).click();
  await expect(page).toHaveURL(/\/thoughts\/#whim$/);
  await expect(page.locator('#grid .card')).toHaveCount(9);
  await expect(page.locator('#grid')).toContainText('小孔筛子');

  await page.locator('#mainTabs button', { hasText: '图片' }).click();
  await expect(page).toHaveURL(/\/thoughts\/#photos$/);
  await expect(page.locator('#grid .card')).toHaveCount(6);

  await page.locator('#mainTabs button', { hasText: '视频' }).click();
  await expect(page).toHaveURL(/\/thoughts\/#videos$/);
  await expect(page.locator('#grid .card')).toHaveCount(17);
  await expect(page.locator('#douyinBannerMount')).toContainText('Monkey2080');
  await expect(page.locator('#subFilters button', { hasText: '2022 年' })).toBeVisible();

  await page.locator('#mainTabs button', { hasText: '全部' }).click();
  await page.locator('#search').fill('陀螺');
  await expect(page.locator('#grid .card')).toHaveCount(1);
  await page.locator('#grid summary').first().click();
  await expect(page.locator('#grid details.more')).toHaveAttribute('open', '');

  await page.setViewportSize({ width: 390, height: 844 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});

test('media page loads data/media.json and switches tabs & filters', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));

  await page.goto('/media/');
  await expect(page.getByRole('heading', { name: '我看过的 · 我听过的' })).toBeVisible();
  await expect(page.locator('#watchedGrid .item')).toHaveCount(14);

  await page.locator('#watchedFilters button', { hasText: '反复重温' }).click();
  await expect(page.locator('#watchedGrid .item')).toHaveCount(4);
  await expect(page.locator('#watchedGrid')).toContainText('三傻大闹宝莱坞');

  await page.getByRole('tab', { name: '我听过的' }).click();
  await expect(page).toHaveURL(/\/media\/#listened$/);
  await expect(page.locator('#neteaseMount')).toContainText('Ashitaka00喜欢的音乐');
  await expect(page.locator('#neteaseMount iframe')).toHaveAttribute('src', /id=12510407/);
  await expect(page.locator('#listenedGrid .item')).toHaveCount(4);

  await page.setViewportSize({ width: 390, height: 844 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});

test('homepage, memoir, huozhe, and cooking open directly without gate', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));

  await page.goto('/');
  await expect(page.locator('.hero h1')).toContainText('孙福磊');
  await expect(page.locator('#timeline .stage')).toHaveCount(6);
  await expect(page.locator('#scenic-timeline .ev.scenic')).toHaveCount(17);
  await expect(page.locator('a.card[href="/media/"]')).toBeVisible();

  await page.goto('/memoir/#person-zyy');
  await expect(page.locator('#panel-qinggan')).toBeVisible();
  await expect(page.locator('#person-zyy')).toContainText('ZYY');

  await page.goto('/huozhe/');
  await expect(page.getByText('数据只在本地电脑')).toBeVisible();

  await page.goto('/cooking/');
  await expect(page.locator('header h1')).toContainText('七大营养素');
  expect(errors).toEqual([]);
});
