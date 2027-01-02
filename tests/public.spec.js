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
    'profile/index.html',
    'tips/index.html',
    'future/index.html',
  ];
  for (const file of pages) {
    const html = fs.readFileSync(file, 'utf8');
    expect(html, file).not.toContain('gate.js');
    expect(html, file).not.toContain('gate.css');
    expect(html, file).not.toContain('gate-root');
    expect(html, file).not.toContain('gate-open');
    expect(html, file).not.toContain('请先验证');
  }

  for (const file of [
    'index.html',
    'memoir/index.html',
    'media/index.html',
    'data/books.json',
    'data/courses.json',
    'data/media.json',
    'data/people.json',
    'profile/index.html',
    'data/profile.json',
    'tips/index.html',
    'data/tips.json',
    'future/index.html',
    'data/future.json',
    'thoughts/index.html',
    'data/thoughts.json',
  ]) {
    const text = fs.readFileSync(file, 'utf8');
    expect(text, file).not.toContain('赵媛媛');
    expect(text, file).not.toContain('孙嘉妍');
    expect(text, file).not.toContain('崔浩');
    expect(text, file).not.toContain('刘玉倩');
    expect(text, file).not.toContain('友谊苑');
    expect(text, file).not.toContain('窑头小区');
    expect(text, file).not.toContain('xsec_token');
    expect(text, file).not.toContain('biji.com');
    expect(text, file).not.toContain('oss-accelerate.aliyuncs.com');
    expect(text, file).not.toContain('get-notes.umiwi.com');
    expect(text, file).not.toContain('Signature=');
    expect(text, file).not.toContain('wrk-');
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
  expect(home).toContain('精神食粮');
  expect(home).toContain('href="/media/"');
  expect(home).toContain('href="/thoughts/"');
});

test('records page loads personal reflections, photos, and Douyin videos cleanly', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));

  await page.goto('/thoughts/');
  await expect(page.getByRole('heading', { name: '我的记录' })).toBeVisible();
  await expect(page.locator('#grid .card')).toHaveCount(91);

  await page.locator('#mainTabs button', { hasText: '个人思悟' }).click();
  await expect(page.locator('#grid .card')).toHaveCount(68);
  await page.locator('#subFilters button', { hasText: '奇思妙想' }).click();
  await expect(page).toHaveURL(/\/thoughts\/#whim$/);
  await expect(page.locator('#grid .card')).toHaveCount(17);
  await expect(page.locator('#grid')).toContainText('小孔筛子');
  await expect(page.locator('#grid')).toContainText('养龙虾');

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

test('brain food page loads books, movies, and NetEase playlist cleanly', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));

  await page.goto('/media/');
  await expect(page.getByRole('heading', { name: '精神食粮' })).toBeVisible();
  await expect(page.locator('#booksGrid .book-card')).toHaveCount(50);
  await expect(page.locator('#bookCatalogDetails')).toContainText('381 本');

  await page.locator('#booksFilters button', { hasText: '饮食与身体' }).click();
  await expect(page.locator('#booksGrid .book-card')).toHaveCount(6);
  await expect(page.locator('#booksGrid')).toContainText('你是你吃出来的');

  await page.locator('#bookSearch').fill('京瓷');
  await expect(page.locator('#bookCatalogDetails')).toHaveAttribute('open', '');
  await expect(page.locator('#bookCatalogDetails')).toContainText('京瓷哲学');
  await page.locator('#booksGrid .open-notes-btn').first().click();
  await expect(page.locator('#notesDrawer')).toBeVisible();
  await expect(page.locator('#drBody .dr-note').first()).toBeVisible();
  await page.locator('#drClose').click();
  await expect(page.locator('#notesDrawer')).toBeHidden();

  await page.getByRole('tab', { name: /^课/ }).click();
  await expect(page).toHaveURL(/\/media\/#learned$/);
  await expect(page.locator('#coursesGrid .course-card')).toHaveCount(34);
  await expect(page.locator('#coursesGrid .course-card').nth(1)).toContainText('全球创新260讲');
  await expect(page.locator('#coursesGrid .course-card').nth(1)).toContainText('王煜全');
  await expect(page.locator('#courseCatalogDetails')).toContainText('131 门');
  await page.locator('#coursesFilters button', { hasText: '心理与关系' }).click();
  await expect(page.locator('#coursesGrid .course-card')).toHaveCount(5);
  await page.locator('#courseSearch').fill('宁向东');
  await expect(page.locator('#courseCatalogDetails')).toHaveAttribute('open', '');
  await expect(page.locator('#courseCatalogDetails')).toContainText('宁向东的管理学课');

  await page.getByRole('tab', { name: /^影/ }).click();
  await expect(page).toHaveURL(/\/media\/#watched$/);
  await expect(page.locator('#watchedGrid .item')).toHaveCount(18);
  await page.locator('#watchedFilters button', { hasText: '反复重温' }).click();
  await expect(page.locator('#watchedGrid .item')).toHaveCount(4);
  await expect(page.locator('#watchedGrid')).toContainText('三傻大闹宝莱坞');

  await page.getByRole('tab', { name: /^乐/ }).click();
  await expect(page).toHaveURL(/\/media\/#listened$/);
  await expect(page.locator('#neteaseMount')).toContainText('Ashitaka00喜欢的音乐');
  await expect(page.locator('#neteaseMount iframe')).toHaveAttribute('src', /id=12510407/);
  await expect(page.locator('#listenedGrid .item')).toHaveCount(4);

  await page.getByRole('tab', { name: /^人/ }).click();
  await expect(page).toHaveURL(/\/media\/#people$/);
  await expect(page.locator('#peopleGrid .person-card')).toHaveCount(20);
  await expect(page.locator('#peopleGrid')).toContainText('姓孙的老师');
  await expect(page.locator('#peopleGrid')).toContainText('LYQ');

  await page.setViewportSize({ width: 390, height: 844 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});

test('profile page loads now, principles, footprint, uses, and follows cleanly', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));

  await page.goto('/profile/');
  await expect(page.getByRole('heading', { name: '立体的我' })).toBeVisible();
  await expect(page.locator('#nowGrid .card')).toHaveCount(6);
  await page.getByRole('tab', { name: '原则' }).click();
  await expect(page.locator('#prinGrid .card')).toHaveCount(12);
  await page.getByRole('tab', { name: '足迹' }).click();
  await expect(page.locator('#placesGrid .card')).toHaveCount(8);
  await page.getByRole('tab', { name: '装备' }).click();
  await expect(page.locator('#usesMount .card')).toHaveCount(12);
  await expect(page.locator('#usesMount')).toContainText('三阳飞度 150');
  await expect(page.locator('#usesMount')).toContainText('微信输入法');

  await page.getByRole('tab', { name: '关注' }).click();
  await expect(page).toHaveURL(/\/profile\/#follows$/);
  await expect(page.locator('#followsGrid .creator-card')).toHaveCount(49);
  await expect(page.locator('#followsGrid')).toContainText('影视飓风');
  await expect(page.locator('#followsGrid')).toContainText('归藏的 AI 工具箱');
  await page.locator('#followsFilters button', { hasText: '工程 · 居家与手艺' }).click();
  await expect(page.locator('#followsGrid .creator-card')).toHaveCount(6);
  await expect(page.locator('#followsGrid')).toContainText('城阳电工电路');
  await page.locator('#followsFilters button', { hasText: '全部关注' }).click();
  await page.locator('#followSearch').fill('焦波');
  await expect(page.locator('#followsGrid .creator-card')).toHaveCount(1);

  await page.setViewportSize({ width: 390, height: 844 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});

test('tips and future pages load cleanly with filters, search, and zero overflow', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));

  await page.goto('/tips/');
  await expect(page.getByRole('heading', { name: '我的小窍门' })).toBeVisible();
  await expect(page.locator('#tipsGrid .tip-card')).toHaveCount(29);
  await page.getByRole('tab', { name: /^行车/ }).click();
  await expect(page).toHaveURL(/\/tips\/#driving$/);
  await expect(page.locator('#tipsGrid .tip-card')).toHaveCount(5);
  await expect(page.locator('#tipsGrid')).toContainText('天黑之前下高速');
  await page.getByRole('tab', { name: /^避坑/ }).click();
  await expect(page.locator('#tipsGrid .tip-card')).toHaveCount(7);
  await expect(page.locator('#tipsGrid')).toContainText('二手');
  await page.getByRole('tab', { name: /^全部/ }).click();
  await page.locator('#tipSearch').fill('鸡蛋羹');
  await expect(page.locator('#tipsGrid .tip-card')).toHaveCount(1);

  await page.setViewportSize({ width: 390, height: 844 });
  let overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/future/');
  await expect(page.getByRole('heading', { name: '慢时光 · 给未来' })).toBeVisible();
  await expect(page.locator('#joysGrid .joy-card')).toHaveCount(10);
  await page.getByRole('tab', { name: '后半生清单' }).click();
  await expect(page).toHaveURL(/\/future\/#wishlist$/);
  await expect(page.locator('#wishGrid .wcard')).toHaveCount(7);
  await expect(page.locator('#wishGrid')).toContainText('Apple Park');
  await page.getByRole('tab', { name: '写给未来' }).click();
  await expect(page.locator('#lettersList .letter')).toHaveCount(3);

  await page.setViewportSize({ width: 390, height: 844 });
  overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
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
  await expect(page.locator('a.card[href="/media/"]')).toContainText('精神食粮');
  await expect(page.locator('a.card[href="/tips/"]')).toContainText('我的小窍门');
  await expect(page.locator('a.card[href="/future/"]')).toContainText('慢时光');
  await expect(page.locator('#contact')).toContainText('我留文字在人间');
  await page.locator('#wechatQrDetails summary').click();
  await expect(page.locator('#wechatQrDetails img')).toBeVisible();

  await page.goto('/memoir/#person-zyy');
  await expect(page.locator('#panel-qinggan')).toBeVisible();
  await expect(page.locator('#person-zyy')).toContainText('ZYY');

  await page.goto('/huozhe/');
  await expect(page.getByText('数据只在本地电脑')).toBeVisible();

  await page.goto('/cooking/');
  await expect(page.locator('header h1')).toContainText('七大营养素');
  expect(errors).toEqual([]);
});
