import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, expect } from '@playwright/test'

const [base, output] = process.argv.slice(2)
assert.ok(base && output, 'Provide the preview app URL and screenshot directory')
mkdirSync(output, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
})
const instructions = [
  '对话评估｜选择量表，按提示回答',
  '语音识别｜录制或上传一段语音',
  '表情识别｜开启摄像头，按提示完成采集',
]
async function capture(page, name) {
  await page.evaluate(async () => { await document.fonts.ready })
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'No horizontal overflow')
  await page.screenshot({ path: join(output, `${name}.png`), fullPage: true, animations: 'disabled' })
}
async function login(page, role) {
  await page.goto(`${base}/login`)
  await page.getByTestId(role === 'admin' ? 'role-doctor' : 'role-user').click()
  await page.getByTestId('username-input').fill(role === 'admin' ? 'admin' : 'preview_round1')
  await page.getByTestId('password-input').fill(readFileSync(`/var/lib/chuxin-preview-round3/${role}-password`, 'utf8').trim())
  await page.locator('form').getByRole('button', { name: '登录', exact: true }).click()
  await expect(page.getByTestId('service-shell')).toBeVisible()
}
async function brand(page) {
  const name = page.getByTestId('system-name')
  await expect(name).toBeVisible()
  await expect(name.locator('svg')).toHaveCount(0)
  assert.equal(await name.evaluate((el) => getComputedStyle(el).textAlign), 'left')
  const box = await name.boundingBox()
  const title = await name.locator('.service-brand-title').boundingBox()
  assert.ok(Math.abs(box.x - title.x) < 1, 'System title has no leading icon or frame')
  assert.ok(await page.locator('#service-navigation svg').count() > 0, 'Function icons remain')
}
try {
  for (const [width, height] of [[1536, 1024], [1440, 900], [768, 1024], [390, 844], [375, 667], [320, 568]]) {
    const context = await browser.newContext({ viewport: { width, height }, isMobile: width < 768, hasTouch: width < 768 })
    const page = await context.newPage()
    assert.ok((await page.goto(`${base}/login`)).ok())
    await expect(page.getByTestId('username-input')).toBeVisible()
    await page.locator('.login-landscape img').evaluate(async (img) => { await img.decode() })
    await capture(page, `login-${width}-${height}`)
    const title = await page.locator('.login-title').boundingBox()
    const panel = await page.locator('.login-panel').boundingBox()
    const palace = await page.locator('.login-landscape').boundingBox()
    assert.ok(panel.y >= title.y + title.height, 'Form follows title')
    if (width < 768) {
      const above = panel.y - title.y - title.height
      const below = palace.y - panel.y - panel.height
      assert.ok(below >= 23 && Math.abs(above - below) <= 2, `Balanced mobile gaps: ${above}/${below}`)
    }
    await page.getByTestId('mode-register').click()
    await expect(page.getByTestId('department-select')).toBeVisible()
    await page.getByTestId('role-doctor').click()
    await expect(page.getByTestId('verification-code-input')).toBeVisible()
    await capture(page, `register-${width}-${height}`)
    await context.close()
    console.log(`PASS login/register ${width}x${height}`)
  }
  for (const [width, height] of [[1440, 1000], [390, 844]]) {
    const context = await browser.newContext({ viewport: { width, height }, isMobile: width < 768, hasTouch: width < 768, permissions: ['camera', 'microphone'] })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    await login(page, 'user')
    await page.goto(`${base}/assessment`)
    await expect(page.getByRole('heading', { name: 'AI 多模态评估', level: 1, exact: true })).toBeVisible()
    await expect(page.locator('#service-navigation a').filter({ hasText: 'AI 多模态评估' })).toHaveCount(1)
    await brand(page)
    const guide = page.getByTestId('assessment-guide')
    await expect(guide.locator('li')).toHaveText(instructions)
    const boxes = await guide.locator('li').evaluateAll((items) => items.map((item) => { const { x, y } = item.getBoundingClientRect(); return { x, y } }))
    if (width > 680) assert.ok(boxes.every((box) => box.y === boxes[0].y), 'Desktop instructions in one row')
    else assert.ok(boxes[0].y < boxes[1].y && boxes[1].y < boxes[2].y, 'Mobile instructions stacked')
    const guideBox = await guide.boundingBox()
    const operations = await page.locator('.workspace-content').boundingBox()
    assert.ok(guideBox.y + guideBox.height <= operations.y, 'Instructions precede actions')
    await expect(page.getByTestId('generate-fusion-report')).toBeDisabled()
    await capture(page, `assessment-${width}`)
    await page.getByTestId('assessment-step-voice').click()
    await expect(page.getByRole('button', { name: '上传音频文件' })).toBeVisible()
    await expect(page.getByTestId('assessment-voice-upload')).toBeAttached()
    await page.getByTestId('assessment-voice-record').click()
    await expect(page.getByRole('button', { name: '停止采集' })).toBeVisible()
    await page.getByRole('button', { name: '停止采集' }).click()
    await page.getByTestId('assessment-step-expression').click()
    await page.getByTestId('complete-expression').click()
    await expect(page.getByTestId('expression-live-panel')).toBeVisible()
    await page.waitForFunction(() => document.querySelector('#assessment-panel-expression video')?.readyState >= 2)
    await page.getByTestId('assessment-step-scale').click()
    await page.getByTestId('start-scale-assessment').click()
    await expect(page.getByTestId('scale-dialogue-input')).toBeVisible()
    await page.getByTestId('assessment-step-voice').click()
    await page.getByTestId('assessment-step-scale').click()
    await expect(page.getByTestId('scale-dialogue-input')).toBeVisible()
    await expect(page.getByTestId('generate-fusion-report')).toBeDisabled()
    await page.goto(`${base}/admin/dashboard`)
    await page.waitForURL('**/profile')
    await page.getByRole('button', { name: '退出登录', exact: true }).click()
    await page.waitForURL('**/login')
    await login(page, 'admin')
    await expect(page.getByRole('heading', { name: '数据看板', exact: true })).toBeVisible()
    await brand(page)
    await capture(page, `admin-${width}`)
    await page.getByRole('button', { name: '退出登录', exact: true }).click()
    await page.waitForURL('**/login')
    assert.deepEqual(errors, [])
    await context.close()
    console.log(`PASS ${width}: guidance, titles, both roles, permissions, recording, camera, assessment state and report gate`)
  }
} finally {
  await browser.close()
}
