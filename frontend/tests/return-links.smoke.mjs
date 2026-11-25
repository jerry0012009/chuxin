import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium, expect } from '@playwright/test'

const [base] = process.argv.slice(2)
assert.match(new URL(base).hostname, /^(127\.0\.0\.1|chuxin-[a-f0-9]+\.31-220-80-196\.sslip\.io)$/)
const { CHUXIN_TEST_USER, CHUXIN_TEST_USER_PASSWORD_FILE, CHROMIUM_PATH } = process.env
assert.ok(CHUXIN_TEST_USER && CHUXIN_TEST_USER_PASSWORD_FILE, 'Use a preview test account')
const browser = await chromium.launch({ executablePath: CHROMIUM_PATH })
const profileRoutes = [
  ['personal', '基本信息管理', null],
  ['smart-band', '手环数据', '手环数据'],
  ['privacy', '隐私与安全', '隐私安全'],
  ['subscription', '会员中心', '会员订阅'],
  ['connect-doctor', '对接管理员', '对接管理员'],
  ['about', '关于我们', '关于我们'],
]

try {
  for (const [width, height, headerHeight] of [[1440, 1000, 69], [390, 844, 56]]) {
    const mobile = width < 700
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: mobile, isMobile: mobile })
    const page = await context.newPage()
    const activate = (locator) => mobile ? locator.tap() : locator.click()
    const heading = (tab, title) => expect(tab.getByTestId('service-page-header').getByRole('heading', { level: 1 })).toHaveText(title)
    const visit = async (tab, path) => assert.ok((await tab.goto(`${base}${path}`)).ok())
    const nav = async (path) => {
      if (mobile) await activate(page.getByRole('button', { name: /全部入口/ }))
      await activate(page.locator(`#service-navigation a[href="${new URL(base).pathname}${path}"]`))
    }
    const checkHeader = async (tab) => {
      const header = tab.getByTestId('service-page-header')
      await expect(header.getByRole('link')).toHaveCount(0)
      const metrics = await header.locator('.service-palace').evaluate(async (img) => {
        await img.decode()
        const bounds = img.getBoundingClientRect()
        const bar = img.closest('header').getBoundingClientRect()
        return [bar.height, img.naturalWidth, img.naturalHeight, getComputedStyle(img).objectFit,
          bounds.top > bar.top && bounds.bottom < bar.bottom && bounds.left > bar.left && bounds.right < bar.right]
      })
      assert.deepEqual(metrics, [headerHeight, 810, 128, 'contain', true])
    }
    const verifyBack = async (tab, title, label, destination, destinationTitle) => {
      await heading(tab, title)
      await checkHeader(tab)
      const link = tab.getByTestId('page-back-link')
      await expect(link).toHaveAccessibleName(label)
      await expect(link).toHaveAttribute('href', `${new URL(base).pathname}${destination}`)
      assert.ok(await link.evaluate((el) => el === document.querySelector('.service-main')?.firstElementChild))
      await activate(link)
      await expect(tab).toHaveURL(`${base}${destination}`)
      await heading(tab, destinationTitle)
    }
    const verifyDirect = async (path, ...args) => {
      const tab = await context.newPage()
      await visit(tab, path)
      await verifyBack(tab, ...args)
      await tab.close()
    }

    await visit(page, '/login')
    await activate(page.getByTestId('role-user'))
    await page.getByTestId('username-input').fill(CHUXIN_TEST_USER)
    await page.getByTestId('password-input').fill(readFileSync(CHUXIN_TEST_USER_PASSWORD_FILE, 'utf8').trim())
    await activate(page.locator('form').getByRole('button', { name: '登录', exact: true }))
    await heading(page, '我的工作台')

    for (const [path, title] of [['/assessment-tasks', '测评任务'], ['/profile/healing-plan', '干预计划']]) {
      await nav(path)
      await heading(page, title)
      await checkHeader(page)
      await expect(page.getByTestId('page-back-link')).toHaveCount(0)
      await expect(page.getByRole('button', { name: '返回', exact: true })).toHaveCount(0)
      if (title === '干预计划') {
        await activate(page.getByRole('button', { name: '刷新', exact: true }))
        await expect(page.getByText(/今日已完成/)).toBeVisible()
      }
      await nav('/')
      await heading(page, '我的工作台')
    }

    await activate(page.getByTestId('work-current-link'))
    await expect(page.getByTestId('task-continue')).toBeVisible()
    await expect(page.getByRole('progressbar', { name: '必办测评进度' })).toBeVisible()
    await expect(page.getByRole('heading', { name: /办理步骤/ })).toBeVisible()
    const taskPath = new URL(page.url()).pathname.slice(new URL(base).pathname.length)
    const taskReturn = ['测评任务详情', '返回测评任务', '/assessment-tasks', '测评任务']
    await verifyBack(page, ...taskReturn)
    await verifyDirect(taskPath, ...taskReturn)

    await nav('/profile')
    await heading(page, '个人中心')
    const profileColors = await page.getByTestId('profile-edit-trigger').evaluate((edit) => [
      getComputedStyle(edit.closest('.isolate')).backgroundColor,
      getComputedStyle(document.querySelector('.service-masthead')).backgroundColor,
    ])
    assert.deepEqual(profileColors, ['rgb(92, 32, 42)', 'rgb(92, 32, 42)'])
    for (const [suffix, title, menu] of profileRoutes) {
      const profileReturn = [title, '返回个人中心', '/profile', '个人中心']
      // Basic information has no profile-menu entry in the baseline.
      if (menu) {
        await activate(page.getByRole('button', { name: new RegExp(`^${menu}`) }))
        await verifyBack(page, ...profileReturn)
      }
      await verifyDirect(`/profile/${suffix}`, ...profileReturn)
    }

    await nav('/assessment')
    await activate(page.getByRole('button', { name: '房树人（HTP）评估' }))
    const htpReturn = ['房树人心理测评', '返回 AI 多模态评估', '/assessment', 'AI 多模态评估']
    await verifyBack(page, ...htpReturn)
    await verifyDirect('/assessment/htp', ...htpReturn)

    await nav('/brain-intervention')
    await activate(page.getByRole('button', { name: '查看训练报告', exact: true }))
    const brainReturn = ['脑机训练报告', '返回脑机调控', '/brain-intervention', '脑机调控']
    await verifyBack(page, ...brainReturn)
    await verifyDirect('/brain-intervention/reports', ...brainReturn)
    await context.close()
    console.log(`${width}×${height}: both primary routes and all nine subpage returns passed; palace, header and profile color retained`)
  }
} finally {
  await browser.close()
}
