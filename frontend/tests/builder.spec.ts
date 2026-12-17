import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { openApp } from './mockBackend'
import { expectCompactModal } from './modalAssertions'

async function addEffect(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: '添加效果', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await dialog.getByRole('textbox').fill(name)
  await dialog.locator('.picker-item').filter({ hasText: name }).click()
  await expect(dialog).toBeHidden()
}

async function expectNoOuterScroll(page: Page): Promise<void> {
  const dimensions = await page.locator('.app-scroll > .n-scrollbar-container').evaluate(element => ({
    client: element.clientHeight,
    scroll: element.scrollHeight,
  }))
  expect(dimensions.scroll).toBe(dimensions.client)
  await expect(page.locator('.action-bar')).toBeInViewport()
}

test('来源和颜色控件发出正确参数并更新选中状态', async ({ page }) => {
  const backend = await openApp(page)
  await page.locator('.n-radio-button').filter({ hasText: '新版普通' }).click()
  await expect.poll(() => backend.lastCall('set_shop')?.args[0]).toBe('normal-new')
  await expect(page.locator('.n-radio-button--checked').filter({ hasText: '新版普通' })).toBeVisible()

  await page.locator('.n-radio-button').filter({ hasText: '水滴' }).click()
  await expect.poll(() => backend.lastCall('set_color')?.args[0]).toBe(1)
  await expect(page.locator('.n-radio-button--checked').filter({ hasText: '水滴' })).toBeVisible()
})

test('效果搜索、收藏、添加、替换和删除均符合 UI 契约', async ({ page }) => {
  const backend = await openApp(page)
  await page.getByRole('button', { name: '添加效果', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expectCompactModal(dialog, 590)
  await dialog.getByRole('textbox').fill('生命')
  await expect(dialog.locator('.picker-item')).toHaveCount(1)
  const lifeOption = dialog.locator('.picker-item').filter({ hasText: '生命值提升' })
  await lifeOption.locator('.favorite-button').click()
  await expect.poll(() => backend.lastCall('toggle_favorite')?.args).toEqual([102])
  await expect(dialog.getByRole('heading', { name: '收藏', exact: true })).toBeVisible()
  await lifeOption.click()
  await expect.poll(() => backend.lastCall('add_effect')?.args).toEqual([102])
  await expect(page.locator('.effect-main').filter({ hasText: '生命值提升' })).toBeVisible()
  await expect(page.locator('.match-item')).toHaveCount(2)

  await page.locator('.effect-main').click()
  await dialog.getByRole('textbox').fill('攻击')
  await dialog.locator('.picker-item').filter({ hasText: '攻击力提升' }).click()
  await expect.poll(() => backend.lastCall('remove_effect')?.args).toEqual([0])
  await expect.poll(() => backend.lastCall('add_effect')?.args).toEqual([101])
  await expect(page.locator('.effect-main').filter({ hasText: '攻击力提升' })).toBeVisible()

  await page.locator('.remove-effect').click()
  await expect.poll(() => backend.callsFor('remove_effect').length).toBe(2)
  await expect(page.getByText('尚未选择效果')).toBeVisible()
})

test('效果很多时选择弹窗在卡片内部滚动且不溢出', async ({ page }) => {
  await openApp(page, { effectCount: 120 })
  await page.getByRole('button', { name: '添加效果', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expectCompactModal(dialog, 590)
  const metrics = await dialog.evaluate(card => {
    const content = card.querySelector(':scope > .n-card-content') as HTMLElement
    const scroll = card.querySelector('.picker-scroll') as HTMLElement
    const container = scroll.querySelector(':scope > .n-scrollbar-container') as HTMLElement
    return {
      contentClientHeight: content.clientHeight,
      contentScrollHeight: content.scrollHeight,
      scrollHeight: scroll.getBoundingClientRect().height,
      containerClientHeight: container.clientHeight,
      containerScrollHeight: container.scrollHeight,
    }
  })
  expect(metrics.contentScrollHeight).toBeLessThanOrEqual(metrics.contentClientHeight + 1)
  expect(metrics.scrollHeight).toBeLessThanOrEqual(406)
  expect(metrics.containerScrollHeight).toBeGreaterThan(metrics.containerClientHeight)
  await expect(dialog.locator('.picker-item').first()).toBeVisible()
})

test('深夜诅咒、重复诅咒限制、冲突提示和就绪状态正确', async ({ page }) => {
  const backend = await openApp(page)
  await page.locator('.n-radio-button').filter({ hasText: '旧版深夜' }).click()
  await addEffect(page, '强效魔力提升')
  await expect(page.getByRole('button', { name: '选择诅咒', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: '应用', exact: true })).toBeDisabled()

  await page.getByRole('button', { name: '选择诅咒', exact: true }).click()
  await page.locator('.picker-item').filter({ hasText: '受到伤害增加' }).click()
  await expect.poll(() => backend.lastCall('set_curse')?.args).toEqual([0, 301])
  await expect(page.getByRole('button', { name: '应用', exact: true })).toBeEnabled()

  await addEffect(page, '强效体力提升')
  await page.getByRole('button', { name: '选择诅咒', exact: true }).click()
  const usedCurse = page.locator('.picker-item').filter({ hasText: '受到伤害增加' })
  await expect(usedCurse).toBeDisabled()
  await expect(usedCurse.getByText('已使用')).toBeVisible()
  await page.locator('.picker-item').filter({ hasText: '精力恢复降低' }).click()
  await expect.poll(() => backend.lastCall('set_curse')?.args).toEqual([1, 302])

  await page.getByRole('button', { name: '添加效果', exact: true }).click()
  const conflict = page.locator('.picker-item').filter({ hasText: '弱效魔力提升' })
  await expect(conflict).toBeDisabled()
  await expect(conflict.getByText('冲突')).toBeVisible()
  await page.keyboard.press('Escape')
  await expectNoOuterScroll(page)
})

test('随机按钮更新状态并显示返回结果', async ({ page }) => {
  const backend = await openApp(page)
  await page.getByRole('button', { name: '随机', exact: true }).click()
  await expect.poll(() => backend.callsFor('roll').length).toBe(1)
  await expect(page.locator('.effect-main').filter({ hasText: '攻击力提升' })).toBeVisible()
  await expect(page.locator('.n-radio-button--checked').filter({ hasText: '水滴' })).toBeVisible()
  await expect(page.getByText('抽到了 测试遗物 9001')).toBeVisible()
})

test('应用预览、确认应用和成功返回展示正确', async ({ page }) => {
  const backend = await openApp(page)
  await addEffect(page, '攻击力提升')
  await page.locator('.match-item').first().click()
  await expect.poll(() => backend.lastCall('set_relic')?.args).toEqual([9001])
  await page.getByRole('button', { name: '应用', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expectCompactModal(dialog, 520)
  await expect(dialog.getByText('ItemTable 路径')).toBeVisible()
  await expect(dialog.getByText('表 100 → itemId=9001')).toBeVisible()
  await dialog.getByRole('button', { name: '确认应用' }).click()
  await expect.poll(() => backend.callsFor('apply').length).toBe(1)
  await expect(dialog.getByText('已应用 — 测试遗物 9001')).toBeVisible()
  await dialog.getByRole('button', { name: '关闭', exact: true }).click()
  await expect(dialog).toBeHidden()
})

test('应用失败返回会显示错误而不是假成功', async ({ page }) => {
  const backend = await openApp(page, { failApply: true })
  await addEffect(page, '攻击力提升')
  await page.getByRole('button', { name: '应用', exact: true }).click()
  await page.getByRole('button', { name: '确认应用' }).click()
  await expect.poll(() => backend.callsFor('apply').length).toBe(1)
  await expect(page.getByRole('dialog').getByText('模拟应用失败')).toBeVisible()
})

test('保存当前配置发出 add_to_box(null) 并刷新数量和列表', async ({ page }) => {
  const backend = await openApp(page)
  await addEffect(page, '攻击力提升')
  await page.getByRole('button', { name: '加入遗物盒', exact: true }).click()
  await expect.poll(() => backend.lastCall('add_to_box')?.args).toEqual([null])
  await expect.poll(() => backend.callsFor('get_box').length).toBeGreaterThan(1)
  await expect(page.getByText('已加入遗物盒')).toBeVisible()
  await expect(page.locator('.nav-count')).toHaveText('1')
  await expectNoOuterScroll(page)
})
