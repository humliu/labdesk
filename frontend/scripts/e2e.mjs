import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const here = path.dirname(fileURLToPath(import.meta.url))
const docs = path.resolve(here, '../../docs')
const screenshots = path.join(docs, 'screenshots')
const testing = path.join(docs, 'testing')
await mkdir(screenshots, { recursive: true })
await mkdir(testing, { recursive: true })

const baseUrl = process.env.E2E_BASE_URL || 'http://127.0.0.1:5173'
const browserPath = process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const browser = await chromium.launch({ headless: true, executablePath: browserPath })
const context = await browser.newContext({ viewport: { width: 1440, height: 920 }, deviceScaleFactor: 1 })
const page = await context.newPage()
const steps = []
const screenshotsTaken = []
const issues = []
page.on('console', (message) => { if (message.type() === 'error') issues.push(`console: ${message.text()}`) })
page.on('pageerror', (error) => issues.push(`page: ${error.message}`))
page.on('response', (response) => { if (response.status() >= 400) issues.push(`http ${response.status()}: ${response.url()}`) })

async function step(name, action) {
  await action()
  steps.push({ name, status: 'passed' })
  console.log(`PASS  ${name}`)
}

async function shot(name, height = 920) {
  await page.setViewportSize({ width: 1440, height })
  await page.waitForTimeout(180)
  await page.screenshot({ path: path.join(screenshots, `${name}.png`), fullPage: false })
  screenshotsTaken.push(`${name}.png`)
  await page.setViewportSize({ width: 1440, height: 920 })
}

async function login(roleIndex) {
  await page.goto(`${baseUrl}/login`, { waitUntil: 'networkidle' })
  await page.locator('.demo-account').nth(roleIndex).click()
  await page.locator('.login-submit').click()
  await page.waitForURL(`${baseUrl}/`)
}

async function logout() {
  await page.locator('.logout-button').click()
  await page.waitForURL(`${baseUrl}/login`)
}

async function expectSuccess(pattern) {
  const toast = page.locator('.toast-success').filter({ hasText: pattern }).last()
  await toast.waitFor({ state: 'visible' })
  assert.match(await toast.innerText(), pattern)
}

let failure
try {
  await step('打开登录页，三个演示角色入口与登录表单可见', async () => {
    await page.goto(`${baseUrl}/login`, { waitUntil: 'networkidle' })
    assert.equal(await page.locator('.demo-account').count(), 3)
    assert.equal(await page.locator('.login-submit').isEnabled(), true)
    await shot('01-login')
  })

  await step('设备管理员登录并进入运行总览', async () => {
    await page.locator('.demo-account').nth(1).click()
    await page.locator('.login-submit').click()
    await page.waitForURL(`${baseUrl}/`)
    await page.waitForSelector('.stat-card')
    assert.equal(await page.locator('.stat-card').count(), 4)
    assert.match(await page.locator('.welcome-strip').innerText(), /陈启明/)
    await shot('02-dashboard')
  })

  await step('设备资源页展示设备、状态与管理员维护入口', async () => {
    await page.locator('.nav-item', { hasText: '设备资源' }).click()
    await page.waitForSelector('.equipment-card')
    assert.equal(await page.locator('.equipment-card').count(), 9)
    assert.equal(await page.locator('.equipment-card.equipment-maintenance').count(), 1)
    assert.equal(await page.locator('.equipment-card.equipment-retired').count(), 1)
    await shot('03-equipment', 1253)
  })

  await step('预约管理页按角色展示全部记录与审批、归还操作', async () => {
    await page.locator('.nav-item', { hasText: '预约管理' }).click()
    await page.waitForSelector('.reservation-table')
    assert.equal(await page.locator('.reservation-table tbody tr').count(), 15)
    assert.ok(await page.getByRole('button', { name: '批准' }).count() >= 2)
    assert.ok(await page.getByRole('button', { name: '登记归还' }).count() >= 2)
    await shot('04-reservations')
  })

  await step('维修工单以三列看板展示待处理、维修中、已完成状态', async () => {
    await page.locator('.nav-item', { hasText: '维修工单' }).click()
    await page.waitForSelector('.work-card')
    assert.equal(await page.locator('.kanban-column').count(), 3)
    assert.equal(await page.locator('.work-card').count(), 3)
    assert.match(await page.locator('.kanban-in_progress').innerText(), /矢量网络分析仪/)
    await shot('05-work-orders')
  })

  await step('设备管理员不能看到系统管理导航', async () => {
    assert.equal(await page.locator('.nav-item', { hasText: '用户与权限' }).count(), 0)
    assert.equal(await page.locator('.nav-item', { hasText: '操作审计' }).count(), 0)
  })

  await logout()
  let bookingDate
  const purpose = 'E2E自动化验收：夹具刚度测试'
  await step('普通用户选择设备、查看可用时段并提交预约', async () => {
    await login(0)
    await page.goto(`${baseUrl}/equipment`, { waitUntil: 'networkidle' })
    await page.waitForSelector('.equipment-card.equipment-available')
    await page.locator('.equipment-card.equipment-available .primary-button').first().click()
    await page.waitForSelector('.slot-dot')
    bookingDate = await page.locator('#booking-form input[type=date]').inputValue()
    const free = page.locator('#booking-form select').nth(0)
    await free.selectOption(`${bookingDate}T10:00:00`)
    await page.locator('#booking-form select').nth(1).selectOption(`${bookingDate}T11:00:00`)
    await page.locator('#booking-form input[placeholder="例如：材料性能测试"]').fill(purpose)
    await shot('06-booking-modal')
    await page.locator('.modal-footer button[type=submit]').click()
    await expectSuccess(/预约申请已提交/)
  })

  const reportTitle = '夹具测力传感器零点漂移（E2E验收）'
  await step('普通用户仅查看本人预约并提交故障报修', async () => {
    await page.goto(`${baseUrl}/reservations`, { waitUntil: 'networkidle' })
    await page.waitForSelector('.reservation-table')
    const ownRows = page.locator('.reservation-table tbody tr')
    assert.ok(await ownRows.count() > 0)
    assert.ok((await ownRows.allInnerTexts()).some((text) => text.includes(purpose)))
    const ownData = await page.evaluate(async () => {
      const response = await fetch('http://localhost:8080/api/reservations', {
        headers: { Authorization: `Bearer ${localStorage.getItem('labdesk_token')}` },
      })
      return (await response.json()).data
    })
    assert.ok(ownData.length > 0)
    assert.ok(ownData.every((item) => item.applicantUsername === 'student01'))
    assert.ok(ownData.some((item) => item.purpose === purpose))
    await page.goto(`${baseUrl}/work-orders`, { waitUntil: 'networkidle' })
    await page.locator('.workorder-head-actions .primary-button').click()
    await page.locator('#report-form select').nth(0).selectOption({ label: 'UTM-C64-08 · 微机控制万能材料试验机' })
    await page.locator('#report-form select').nth(1).selectOption('HIGH')
    await page.locator('#report-form input').fill(reportTitle)
    await page.locator('#report-form textarea').fill('加载零点在校准后持续负向漂移，空载预热二十分钟后仍无法归零，已停止继续加载。')
    await shot('07-student-repair-report')
    await page.locator('.modal-footer button[type=submit]').click()
    await expectSuccess(/报修已提交/)
    await page.locator('.kanban-open .work-card', { hasText: reportTitle }).waitFor({ state: 'visible' })
    assert.match(await page.locator('.kanban-open').innerText(), new RegExp(reportTitle))
  })

  await step('普通用户直接访问系统管理页面会被路由守卫送回总览', async () => {
    await page.goto(`${baseUrl}/users`, { waitUntil: 'networkidle' })
    await page.waitForURL(`${baseUrl}/`)
    assert.equal(await page.locator('.stat-card').count(), 4)
  })

  await logout()
  await step('设备管理员在界面批准刚提交的预约', async () => {
    await login(1)
    await page.goto(`${baseUrl}/reservations`, { waitUntil: 'networkidle' })
    await page.waitForSelector('.reservation-table')
    let row = page.locator('.reservation-table tbody tr', { hasText: purpose })
    await row.getByRole('button', { name: '批准' }).click()
    await page.locator('.modal textarea').fill('同意，请按时到工程训练中心领用并遵守设备操作规程。')
    await page.locator('.modal-footer .primary-button').click()
    await expectSuccess(/预约已批准/)
    row = page.locator('.reservation-table tbody tr', { hasText: purpose }).filter({ hasText: '已批准' })
    await row.waitFor({ state: 'visible' })
    assert.match(await row.innerText(), /已批准/)
  })

  await step('设备管理员登记逾期设备归还并释放借用记录', async () => {
    const row = page.locator('.reservation-table tbody tr', { hasText: '材料热传导神经网络训练' })
    await row.getByRole('button', { name: '登记归还' }).click()
    await page.locator('.modal textarea').fill('E2E 验收归还：已核对设备外观与配套电源线，功能测试正常。')
    await page.locator('.modal-footer .primary-button').click()
    await expectSuccess(/归还登记成功/)
    const returnedRow = page.locator('.reservation-table tbody tr', { hasText: '材料热传导神经网络训练' }).filter({ hasText: '已归还' })
    await returnedRow.waitFor({ state: 'visible' })
    assert.match(await returnedRow.innerText(), /已归还/)
  })

  await step('设备管理员受理新报修并使设备进入维修状态', async () => {
    await page.goto(`${baseUrl}/work-orders`, { waitUntil: 'networkidle' })
    const card = page.locator('.work-card', { hasText: reportTitle })
    await card.getByRole('button', { name: '受理并开始维修' }).click()
    await page.locator('.modal-footer .primary-button').click()
    await expectSuccess(/进入维修状态/)
    await page.locator('.kanban-in_progress .work-card', { hasText: reportTitle }).waitFor({ state: 'visible' })
    assert.match(await page.locator('.kanban-in_progress').innerText(), new RegExp(reportTitle))
  })

  await step('设备管理员填写处理结果并完成维修，使设备恢复可用', async () => {
    const card = page.locator('.work-card', { hasText: reportTitle })
    await card.getByRole('button', { name: /填写结果并完成维修/ }).click()
    await page.locator('.modal textarea').fill('更换测力传感器信号线并重新执行零点标定，空载预热三十分钟数据稳定。')
    await page.locator('.modal-footer .primary-button').click()
    await expectSuccess(/恢复可预约/)
    const resolved = page.locator('.kanban-resolved .work-card', { hasText: reportTitle })
    await resolved.waitFor({ state: 'visible' })
    assert.equal(await resolved.count(), 1)
    assert.match(await resolved.innerText(), /更换测力传感器信号线/)
  })

  await logout()
  await step('系统管理员查看用户与角色并创建审计操作', async () => {
    await login(2)
    await page.goto(`${baseUrl}/users`, { waitUntil: 'networkidle' })
    await page.waitForSelector('.user-table')
    assert.equal(await page.locator('.user-table tbody tr').count(), 5)
    assert.equal(await page.locator('.role-system_admin').count(), 1)
    await shot('08-users')
  })

  await step('系统管理员审计日志完整记录登录、预约、归还、报修与维修动作', async () => {
    await page.goto(`${baseUrl}/audit`, { waitUntil: 'networkidle' })
    await page.waitForSelector('.audit-table')
    const text = await page.locator('.audit-table').innerText()
    for (const label of ['批准预约', '登记归还', '提交报修', '开始维修', '完成维修']) {
      assert.ok(text.includes(label), `审计日志缺少动作：${label}`)
    }
    await shot('09-audit')
  })

  assert.deepEqual(issues, [], `浏览器发现错误：${issues.join('; ')}`)
  await writeFile(path.join(testing, 'e2e-summary.json'), JSON.stringify({
    executedAt: new Date().toISOString(),
    baseUrl,
    browser: 'Microsoft Edge (Playwright headless)',
    viewport: '1440x920',
    status: 'passed',
    steps,
    screenshots: screenshotsTaken,
    browserIssues: issues,
  }, null, 2), 'utf8')
  console.log(`\nE2E passed: ${steps.length} steps, ${screenshotsTaken.length} screenshots, 0 browser errors.`)
} catch (error) {
  failure = error
  await writeFile(path.join(testing, 'e2e-summary.json'), JSON.stringify({
    executedAt: new Date().toISOString(), baseUrl, status: 'failed', steps, screenshots: screenshotsTaken,
    browserIssues: issues, failure: error.stack,
  }, null, 2), 'utf8')
  console.error(error)
} finally {
  await browser.close()
}
if (failure) process.exit(1)
