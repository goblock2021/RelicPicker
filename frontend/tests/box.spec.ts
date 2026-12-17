import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { MockBackend } from './mockBackend'
import { expectCompactModal } from './modalAssertions'

async function openBox(page: Page, itemIds: number[] = []): Promise<MockBackend> {
  const backend = new MockBackend()
  for (const id of itemIds) backend.seedItem(id, 9000 + id)
  await backend.install(page)
  await page.goto('/')
  await expect(page.getByText('Smithbox 已连接')).toBeVisible()
  await page.locator('[data-tour="box-nav"]').click()
  await expect(page.getByRole('heading', { name: /遗物盒/ })).toBeVisible()
  return backend
}

test('遗物盒条目的来源标签显示在遗物名称左侧', async ({ page }) => {
  await openBox(page, [101])
  const row = page.locator('.box-item-row').first()
  const tag = await row.locator('.relic-heading .n-tag').first().boundingBox()
  const name = await row.locator('.relic-name').boundingBox()
  expect(tag).not.toBeNull()
  expect(name).not.toBeNull()
  expect(tag!.x + tag!.width).toBeLessThanOrEqual(name!.x)
})

test('文件夹创建、重命名和删除发出正确请求', async ({ page }) => {
  const backend = await openBox(page)
  await page.getByRole('button', { name: '新建文件夹' }).click()
  await expectCompactModal(page.locator('.folder-modal'), 420)
  await page.getByRole('textbox', { name: '文件夹名称' }).fill('测试分组')
  await page.getByRole('button', { name: '确定', exact: true }).click()
  await expect.poll(() => backend.lastCall('create_folder')?.args).toEqual(['测试分组'])
  await expect(page.locator('.folder-header').filter({ hasText: '测试分组' })).toBeVisible()

  await page.locator('.folder-actions .n-button').nth(0).click()
  await page.getByRole('textbox', { name: '文件夹名称' }).fill(' renamed ')
  await page.getByRole('button', { name: '确定', exact: true }).click()
  await expect.poll(() => backend.lastCall('rename_folder')?.args).toEqual([0, 'renamed'])
  await expect(page.locator('.folder-header').filter({ hasText: 'renamed' })).toBeVisible()

  await page.locator('.folder-actions .n-button').nth(3).click()
  await page.getByRole('button', { name: '删除', exact: true }).click()
  await expect.poll(() => backend.lastCall('delete_folder')?.args).toEqual([0])
  await expect(page.locator('.folder-header').filter({ hasText: 'renamed' })).toHaveCount(0)
})

test('拖入文件夹和移出文件夹会同步后端并刷新列表', async ({ page }) => {
  const backend = new MockBackend()
  const item = backend.seedItem(101)
  backend.folders.push({ name: '目标分组', item_ids: [], added_at: '2026/12/14' })
  await backend.install(page)
  await page.goto('/')
  await page.locator('[data-tour="box-nav"]').click()
  const source = page.locator(`.box-item-row[data-id="${item.id}"]`)
  const target = page.locator('.folder-items').first()
  await source.dragTo(target)
  await expect.poll(() => backend.lastCall('move_to_folder')?.args).toEqual([item.id, 0])
  await expect(page.locator('.folder-header').filter({ hasText: '目标分组' }).getByText('1')).toBeVisible()

  await source.hover()
  await source.getByRole('button', { name: '移出文件夹' }).click()
  await expect.poll(() => backend.lastCall('remove_from_folder')?.args).toEqual([item.id])
  await expect(page.locator(`.unorganized-section .box-item-row[data-id="${item.id}"]`)).toBeVisible()
})

test('搜索、单选、全选和批量删除正确处理选中项', async ({ page }) => {
  const backend = await openBox(page, [101, 102])
  await page.getByRole('textbox', { name: '搜索遗物、效果或 ID' }).fill('生命值')
  await expect(page.locator('.box-item-row')).toHaveCount(1)
  await expect(page.locator('.box-item-row').filter({ hasText: '生命值提升' })).toBeVisible()
  await page.getByRole('textbox', { name: '搜索遗物、效果或 ID' }).clear()
  await page.locator('.box-item-row[data-id="1"]').click()
  await expect(page.locator('.box-item-row[data-id="1"]')).toHaveClass(/selected/)
  await page.keyboard.press('Control+a')
  await expect(page.getByText('已选择 2 项')).toBeVisible()
  await page.getByRole('button', { name: '删除选中' }).click()
  await page.getByRole('button', { name: '删除', exact: true }).click()
  await expect.poll(() => backend.callsFor('remove_from_box').map(call => call.args[0])).toEqual([1, 2])
  await expect(page.getByText('已删除 2 个')).toBeVisible()
  await expect(page.getByText('遗物盒是空的，先在配置页添加一个遗物吧')).toBeVisible()
})

test('单个删除按钮只删除对应遗物', async ({ page }) => {
  const backend = await openBox(page, [101, 102])
  const row = page.locator('.box-item-row[data-id="2"]')
  await row.hover()
  await row.getByRole('button', { name: '删除遗物' }).click()
  await page.getByRole('button', { name: '删除', exact: true }).click()
  await expect.poll(() => backend.lastCall('remove_from_box')?.args).toEqual([2])
  await expect(page.locator('.box-item-row[data-id="1"]')).toBeVisible()
  await expect(row).toHaveCount(0)
})

test('双击加载按顺序恢复商店、效果、诅咒、颜色和遗物', async ({ page }) => {
  const backend = new MockBackend()
  const item = backend.seedItem(201)
  item.effects[0].curse_id = 301
  item.curse_names = ['受到伤害增加']
  await backend.install(page)
  await page.goto('/')
  await page.locator('[data-tour="box-nav"]').click()
  await page.locator(`.box-item-row[data-id="${item.id}"]`).dblclick()
  await expect(page.getByRole('heading', { name: '遗物配置', exact: true })).toBeVisible()
  await expect.poll(() => backend.lastCall('set_shop')?.args).toEqual(['normal-old'])
  await expect.poll(() => backend.lastCall('add_effect')?.args).toEqual([201])
  await expect.poll(() => backend.lastCall('set_curse')?.args).toEqual([0, 301])
  await expect.poll(() => backend.lastCall('set_color')?.args).toEqual([0])
  await expect.poll(() => backend.lastCall('set_relic')?.args).toEqual([item.relic_id])
  await expect(page.getByText('已加载配置')).toBeVisible()
  await expect(page.locator('.effect-main').filter({ hasText: '强效魔力提升' })).toBeVisible()
})

test('文件和剪贴板导入发送原始文本并展示新条目', async ({ page }) => {
  const backend = await openBox(page)
  await page.getByRole('button', { name: '导入', exact: true }).click()
  await expectCompactModal(page.locator('.import-modal'), 460)
  await page.getByText('打开文件', { exact: true }).click()
  await expect.poll(() => backend.callsFor('open_box_file').length).toBe(1)
  await expect.poll(() => backend.lastCall('import_box')?.args).toEqual(['9001:101', null])
  await expect(page.locator('.box-item-row').filter({ hasText: '攻击力提升' })).toBeVisible()

  await page.getByRole('button', { name: '导入', exact: true }).click()
  await page.getByText('从剪贴板读取', { exact: true }).click()
  await expect.poll(() => backend.callsFor('read_clipboard').length).toBe(1)
  await expect.poll(() => backend.lastCall('import_box')?.args).toEqual(['9002:102', null])
  await expect(page.locator('.box-item-row').filter({ hasText: '生命值提升' })).toBeVisible()
})

test('选中导出、复制和保存使用同一份返回文本', async ({ page }) => {
  const backend = await openBox(page, [101, 102])
  await page.locator('.box-item-row[data-id="1"]').click()
  await page.getByRole('button', { name: '导出', exact: true }).click()
  await expect.poll(() => backend.lastCall('export_box')?.args).toEqual([[1]])
  const dialog = page.getByRole('dialog')
  await expectCompactModal(dialog, 620)
  const textarea = dialog.getByRole('textbox')
  await expect(textarea).toHaveValue('# RelicBox\n9101:101')
  await dialog.getByRole('button', { name: '复制', exact: true }).click()
  await expect.poll(() => page.evaluate(() => (window as any).__copiedText.text)).toBe('# RelicBox\n9101:101')
  await dialog.getByRole('button', { name: '保存到文件' }).click()
  await expect.poll(() => backend.lastCall('save_box_to_file')?.args).toEqual(['# RelicBox\n9101:101'])
  await expect(dialog).toBeHidden()
})

test('完整批量应用逐项请求并显示最终汇总', async ({ page }) => {
  const backend = await openBox(page, [101, 102])
  await page.keyboard.press('Control+a')
  await page.getByRole('button', { name: '批量应用', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expectCompactModal(dialog, 540)
  await expect.poll(() => backend.lastCall('batch_apply')?.args).toEqual([[1]])
  await expect(dialog.getByText('已应用：测试遗物 1')).toBeVisible()
  await dialog.getByRole('button', { name: '去游戏购买 → 下一个' }).click()
  await expect.poll(() => backend.lastCall('batch_apply')?.args).toEqual([[2]])
  await expect(dialog.getByText('已应用：测试遗物 2')).toBeVisible()
  await dialog.getByRole('button', { name: '查看结果' }).click()
  await expect(dialog.getByText('完成：2 / 2 个应用成功')).toBeVisible()
  await dialog.getByRole('button', { name: '完成', exact: true }).click()
  await expect(dialog).toBeHidden()
})
