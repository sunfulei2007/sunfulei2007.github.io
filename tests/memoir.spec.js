const { test, expect } = require('@playwright/test');
const crypto = require('crypto');
const path = require('path');

const FIXTURE_TEXT = 'fixture-测试-门';
const FIXTURE_DIGEST = crypto.createHash('sha256').update(FIXTURE_TEXT, 'utf8').digest('hex');
const ARTIFACTS = '/opt/cursor/artifacts';

function arm(page) {
  return page.addInitScript((digest) => {
    window.__SUNFULEI_GATE_TEST__ = { digest: digest };
  }, FIXTURE_DIGEST);
}

async function unlock(page) {
  await page.locator('#gate-input').fill(FIXTURE_TEXT);
  await page.locator('#gate-submit').click();
  await expect(page.locator('#gate')).toBeHidden();
}

async function anchorClearance(page, selector) {
  return page.locator(selector).evaluate((el) => {
    const top = Math.round(el.getBoundingClientRect().top);
    const tabs = document.querySelector('.tabs').getBoundingClientRect();
    let cover = Math.round(tabs.bottom);
    const years = document.querySelector('.years');
    if (years && getComputedStyle(years).position === 'sticky') {
      const y = years.getBoundingClientRect();
      if (y.height > 0 && y.top >= -1 && y.top <= tabs.bottom + 6) cover = Math.max(cover, Math.round(y.bottom));
    }
    return { top, cover };
  });
}

async function expectAnchorClear(page, selector) {
  const box = await anchorClearance(page, selector);
  expect(box.top + 1).toBeGreaterThanOrEqual(box.cover);
  const atEnd = await page.evaluate(() => {
    const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    return Math.abs(window.scrollY - max) <= 2;
  });
  expect(box.top < box.cover + 28 || atEnd).toBe(true);
}

async function visibleGateText(page) {
  return page.locator('#gate').evaluate((el) => {
    function hidden(node) {
      if (!(node instanceof Element)) return false;
      if (node.classList.contains('sr-only')) return true;
      if (node.tagName === 'NOSCRIPT' || node.tagName === 'STYLE' || node.tagName === 'SCRIPT') return true;
      if (node.getAttribute('aria-hidden') === 'true') return true;
      if (node.hasAttribute('hidden')) return true;
      const cs = getComputedStyle(node);
      if (cs.display === 'none' || cs.visibility === 'hidden') return true;
      return false;
    }
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let out = '';
    let n;
    while ((n = walker.nextNode())) {
      let p = n.parentElement;
      let skip = false;
      while (p) {
        if (hidden(p)) { skip = true; break; }
        p = p.parentElement;
      }
      if (!skip) out += n.textContent;
    }
    return out.replace(/\s+/g, '');
  });
}

test('memoir stays behind the same gate', async ({ page }) => {
  await page.goto('/memoir/');
  await expect(page.locator('#gate-form')).toBeVisible();
  expect(await visibleGateText(page)).toBe('请先验证');
  await expect(page.getByRole('heading', { name: '人生分卷' })).toBeHidden();
  const visible = await page.locator('body').innerText();
  expect(visible).not.toContain('孙嘉妍');
  expect(visible).not.toContain('济南林海');
});

test('tabs, deeplinks, and only confirmed facts', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));
  await arm(page);
  await page.goto('/memoir/#qinggan');
  await unlock(page);
  await expect(page.getByRole('heading', { name: '人生分卷' })).toBeVisible();
  await expect(page.locator('#panel-qinggan')).toBeVisible();
  await expect(page.locator('#panel-work')).toBeHidden();
  await expect(page.getByRole('tab', { name: '情感' })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('tab', { name: '情感' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#panel-aihao')).toBeVisible();
  await expect(page.getByRole('heading', { name: '阅读', exact: true })).toBeVisible();
  await expect(page.locator('#panel-aihao')).not.toContainText('待补充');
  expect(await page.locator('#panel-aihao').innerText()).not.toContain('摄影');
  expect(await page.locator('#panel-aihao').innerText()).not.toContain('旅行');
  expect(await page.locator('#panel-aihao').innerText()).not.toContain('学 AI');

  await page.goto('/memoir/#work');
  await expect(page.locator('#gate')).toBeHidden();
  await expect(page.locator('#panel-work')).toBeVisible();
  await expect(page.getByRole('tab', { name: '工作' })).toHaveText('工作');
  await expect(page.locator('#panel-work')).toContainText('2014 年 6 月 9 日');
  await expect(page.locator('#panel-work')).toContainText('济南林海建设发展有限公司');
  await expect(page.locator('#panel-work')).toContainText('施工员');
  await expect(page.locator('#panel-work')).toContainText('技术负责人');
  await expect(page.locator('#panel-work')).toContainText('没有建造师证书');
  await expect(page.locator('#panel-work')).toContainText('2019 年 5 月 31 日');
  await expect(page.locator('#panel-work')).toContainText('这批材料未记载评审结果');
  await expect(page.locator('#y2026')).toContainText('知新楼 B218');
  await expect(page.locator('#y2026')).toContainText('材料下单');
  await expect(page.locator('#y2026')).toContainText('现场技术对接');
  await expect(page.locator('#y2026')).not.toContainText('后续过程待补充');
  await expect(page.locator('#panel-work')).not.toContainText('尚未取得');
  await expect(page.locator('#panel-work')).not.toContainText('第一次完整');
  await expect(page.getByRole('link', { name: '前半生' }).first()).toHaveAttribute('href', '/#timeline');
  await page.locator('.years button', { hasText: '2019–2020' }).click();
  await expectAnchorClear(page, '#y2020');

  await page.getByRole('tab', { name: '情感' }).click();
  await expect(page.locator('#panel-qinggan')).toContainText('2014 年 2 月 10 日（农历正月十一）');
  await expect(page.locator('#panel-qinggan')).toContainText('2016 年 12 月 7 日，女儿孙嘉妍出生');
  await expect(page.locator('#panel-qinggan')).toContainText('认识赵媛媛，不是在淄博');
  await expect(page.locator('#panel-qinggan')).toContainText('农历十月十七');
  await expect(page.locator('#panel-qinggan')).toContainText('五井镇');
  expect(errors).toEqual([]);
});

test('homepage entry, back, and the three existing cards', async ({ page }) => {
  await arm(page);
  await page.goto('/');
  await unlock(page);
  await expect(page.locator('a.card[href="/huozhe/"]')).toBeVisible();
  await expect(page.locator('a.card[href="/cooking/"]')).toBeVisible();
  await expect(page.locator('a[href="http://kanban.sunfulei.com/"]')).toBeVisible();
  await expect(page.locator('#timeline')).toContainText('宋家台小学');
  await expect(page.locator('#timeline')).toContainText('付家庄初级中学');
  await expect(page.locator('#timeline')).toContainText('冶源镇初级中学');
  await expect(page.locator('#timeline')).toContainText('农历十月十七');
  await expect(page.locator('#timeline')).toContainText('农历正月十一');
  await expect(page.locator('#timeline')).toContainText('女儿孙嘉妍出生');
  await expect(page.locator('#timeline')).toContainText('2026 年已报评副高，这批材料未记载评审结果');
  await expect(page.locator('#timeline')).toContainText('去西安金亚学院待了约半年');
  await expect(page.locator('#timeline')).toContainText('第一辆踏板摩托');
  await expect(page.locator('.intro')).toContainText('2023 年 2 月起，和之前在得到学习的一群朋友一起用 AI');
  await expect(page.locator('.intro')).not.toContainText('学 AI');
  await expect(page.locator('.intro')).not.toContainText('2024 年开始');
  await expect(page.getByRole('heading', { name: '用 AI，重新出发' })).toBeVisible();
  await expect(page.locator('#timeline')).toContainText('2023 — 2026');
  await expect(page.locator('#timeline')).toContainText('2023 · 2 月');
  await expect(page.locator('#timeline')).toContainText('和之前在得到学习的朋友一起用 GPT');
  await expect(page.locator('#timeline')).toContainText('没有学，就是和朋友一起用');
  await expect(page.locator('#timeline')).toContainText('2026 · 约 9 月');
  await expect(page.locator('#timeline')).toContainText('济南「AI 家长联盟」');
  await expect(page.locator('#timeline')).toContainText('2022 年考了摩托车驾驶证');
  await expect(page.locator('#timeline')).toContainText('觉得时间不多了');
  await expect(page.locator('#timeline')).toContainText('约 3500 公里');
  await expect(page.locator('#timeline')).not.toContainText('学 AI');
  await expect(page.locator('#timeline')).not.toContainText('2024 年开始用 AI');
  await expect(page.locator('#timeline')).not.toContainText('留级');
  await expect(page.locator('#timeline')).not.toContainText('悦江');
  await expect(page.locator('#timeline')).not.toContainText('中国人寿');
  await expect(page.locator('#timeline')).not.toContainText('2010.11');
  await expect(page.locator('#timeline')).not.toContainText('在东营待了一个多月');
  await page.setViewportSize({ width: 390, height: 844 });
  const homeOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(homeOverflow).toBeLessThanOrEqual(1);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.locator('#memoirLink').click();
  await expect(page).toHaveURL(/\/memoir\/#work$/);
  await expect(page.locator('#gate')).toBeHidden();
  await expect(page.getByRole('heading', { name: '人生分卷' })).toBeVisible();
  await page.locator('#homeLink').click();
  await expect(page.locator('.hero h1')).toContainText('孙福磊');
  await expect(page.locator('#gate')).toBeHidden();
  await page.goBack();
  await expect(page.locator('#gate')).toBeHidden();
  await expect(page.getByRole('heading', { name: '人生分卷' })).toBeVisible();
});

test('public memoir text has no Work label or private details', async () => {
  const fs = require('fs');
  const html = fs.readFileSync('memoir/index.html', 'utf8');
  const home = fs.readFileSync('index.html', 'utf8');
  expect(html).not.toMatch(/>\s*Work\s*</);
  expect(html).not.toContain('私下审阅');
  expect(html).not.toContain('未上线');
  expect(html).not.toContain('未加密');
  expect(home).not.toContain('>Work<');
  for (const word of ['受伤', '轻伤', '东悦府', '回款', '尾款', '质保', '投诉', '万元', '娜娜', '留级', '悦江', '中国人寿', '2010.11', '尚未取得', '第一次完整', '在东营待了一个多月', '平面设计', '不要写', '供首页', '编辑注', '核对', '不写死']) {
    expect(html, word).not.toContain(word);
    expect(home, word).not.toContain(word);
  }
  for (const page of [html, home]) {
    const plain = page.replaceAll('一家装修公司', '').replaceAll('齐鲁商会', '');
    expect(plain).not.toContain('家装');
    expect(plain).not.toContain('鲁商');
    expect(page).not.toContain('老娘');
    expect(page).not.toContain('娘娘');
    expect(page).not.toContain('初恋');
    expect(page).not.toContain('点此');
  }
  expect(html).toContain('姥娘就是姥姥');
  expect(html).toContain('姥娘家');
  expect(html).toContain('三大娘');
  expect(html).toContain('新白娘子传奇');
  expect(html).toContain('婶子、大娘');
  expect(home.replace(/<[^>]+>/g, '')).toContain('姥娘就是姥姥');
  expect(home).toContain('第七次人口普查口径');
  expect(html).not.toContain('口径');
  expect(html).not.toContain('不写死');
  expect(html).toContain('id="emo-people"');
  expect(html).not.toContain('id="person-qq"');
  expect(html).not.toContain('href="#person-qq"');
  expect(html).not.toContain('>CAD</a>');
  expect(html).not.toContain('>IC</a>');
  expect(html).not.toContain('>B218</a>');
  expect(html).not.toContain('>老板</a>');
  expect(html).not.toContain('学 AI');
  expect(html).not.toContain('待补充');
  expect(html).not.toContain('2024 年开始用 AI');
  expect(home).not.toContain('学 AI');
  expect(home).not.toContain('2024 年开始用 AI');
  expect(home).not.toContain('AI 学习者');
  expect(home).toContain('2023 年 2 月起，和之前在得到学习的一群朋友一起用 AI');
  expect(html).toContain('用 AI 的事，写在');
  expect(html).toContain('hobby-ai');
});

test('education deeplink, stages, and no raw names', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));
  await page.goto('/memoir/#education');
  expect(await visibleGateText(page)).toBe('请先验证');
  await expect(page.getByRole('heading', { name: '山上的那些年' })).toBeHidden();
  await arm(page);
  await page.reload();
  await unlock(page);
  await expect(page.locator('#panel-education')).toBeVisible();
  await expect(page.locator('#panel-work')).toBeHidden();
  await expect(page.getByRole('tab', { name: '求学' })).toHaveText('求学');
  await expect(page.locator('#panel-education')).toContainText('大约1994年秋到1999年');
  await expect(page.locator('#panel-education')).toContainText('初一，也就是六年级');
  await expect(page.locator('#panel-education')).toContainText('1997年香港回归');
  await expect(page.locator('#panel-education')).toContainText('到 2010 年才拿到');
  await expect(page.locator('#panel-education')).toContainText('用 AI 的事，写在爱好这一卷');
  await expect(page.locator('#panel-education')).toContainText('报评职称不是学历，也不算继续教育证书，不写在这里');
  await expect(page.locator('#panel-education')).not.toContainText('学 AI');
  await expect(page.locator('#panel-education')).not.toContainText('2024 年，我开始');
  await expect(page.locator('#edu-later .edu-years')).toHaveText('2010');
  await expect(page.locator('#panel-education')).toContainText('宋家台小学');
  await expect(page.locator('#panel-education')).toContainText('付家庄初级中学');
  await expect(page.locator('#panel-education')).toContainText('转到冶源镇初级中学，降到了初二');
  await expect(page.locator('#panel-education')).toContainText('华宇职业技术学院');
  await expect(page.locator('#panel-education')).toContainText('第一辆踏板摩托，是到 2026 年才买的');
  await expect(page.locator('.addendum')).toContainText('2026年11月补记');
  await expect(page.locator('.addendum')).toContainText('2026年3月');
  const edu = await page.locator('#panel-education').innerText();
  for (const name of ['李新', '孙嘉妍', '娜娜', '留级', '副高', '悦江', '核对', '编辑注', '不要写']) {
    expect(edu, name).not.toContain(name);
  }
  await page.screenshot({ path: path.join(ARTIFACTS, 'memoir_education_desktop.png') });
  await page.setViewportSize({ width: 390, height: 844 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await page.screenshot({ path: path.join(ARTIFACTS, 'memoir_education_mobile.png') });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.getByRole('tab', { name: '工作' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#panel-education')).toBeVisible();
  await page.locator('.edu-nav button', { hasText: '大学' }).click();
  const college = await page.locator('#edu-college').evaluate((el) => {
    const r = el.getBoundingClientRect();
    const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), y: window.scrollY, max, vh: window.innerHeight };
  });
  expect(college.top).toBeGreaterThan(-8);
  expect(college.bottom).toBeLessThanOrEqual(college.vh + 8);
  expect(college.top < 140 || Math.abs(college.y - college.max) <= 2).toBe(true);
  await page.locator('.edu-nav button', { hasText: '小学' }).click();
  const primaryTop = await page.locator('#edu-primary').evaluate((el) => Math.round(el.getBoundingClientRect().top));
  expect(primaryTop).toBeGreaterThan(-8);
  expect(primaryTop).toBeLessThan(80);
  const stageSize = await page.locator('#edu-primary h2').evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  const chapterSize = await page.locator('#panel-education h3', { hasText: '午饭和提篮' }).evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(stageSize).toBeGreaterThan(chapterSize + 8);
  await expect(page.locator('#edu-primary h2')).toHaveText('小学');
  await expect(page.locator('#edu-junior h2')).toHaveText('初中');
  await expect(page.locator('#edu-high h2')).toHaveText('高中');
  await expect(page.locator('#edu-college h2')).toHaveText('大学');
  await expect(page.locator('#edu-later h2')).toHaveText('毕业后学习');
  await expect(page.getByRole('heading', { name: '山上的那些年' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('people index, kinship word, and cross-volume hashes', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));
  await page.addInitScript(() => {
    window.__panelPaint = [];
    const sample = () => {
      const root = document.documentElement;
      if (!root || !root.classList.contains('gate-open')) return;
      const shown = ['work', 'education', 'qinggan', 'aihao'].filter((id) => {
        const el = document.getElementById('panel-' + id);
        return el && getComputedStyle(el).display !== 'none';
      });
      const key = shown.join(',');
      if (window.__panelPaint[window.__panelPaint.length - 1] !== key) window.__panelPaint.push(key);
    };
    const boot = () => {
      sample();
      new MutationObserver(sample).observe(document.documentElement, {
        attributes: true,
        subtree: true,
        attributeFilter: ['class', 'hidden'],
      });
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  });
  await arm(page);
  await page.goto('/memoir/#education');
  await unlock(page);
  await expect(page.locator('#panel-education')).toBeVisible();
  await expect(page.locator('#panel-work')).toBeHidden();
  await expect.poll(async () => page.evaluate(() => window.__panelPaint.length)).toBeGreaterThan(0);
  const eduPaint = await page.evaluate(() => window.__panelPaint);
  for (const shown of eduPaint) expect(shown).toBe('education');

  await page.goto('/memoir/#work');
  await expect(page.locator('#panel-work')).toBeVisible();
  await expect(page.locator('#panel-education')).toBeHidden();
  await expect(page.locator('#panel-qinggan')).toBeHidden();
  const workPaint = await page.evaluate(() => window.__panelPaint);
  expect(workPaint.length).toBeGreaterThan(0);
  for (const shown of workPaint) expect(shown.split(',').filter(Boolean)).toHaveLength(1);
  expect(workPaint[workPaint.length - 1]).toBe('work');

  await page.goto('/memoir/#person-lj');
  await expect(page.locator('#panel-qinggan')).toBeVisible();
  await expect(page.locator('#panel-education')).toBeHidden();
  await expect.poll(async () => page.locator('#person-lj').evaluate((el) => Math.round(el.getBoundingClientRect().top))).toBeLessThan(140);
  const ljTop = await page.locator('#person-lj').evaluate((el) => Math.round(el.getBoundingClientRect().top));
  expect(ljTop).toBeGreaterThan(-8);

  await page.goto('/memoir/#edu-primary');
  await expect(page.locator('#panel-education')).toBeVisible();
  await expect(page.locator('#panel-qinggan')).toBeHidden();
  await expect.poll(async () => page.locator('#edu-primary').evaluate((el) => Math.round(el.getBoundingClientRect().top))).toBeLessThan(80);

  await page.locator('#panel-education a[href="#person-lj"]').first().click();
  await expect(page).toHaveURL(/#person-lj$/);
  await expect(page.locator('#panel-qinggan')).toBeVisible();
  await expect(page.locator('#panel-education')).toBeHidden();
  await expect(page.locator('#panel-work')).toBeHidden();
  await expect.poll(async () => page.locator('#person-lj').evaluate((el) => Math.round(el.getBoundingClientRect().top))).toBeLessThan(140);

  await page.locator('#person-lj a[href="#edu-high"]').click();
  await expect(page).toHaveURL(/#edu-high$/);
  await expect(page.locator('#panel-education')).toBeVisible();
  await expect(page.locator('#panel-qinggan')).toBeHidden();
  await expect.poll(async () => page.locator('#edu-high').evaluate((el) => Math.round(el.getBoundingClientRect().top))).toBeLessThan(140);

  await page.getByRole('tab', { name: '情感' }).click();
  await page.locator('.emo-nav button').first().click();
  await expect(page.locator('.emo-nav button').first()).toHaveText('与我有关的一些人');
  await expect(page.locator('#emo-people')).toBeVisible();
  await expect(page.locator('#panel-qinggan')).toContainText('家里的人');
  await expect(page.locator('#panel-qinggan')).toContainText('同学与老师');
  await expect(page.locator('#panel-qinggan')).toContainText('友情与爱情');
  await expect(page.locator('#panel-qinggan')).toContainText('高中到大学：与 LJ');
  await expect(page.locator('#panel-qinggan')).toContainText('毕业以后');
  await expect(page.locator('#panel-qinggan')).toContainText('与赵媛媛');
  await expect(page.locator('#person-laoniang')).toContainText('姥娘就是姥姥');
  await expect(page.locator('#person-zhaoyuanyuan')).toContainText('赵媛媛');
  await expect(page.locator('#person-sunjiayan')).toContainText('孙嘉妍');
  await expect(page.locator('#person-qq')).toHaveCount(0);
  const peopleText = await page.locator('#emo-people').innerText();
  expect(peopleText).not.toContain('初恋');
  expect(peopleText).not.toContain('待补充');
  expect(peopleText).not.toContain('老娘');
  expect(peopleText).not.toContain('娘娘');
  await page.screenshot({ path: path.join(ARTIFACTS, 'memoir_people_desktop.png') });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('.emo-nav button').first().click();
  const peopleOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(peopleOverflow).toBeLessThanOrEqual(1);
  await page.screenshot({ path: path.join(ARTIFACTS, 'memoir_people_mobile.png') });
  expect(errors).toEqual([]);
});

test('hobby chapters follow the oral account', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));
  await arm(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/memoir/#education');
  await unlock(page);
  await page.locator('#panel-education a[href="#hobby-ai"]').click();
  await expect(page).toHaveURL(/#hobby-ai$/);
  await expect(page.locator('#panel-aihao')).toBeVisible();
  await expect(page.locator('#panel-education')).toBeHidden();
  await expectAnchorClear(page, '#hobby-ai');

  await page.goto('/memoir/#aihao');
  await expect(page.locator('#panel-aihao')).toBeVisible();
  await expect(page.locator('.hobby-nav')).toHaveCSS('position', 'static');
  const hobby = page.locator('#panel-aihao');
  for (const title of ['爬山', '开车与摩托', '拍照', '阅读', '影视', 'AI']) {
    await expect(hobby.getByRole('heading', { name: title, exact: true })).toBeVisible();
  }
  for (const phrase of [
    '龙洞',
    '感觉整座山都是自己的',
    '从物理环境的高大空旷中，来放松紧张的心情',
    '第一辆踏板摩托',
    '2026 年 6 月',
    '已经骑了 3500 公里',
    '喜欢在不堵的路上开车',
    '老歌能把思绪一下子拉回去',
    'OPPO Find X8 Ultra',
    '3 倍焦段',
    '用眼睛去发现，用头脑去拍摄',
    '平凡的世界',
    '咸的玩笑',
    '看别人，看自己，笑别人，看别人笑自己',
    '怒海潜将',
    '宋康昊、河正宇、黄政民',
    '三傻大闹宝莱坞',
    '天道',
    '强势文化和弱势文化',
    '2023 年 2 月开始',
    '没有学，就是和朋友一起用',
    'Nano Banana',
    'WorkBuddy',
    '豆包工作是豆包的一个单独 App',
    '2026 年春节豆包很火',
    '2025 年春节',
    '约 2026 年 9 月，接触济南「AI 家长联盟」',
  ]) {
    await expect(hobby, phrase).toContainText(phrase);
  }
  const hobbyText = await hobby.innerText();
  for (const banned of ['待补充', '学 AI', '摄影', '旅行', '冠名', '闲的玩笑', '口述', '老娘', '娘娘']) {
    expect(hobbyText, banned).not.toContain(banned);
  }
  await page.locator('.hobby-nav button', { hasText: '阅读' }).click();
  await expect(page).toHaveURL(/#hobby-read$/);
  await expectAnchorClear(page, '#hobby-read');
  await expect(page.locator('.tabs')).toHaveCSS('position', 'sticky');
  const tabsTop = await page.locator('.tabs').evaluate((el) => Math.round(el.getBoundingClientRect().top));
  expect(tabsTop).toBeLessThanOrEqual(1);
  await expect(page.locator('#toTop')).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await page.screenshot({ path: path.join(ARTIFACTS, 'memoir_hobby_scrolled_desktop.png') });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('.hobby-nav button', { hasText: '影视' }).click();
  await expectAnchorClear(page, '#hobby-film');
  await expect(page.locator('#toTop')).toBeVisible();
  const phoneTabs = await page.locator('.tabs').evaluate((el) => Math.round(el.getBoundingClientRect().top));
  expect(phoneTabs).toBeLessThanOrEqual(1);
  const phoneOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(phoneOverflow).toBeLessThanOrEqual(1);
  await page.screenshot({ path: path.join(ARTIFACTS, 'memoir_hobby_scrolled_mobile.png') });

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  await expect(page.locator('#gate')).toBeHidden();
  const stage = page.locator('#timeline .stage').nth(4);
  await stage.scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    const el = document.querySelectorAll('#timeline .stage')[4];
    const y = el.getBoundingClientRect().top + window.scrollY - 12;
    window.scrollTo({ top: Math.max(0, y), behavior: 'instant' });
  });
  await expect(stage.getByRole('heading', { name: '用 AI，重新出发' })).toBeInViewport();
  await expect(stage).toContainText('2023 · 2 月');
  const motoInView = await stage.locator('.ev', { hasText: '约 3500 公里' }).evaluate((el) => {
    const r = el.getBoundingClientRect();
    return r.top >= 0 && r.bottom <= window.innerHeight;
  });
  await page.screenshot({ path: path.join(ARTIFACTS, 'home_stage_2023_desktop.png') });
  if (!motoInView) {
    await stage.locator('.ev', { hasText: '约 3500 公里' }).scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(ARTIFACTS, 'home_moto_desktop.png') });
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    const el = document.querySelectorAll('#timeline .stage')[4];
    const y = el.getBoundingClientRect().top + window.scrollY - 8;
    window.scrollTo({ top: Math.max(0, y), behavior: 'instant' });
  });
  await expect(stage.getByRole('heading', { name: '用 AI，重新出发' })).toBeInViewport();
  await expect(stage).toContainText('2023 · 2 月');
  await page.screenshot({ path: path.join(ARTIFACTS, 'home_stage_2023_mobile.png') });
  await stage.locator('.ev', { hasText: '约 3500 公里' }).scrollIntoViewIfNeeded();
  await expect(stage.locator('.ev', { hasText: '约 3500 公里' })).toBeVisible();
  await page.screenshot({ path: path.join(ARTIFACTS, 'home_moto_mobile.png') });
  expect(errors).toEqual([]);
});

test('old session key does not open the memoir', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('sfl-gate-v1', '1'));
  await page.goto('/memoir/#aihao');
  await expect(page.locator('#gate-form')).toBeVisible();
  expect(await visibleGateText(page)).toBe('请先验证');
});

test.describe('memoir layout', () => {
  test('desktop unlocked preview', async ({ page }) => {
    await arm(page);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/memoir/#work');
    await unlock(page);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    await page.screenshot({ path: path.join(ARTIFACTS, 'memoir_timeline_desktop.png') });
  });

  test('mobile unlocked preview', async ({ page }) => {
    await arm(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/memoir/#work');
    await unlock(page);
    await expect(page.locator('#y2014')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    await page.screenshot({ path: path.join(ARTIFACTS, 'memoir_timeline_mobile.png') });
  });
});

test('back to top stays out of the locked gate', async ({ page }) => {
  await page.goto('/memoir/#education');
  await expect(page.locator('#gate-form')).toBeVisible();
  await expect(page.locator('#toTop')).toBeHidden();
  await expect(page.locator('#gate-submit')).toBeVisible();
  const blocking = await page.locator('#toTop').evaluate((el) => {
    const style = getComputedStyle(el);
    return style.display !== 'none' && style.visibility !== 'hidden' && style.pointerEvents !== 'none';
  });
  expect(blocking).toBe(false);
});

test('sticky volume tabs, anchors, and back to top on desktop', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));
  await arm(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/memoir/#education');
  await unlock(page);
  await expect(page.locator('#toTop')).toBeHidden();
  await expect(page.locator('.edu-nav')).toHaveCSS('position', 'static');
  await expect(page.locator('.emo-nav')).toHaveCSS('position', 'static');
  await expect(page.locator('.years')).toHaveCSS('position', 'sticky');

  await page.evaluate(() => {
    const el = document.getElementById('edu-college');
    const bar = document.querySelector('.tabs').getBoundingClientRect().height;
    const y = el.getBoundingClientRect().top + window.scrollY - bar - 14;
    window.scrollTo({ top: Math.max(0, y), behavior: 'auto' });
  });
  await expect(page.locator('#toTop')).toBeVisible();
  await expect(page.locator('#toTop')).toHaveAttribute('aria-label', '返回顶部');
  const stuck = await page.locator('.tabs').evaluate((el) => Math.round(el.getBoundingClientRect().top));
  expect(stuck).toBeLessThanOrEqual(1);
  const eduNavTop = await page.locator('.edu-nav').evaluate((el) => Math.round(el.getBoundingClientRect().top));
  expect(eduNavTop).toBeLessThan(0);
  const button = await page.locator('#toTop').evaluate((el) => {
    const r = el.getBoundingClientRect();
    const tabs = document.querySelector('.tabs').getBoundingClientRect();
    const overlap = !(r.bottom < tabs.top || r.top > tabs.bottom || r.right < tabs.left || r.left > tabs.right);
    return {
      left: r.left,
      right: r.right,
      top: r.top,
      bottom: r.bottom,
      vw: window.innerWidth,
      vh: window.innerHeight,
      overlap,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  expect(button.left).toBeGreaterThan(button.vw * 0.7);
  expect(button.right).toBeLessThanOrEqual(button.vw - 8);
  expect(button.bottom).toBeLessThanOrEqual(button.vh - 8);
  expect(button.top).toBeGreaterThan(button.vh * 0.5);
  expect(button.overlap).toBe(false);
  expect(button.overflow).toBeLessThanOrEqual(1);
  await expect(page.locator('#edu-college')).toBeVisible();
  await page.screenshot({ path: path.join(ARTIFACTS, 'memoir_study_scrolled_desktop.png') });

  await page.locator('.edu-nav button', { hasText: '初中' }).click();
  await expectAnchorClear(page, '#edu-junior');
  await page.getByRole('tab', { name: '情感' }).click();
  await expect(page.locator('#panel-qinggan')).toBeVisible();
  await expect(page.locator('#panel-education')).toBeHidden();
  await expect(page).toHaveURL(/\/memoir\/#qinggan$/);
  const people = await page.locator('#emo-people').evaluate((el) => {
    const r = el.getBoundingClientRect();
    const bar = document.querySelector('.tabs').getBoundingClientRect().bottom;
    return { top: r.top, bottom: r.bottom, bar, vh: window.innerHeight };
  });
  expect(people.top).toBeGreaterThanOrEqual(people.bar - 2);
  expect(people.bottom).toBeLessThanOrEqual(people.vh + 2);
  await page.locator('.emo-nav button', { hasText: '家里的人' }).click();
  await expectAnchorClear(page, '#emo-family');

  await page.getByRole('tab', { name: '工作' }).click();
  await expect(page.locator('#panel-work')).toBeVisible();
  await page.locator('.years button', { hasText: '2024–2025' }).click();
  await expectAnchorClear(page, '#y2025');
  const yearsStuck = await page.locator('.years').evaluate((el) => {
    const y = el.getBoundingClientRect();
    const tabs = document.querySelector('.tabs').getBoundingClientRect();
    return { top: Math.round(y.top), tabsBottom: Math.round(tabs.bottom) };
  });
  expect(Math.abs(yearsStuck.top - yearsStuck.tabsBottom)).toBeLessThanOrEqual(2);

  await page.locator('#toTop').click();
  await page.waitForFunction(() => window.scrollY < 4);
  await expect(page.locator('#toTop')).toBeHidden();
  await expect(page.locator('#panel-work')).toBeVisible();
  const tabsTop = await page.locator('.tabs').evaluate((el) => el.getBoundingClientRect().top);
  expect(tabsTop).toBeGreaterThan(40);
  expect(errors).toEqual([]);
});

test('sticky volume tabs and back to top on a phone', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));
  await arm(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/memoir/#education');
  await unlock(page);
  await expect(page.locator('#toTop')).toBeHidden();
  await expect(page.locator('.years')).toHaveCSS('position', 'static');
  await expect(page.locator('.edu-nav')).toHaveCSS('position', 'static');

  await page.evaluate(() => {
    const el = document.getElementById('edu-later');
    const bar = document.querySelector('.tabs').getBoundingClientRect().height;
    const y = el.getBoundingClientRect().top + window.scrollY - bar - 28;
    window.scrollTo({ top: Math.max(0, y), behavior: 'auto' });
  });
  await expect(page.locator('#toTop')).toBeVisible();
  await expect(page.getByRole('button', { name: '返回顶部' })).toBeVisible();
  const phone = await page.evaluate(() => {
    const tabs = document.querySelector('.tabs').getBoundingClientRect();
    const btn = document.getElementById('toTop').getBoundingClientRect();
    const nav = document.querySelector('.edu-nav').getBoundingClientRect();
    return {
      tabsTop: Math.round(tabs.top),
      navTop: Math.round(nav.top),
      btnRight: btn.right,
      btnBottom: btn.bottom,
      vw: window.innerWidth,
      vh: window.innerHeight,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  expect(phone.tabsTop).toBeLessThanOrEqual(1);
  expect(phone.navTop).toBeLessThan(0);
  expect(phone.btnRight).toBeLessThanOrEqual(phone.vw - 8);
  expect(phone.btnBottom).toBeLessThanOrEqual(phone.vh - 8);
  expect(phone.overflow).toBeLessThanOrEqual(1);
  await page.screenshot({ path: path.join(ARTIFACTS, 'memoir_study_scrolled_mobile.png') });

  await page.locator('.edu-nav button', { hasText: '高中' }).click();
  await expectAnchorClear(page, '#edu-high');
  await page.getByRole('tab', { name: '爱好' }).click();
  await expect(page.locator('#panel-aihao')).toBeVisible();
  const hobby = await page.locator('#panel-aihao h2').evaluate((el) => {
    const top = el.getBoundingClientRect().top;
    const bar = document.querySelector('.tabs').getBoundingClientRect().bottom;
    return { top, bar };
  });
  expect(hobby.top).toBeGreaterThanOrEqual(hobby.bar - 2);
  await page.getByRole('tab', { name: '工作' }).click();
  await page.locator('.years button', { hasText: '2014' }).click();
  await expectAnchorClear(page, '#y2014');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);

  await page.locator('#toTop').click();
  await page.waitForFunction(() => window.scrollY < 4);
  await expect(page.locator('#toTop')).toBeHidden();
  expect(errors).toEqual([]);
});

test('back to top honors reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await arm(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/memoir/#qinggan');
  await unlock(page);
  await page.evaluate(() => window.scrollTo(0, 1600));
  await expect(page.locator('#toTop')).toBeVisible();
  await page.locator('#toTop').click();
  expect(await page.evaluate(() => window.scrollY)).toBeLessThan(5);
  await expect(page.locator('#toTop')).toBeHidden();
  await expect(page.locator('#panel-qinggan')).toBeVisible();
});

test('homepage timeline has a back to top control', async ({ page }) => {
  await arm(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  await unlock(page);
  await expect(page.locator('#toTop')).toBeHidden();
  await page.evaluate(() => {
    const el = document.querySelectorAll('#timeline .stage')[3];
    const y = el.getBoundingClientRect().top + window.scrollY - 160;
    window.scrollTo({ top: Math.max(0, y), behavior: 'instant' });
  });
  await expect(page.getByRole('heading', { name: '成家立业' })).toBeVisible();
  await expect(page.locator('#toTop')).toBeVisible();
  await expect(page.locator('#toTop')).toHaveAttribute('aria-label', '返回顶部');
  const homeBox = await page.locator('#toTop').boundingBox();
  expect(homeBox.x).toBeGreaterThan(1280 * 0.7);
  expect(homeBox.y + homeBox.height).toBeLessThanOrEqual(900 - 8);
  expect(homeBox.y).toBeGreaterThan(900 * 0.6);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await page.screenshot({ path: path.join(ARTIFACTS, 'home_timeline_scrolled.png') });
  await page.locator('#toTop').click();
  await page.waitForFunction(() => window.scrollY < 4);
  await expect(page.locator('#toTop')).toBeHidden();
  await expect(page.locator('.hero h1')).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, 900));
  await expect(page.locator('#toTop')).toBeVisible();
  const phoneOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(phoneOverflow).toBeLessThanOrEqual(1);
  const box = await page.locator('#toTop').boundingBox();
  expect(box.x + box.width).toBeLessThanOrEqual(390 - 8);
  expect(box.y + box.height).toBeLessThanOrEqual(844 - 8);
  await page.locator('#toTop').click();
  await page.waitForFunction(() => window.scrollY < 4);
});
