import { expect, test } from '@playwright/test'
import { MockBackend, openApp } from './mockBackend'
import { expectCompactModal } from './modalAssertions'

test('默认 900×700 窗口没有导航缝隙或外层滚动条', async ({ page }) => {
  await openApp(page)
  const header = await page.locator('.app-header').boundingBox()
  const content = await page.locator('.app-content').boundingBox()
  expect(header?.height).toBe(58)
  expect(content?.y).toBe(58)
  const scroll = await page.locator('.app-scroll > .n-scrollbar-container').evaluate(element => [element.clientHeight, element.scrollHeight])
  expect(scroll[0]).toBe(scroll[1])
  await expect(page.locator('.action-bar')).toBeInViewport()
  await expect(page.locator('.action-bar')).toHaveCSS('position', 'static')
})

test('扣除窗口标题栏和边框后的默认客户区仍无外层滚动条', async ({ page }) => {
  await page.setViewportSize({ width: 884, height: 661 })
  await openApp(page)
  const scroll = await page.locator('.app-scroll > .n-scrollbar-container').evaluate(element => [element.clientHeight, element.scrollHeight])
  expect(scroll[0]).toBe(scroll[1])
  await expect(page.locator('.action-bar')).toBeInViewport()
})

test('断线提示展开时默认窗口仍不溢出，重试和下载请求正确', async ({ page }) => {
  const backend = await openApp(page, { connected: false })
  await expect(page.getByRole('button', { name: '重试连接' })).toBeVisible()
  await page.getByRole('button', { name: '重试连接' }).click()
  await expect.poll(() => backend.callsFor('reconnect').length).toBe(2)
  await page.getByRole('button', { name: '下载 Smithbox' }).click()
  await expect.poll(() => backend.lastCall('open_url')?.args).toEqual(['https://github.com/vawser/Smithbox/releases/latest'])
  const scroll = await page.locator('.app-scroll > .n-scrollbar-container').evaluate(element => [element.clientHeight, element.scrollHeight])
  expect(scroll[0]).toBe(scroll[1])
  await expect(page.locator('.action-bar')).toBeInViewport()
})

test('断线时遗物盒数量正确，加载和批量应用不会误发请求', async ({ page }) => {
  const backend = new MockBackend({ connected: false })
  backend.seedItem(101)
  await backend.install(page)
  await page.goto('/')
  await expect(page.locator('.nav-count')).toHaveText('1')
  await page.locator('[data-tour="box-nav"]').click()
  await page.locator('.box-item-row').dblclick()
  await expect(page.getByText('请先连接 Smithbox，再加载遗物配置')).toBeVisible()
  expect(backend.callsFor('set_shop')).toHaveLength(0)
  await page.getByRole('button', { name: '批量应用', exact: true }).click()
  await expect(page.getByText('请先连接 Smithbox，再批量应用')).toBeVisible()
  expect(backend.callsFor('batch_apply')).toHaveLength(0)
})

test('更新提示可下载、关闭，并且不会挤出窗口滚动条', async ({ page }) => {
  const backend = await openApp(page, { update: true })
  const alert = page.locator('.update-wrap')
  await expect(alert.getByText('发现新版本 9.9.9')).toBeVisible()
  await alert.getByRole('button', { name: '下载更新' }).click()
  await expect.poll(() => backend.lastCall('open_url')?.args).toEqual(['https://example.test/update'])
  await alert.locator('.n-alert__close').click()
  await expect(alert).toHaveCount(0)
  const scroll = await page.locator('.app-scroll > .n-scrollbar-container').evaluate(element => [element.clientHeight, element.scrollHeight])
  expect(scroll[0]).toBe(scroll[1])
})

test('主题按钮切换文档主题并持久化设置', async ({ page }) => {
  const backend = await openApp(page)
  await page.getByRole('button', { name: '切换主题' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await expect.poll(() => backend.lastCall('save_settings')?.args).toEqual([{ theme: 'light' }])
  await page.getByRole('button', { name: '切换主题' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect.poll(() => backend.lastCall('save_settings')?.args).toEqual([{ theme: 'dark' }])
})

test('帮助图片可预览，完整新手引导可逐步完成并保存状态', async ({ page }) => {
  const backend = await openApp(page)
  await page.getByRole('button', { name: '使用帮助' }).click()
  const help = page.locator('.help-modal')
  await expectCompactModal(help, 620)
  await help.locator('.help-step .n-image img').first().click()
  await expect(page.locator('.n-image-preview-container')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.n-image-preview-container')).toHaveCount(0)

  await help.getByRole('button', { name: '开始界面引导' }).click()
  const titles = [
    '欢迎使用 Relic Picker', '选择购买选项与颜色', '添加想要的效果',
    '浏览匹配遗物', '随机、保存或应用', '遗物盒与创意工坊',
  ]
  for (const [index, title] of titles.entries()) {
    const popover = page.locator('.driver-popover')
    await expect(popover.getByText(title, { exact: true })).toBeVisible()
    await popover.getByRole('button', { name: index === titles.length - 1 ? '完成' : '下一步' }).click()
  }
  await expect(page.locator('.driver-popover')).toHaveCount(0)
  await expect.poll(() => backend.lastCall('save_settings')?.args).toEqual([{ onboarded: true }])
})
