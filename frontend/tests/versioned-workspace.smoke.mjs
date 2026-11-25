import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, expect } from '@playwright/test'

const [base, output] = process.argv.slice(2)
assert.ok(base && output, 'Usage: node tests/versioned-workspace.smoke.mjs <app-base-url> <screenshot-directory>')
const host = new URL(base)
assert.ok(host.hostname === '127.0.0.1' || /^chuxin-[a-f0-9]+\.31-220-80-196\.sslip\.io$/.test(host.hostname), 'Use a dedicated versioned preview')
const users = {
  user: { name: process.env.CHUXIN_TEST_USER, secret: process.env.CHUXIN_TEST_USER_PASSWORD_FILE },
  admin: { name: process.env.CHUXIN_TEST_ADMIN, secret: process.env.CHUXIN_TEST_ADMIN_PASSWORD_FILE },
}
mkdirSync(output, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })

async function visit(page, path) {
  assert.ok((await page.goto(`${base}${path}`)).ok())
}

async function login(page, role) {
  const { name, secret } = users[role]
  assert.ok(name && secret, `Set the preview ${role} and password file environment variables`)
  await visit(page, '/login')
  await page.getByTestId(role === 'admin' ? 'role-doctor' : 'role-user').click()
  await page.getByTestId('username-input').fill(name)
  await page.getByTestId('password-input').fill(readFileSync(secret, 'utf8').trim())
  await page.locator('form').getByRole('button', { name: '登录', exact: true }).click()
  await expect(page.getByTestId('service-shell')).toBeVisible()
}

async function heading(page, title) {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title)
  await expect(page.getByTestId('service-page-header').getByRole('heading', { level: 1 })).toHaveText(title)
}

async function measure(page, title, firstBlock, file) {
  await heading(page, title)
  await expect(firstBlock).toBeVisible()
  await page.evaluate(async () => { await document.fonts.ready; window.scrollTo(0, 0) })
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${title}: horizontal overflow`)
  const header = await page.getByTestId('service-page-header').boundingBox()
  const h1 = await page.getByRole('heading', { level: 1 }).boundingBox()
  const content = await firstBlock.boundingBox()
  await page.screenshot({ path: join(output, file), animations: 'disabled' })
  return { height: header.height, left: h1.x, bodyLeft: content.x, gap: content.y - header.y - header.height }
}

async function verifyReports(page) {
  const summary = page.getByTestId('work-records').locator('ul a').filter({ hasText: /gad.?7/i })
  await expect(summary).toHaveCount(1)
  const latestId = new URL(await summary.getAttribute('href'), base).searchParams.get('recordId')
  await summary.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText(/gad.?7/i)
  await expect(dialog).toContainText('总分')
  await dialog.getByRole('button', { name: '关闭报告' }).click()
  await visit(page, '/')
  await page.getByRole('link', { name: '查看全部记录' }).click()
  const rows = page.locator('[data-record-id]').filter({ has: page.getByRole('heading', { name: /gad.?7/i }) })
  await expect(rows).toHaveCount(2)
  const seen = new Map()
  for (const row of await rows.all()) {
    const time = row.locator('time')
    const id = await row.getAttribute('data-record-id')
    seen.set(id, await time.getAttribute('datetime'))
    await row.getByRole('button', { name: '查看报告', exact: true }).click()
    await expect(dialog).toContainText(await time.textContent())
    await expect(dialog).toContainText('总分')
    await dialog.getByRole('button', { name: '关闭报告' }).click()
  }
  assert.equal(seen.size, 2)
  assert.equal(new Set(seen.values()).size, 2)
  assert.equal(latestId, [...seen].sort((a, b) => Date.parse(b[1]) - Date.parse(a[1]))[0][0])
}

const participantPages = {
  '/assessment-tasks': '测评任务', '/scale-assessment': '量表测评', '/assessment': 'AI 多模态评估',
  '/brain-intervention': '脑机调控', '/healing': '疗愈', '/profile/healing-plan': '干预计划', '/profile': '个人中心',
}
const adminPages = {
  '/admin/dashboard': '数据看板', '/admin/patients': '参与者管理', '/admin/assessment-task-publishing': '发布测评任务',
  '/admin/intervention-task-publishing': '发布干预任务', '/admin/brain-intervention-reports': '训练报告',
  '/admin/scale-assessments': '量表测评', '/admin/neuropsych-assessments': '神经心理测评',
  '/admin/knowledge': '知识库', '/admin/alerts': '预警消息', '/admin/departments': '部门管理',
}

try {
  for (const [width, height] of [[1440, 1000], [390, 844]]) {
    const options = { viewport: { width, height }, isMobile: width < 700, hasTouch: width < 700 }
    const context = await browser.newContext(options)
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    await login(page, 'user')
    await visit(page, '/')
    const next = page.getByTestId('work-current-link')
    await expect(next).toHaveText('继续测评')
    await expect(page.getByTestId('work-records').locator('ul a').first()).toBeVisible()
    const current = page.getByTestId('work-current')
    const [taskBox, interventionBox] = await Promise.all([current.boundingBox(), page.getByTestId('work-intervention').boundingBox()])
    if (width < 700) {
      assert.equal(interventionBox.x, taskBox.x)
      assert.ok(interventionBox.y >= taskBox.y + taskBox.height)
    } else {
      assert.equal(interventionBox.y, taskBox.y)
      assert.ok(interventionBox.x >= taskBox.x + taskBox.width)
    }
    const home = await measure(page, '我的工作台', current, `home-${width}.png`)
    await next.click()
    await page.waitForURL(/\/assessment-tasks\/[^/]+$/)
    const detailUrl = page.url()
    await expect(page.getByTestId('task-overview')).toBeVisible()
    const back = page.getByRole('link', { name: '返回测评任务', exact: true })
    await expect(back).toHaveCount(1)
    const detail = await measure(page, '测评任务详情', back, `task-${width}.png`)
    await back.click()
    await expect(page).toHaveURL(`${base}/assessment-tasks`)
    await page.goto(detailUrl)
    await expect(page).toHaveURL(detailUrl)
    await page.getByTestId('task-continue').click()
    await page.waitForURL(/\/neuropsych-assessment\/records\//)
    await expect(page.locator('iframe[title]').first()).toBeVisible()
    await visit(page, '/neuropsych-assessment')
    await expect(page.getByText('正在加载神经心理测评...')).toHaveCount(0)
    const neuro = await measure(page, '神经心理', page.locator('.service-main .service-band').first(), `neuro-${width}.png`)
    for (const metrics of [home, detail, neuro]) assert.equal(metrics.left, metrics.bodyLeft)
    assert.deepEqual(detail, home)
    assert.deepEqual(neuro, home)
    await visit(page, '/')
    await verifyReports(page)
    for (const [path, title] of Object.entries(participantPages)) {
      await visit(page, path)
      await heading(page, title)
    }
    assert.deepEqual(errors, [])
    await context.close()

    const adminContext = await browser.newContext(options)
    const adminPage = await adminContext.newPage()
    await login(adminPage, 'admin')
    for (const [path, title] of Object.entries(adminPages)) {
      await visit(adminPage, path)
      await heading(adminPage, title)
    }
    await adminContext.close()
    console.log(`${width}×${height}: ${JSON.stringify(home)}; continue, back, both history reports and all main headings passed`)
  }
} finally {
  await browser.close()
}
