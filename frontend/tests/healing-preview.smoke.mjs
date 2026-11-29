import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, expect } from '@playwright/test'

const [base, output] = process.argv.slice(2)
assert.ok(base && output, 'Usage: node tests/healing-preview.smoke.mjs <app-base-url> <screenshot-directory>')
assert.match(new URL(base).hostname, /^(127\.0\.0\.1|chuxin-[a-f0-9]+\.31-220-80-196\.sslip\.io)$/)
const { CHUXIN_TEST_USER, CHUXIN_TEST_USER_PASSWORD_FILE, CHROMIUM_PATH } = process.env
assert.ok(CHUXIN_TEST_USER && CHUXIN_TEST_USER_PASSWORD_FILE, 'Use a preview test account')
mkdirSync(output, { recursive: true })
const browser = await chromium.launch({ executablePath: CHROMIUM_PATH })

async function hit(target) {
  return target.evaluate((element) => {
    const { x, y, width, height } = element.getBoundingClientRect()
    const hit = document.elementFromPoint(x + width / 2, y + height / 2)
    return { target: element.contains(hit), inDialog: !!hit?.closest('[role="dialog"]') }
  })
}

try {
  for (const [width, height] of [[1440, 1000], [390, 844]]) {
    const mobile = width < 700
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: mobile, isMobile: mobile })
    const activate = (locator) => mobile ? locator.tap() : locator.click()
    const tab = (name) => activate(page.getByTestId(`healing-tab-${name}`))
    const screenshot = async (name) => {
      await page.evaluate(async () => { await document.fonts.ready; window.scrollTo(0, 0) })
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${name}: horizontal overflow`)
      await page.screenshot({ path: join(output, `${name}-${width}.png`), animations: 'disabled' })
    }

    assert.ok((await page.goto(`${base}/login`)).ok())
    await activate(page.getByTestId('role-user'))
    await page.getByTestId('username-input').fill(CHUXIN_TEST_USER)
    await page.getByTestId('password-input').fill(readFileSync(CHUXIN_TEST_USER_PASSWORD_FILE, 'utf8').trim())
    await activate(page.locator('form').getByRole('button', { name: '登录', exact: true }))
    await activate(page.getByTestId('home-feature-healing'))
    const workbench = page.locator(`#service-navigation a[href="${new URL(base).pathname}/"]`)
    const menu = page.locator('.service-menu-toggle')
    const nav = mobile ? menu : workbench
    await tab('knowledge')
    const search = page.getByTestId('healing-knowledge-search')
    const dialog = page.getByTestId('healing-knowledge-detail')
    const cards = page.getByTestId('healing-knowledge-item')
    assert.deepEqual(await hit(search), { target: true, inDialog: false })
    assert.deepEqual(await hit(nav), { target: true, inDialog: false })

    await activate(page.getByTestId('healing-knowledge-type-article'))
    const articleTitle = (await cards.first().getByRole('heading').innerText()).trim()
    const keyword = articleTitle.slice(0, 4)
    await activate(search)
    await page.keyboard.insertText(keyword)
    await expect(search).toHaveValue(keyword)
    await expect(cards.first()).toHaveAttribute('data-content-type', 'article')
    await expect(cards.first()).toContainText(keyword)
    await activate(cards.first().getByRole('button', { name: articleTitle, exact: true }))
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('heading', { name: articleTitle })).toBeVisible()
    assert.deepEqual(await hit(nav), { target: false, inDialog: true })
    await activate(dialog.getByRole('button', { name: '关闭知识详情' }))
    await expect(dialog).toHaveCount(0)
    await activate(search)
    await search.clear()

    await activate(page.getByTestId('healing-knowledge-type-video'))
    await expect(cards.first()).toHaveAttribute('data-content-type', 'video')
    await activate(cards.first().locator('.knowledge-title'))
    await expect(dialog.locator('video')).toBeVisible()
    await activate(dialog.getByRole('button', { name: '关闭知识详情' }))
    await expect(dialog).toHaveCount(0)
    await activate(page.getByTestId('healing-knowledge-sort-latest'))
    await expect(page.getByTestId('healing-knowledge-sort-latest')).toHaveAttribute('aria-pressed', 'true')
    await activate(page.getByTestId('healing-knowledge-type-article'))
    await screenshot('knowledge')

    await tab('meditation')
    const play = page.getByTestId('healing-toggle-play')
    await activate(play)
    await page.waitForFunction(() => {
      const audio = document.querySelector('audio')
      return audio && !audio.paused && audio.currentTime > 0.25
    })
    await activate(play)
    await expect(play).toHaveAttribute('aria-label', '播放')
    await screenshot('meditation')

    await tab('diary')
    const diary = page.getByTestId('healing-diary-content')
    await expect(page.getByTestId('healing-diary-calendar')).toBeVisible()
    await activate(page.getByTestId('healing-diary-mood-good'))
    await expect(page.getByTestId('healing-diary-mood-good')).toHaveAttribute('aria-pressed', 'true')
    await activate(diary)
    await diary.fill('预览验收：只验证编辑，不提交。')
    await expect(diary).toHaveValue('预览验收：只验证编辑，不提交。')
    await expect(page.getByTestId('healing-diary-save')).toBeEnabled()
    await screenshot('diary')
    await tab('knowledge')
    if (mobile) await activate(menu)
    await activate(workbench)
    await expect(page.getByRole('heading', { name: '我的工作台', level: 1 })).toBeVisible()
    await page.close()
    console.log(`${width}×${height}: search, filters, article/video detail, modal hit test, audio, diary editing, and workbench navigation passed`)
  }
} finally {
  await browser.close()
}
