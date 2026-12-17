import { expect } from '@playwright/test'
import type { Page } from '@playwright/test'

export interface BackendCall { method: string; args: unknown[] }
export interface MockOptions { connected?: boolean; update?: boolean; failApply?: boolean; effectCount?: number }

const effectCatalog = [
  { id: 101, name: '攻击力提升', compat_id: 'attack', variant: 'normal', pool_id: 1, dlc_only: false },
  { id: 102, name: '生命值提升', compat_id: 'hp', variant: 'normal', pool_id: 1, dlc_only: false },
  { id: 201, name: '强效魔力提升', compat_id: 'magic', variant: 'cursed-strong', pool_id: 2, dlc_only: true },
  { id: 202, name: '弱效魔力提升', compat_id: 'magic', variant: 'cursed-weak', pool_id: 2, dlc_only: false },
  { id: 203, name: '强效体力提升', compat_id: 'stamina', variant: 'cursed-strong', pool_id: 2, dlc_only: false },
]
const curseCatalog = [
  { id: 301, name: '受到伤害增加', compat_id: 'curse-a' },
  { id: 302, name: '精力恢复降低', compat_id: 'curse-b' },
]
const clone = <T>(value: T): T => structuredClone(value)

export class MockBackend {
  readonly calls: BackendCall[] = []
  readonly state: Record<string, any>
  readonly settings: Record<string, any> = { theme: 'dark', onboarded: true, github_token_configured: false }
  readonly boxItems: Array<Record<string, any>> = []
  readonly folders: Array<Record<string, any>> = []
  readonly submissions: Array<Record<string, any>>
  copiedText = ''
  private nextId = 1
  private authPolls = 0

  constructor(private readonly options: MockOptions = {}) {
    this.state = {
      shop: 'normal-old', color: 0, selected_relic_id: null, effects: [], favorites: [], matches: [],
      box_count: 0, box_error: '', status: 'incomplete', status_message: '添加至少 1 个效果以开始',
      connected: options.connected !== false, loaded_relics: 12, loaded_effects: 5, loaded_curses: 2,
    }
    this.submissions = [{
      id: 'sub-1', title: '<社区测试配置>', description: '验证文本转义与导入', author: 'tester',
      created_at: '2026-12-14', relic_count: 1,
      relics: [{ effects: [{ eff_id: 102, curse_id: null }], shop: 'normal-old', color: 1, relic_id: 9002, effect_names: ['生命值提升'], curse_names: [], relic_name: '工坊测试遗物' }],
    }]
  }

  seedItem(effId = 101, relicId = 9001): Record<string, any> {
    const effect = effectCatalog.find(item => item.id === effId) || effectCatalog[0]
    const item = {
      id: this.nextId++, effects: [{ eff_id: effect.id, curse_id: null }], shop: 'normal-old', color: 0,
      added_at: '2026/12/14', relic_id: relicId, relic_name: `测试遗物 ${relicId}`,
      effect_names: [effect.name], curse_names: [], relic_shop: true, is_illegal: false,
    }
    this.boxItems.push(item)
    this.state.box_count = this.boxItems.length
    return item
  }

  callsFor(method: string): BackendCall[] {
    return this.calls.filter(call => call.method === method)
  }

  lastCall(method: string): BackendCall | undefined {
    return this.callsFor(method).at(-1)
  }

  async install(page: Page): Promise<void> {
    await page.addInitScript(() => {
      const copied = { text: '' }
      Object.defineProperty(window, '__copiedText', { value: copied, writable: false })
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: async (text: string) => { copied.text = text }, readText: async () => copied.text },
      })
    })
    await page.route('**/api/call', async route => {
      const request = route.request().postDataJSON() as BackendCall
      this.calls.push(request)
      try {
        const data = await this.handle(request.method, ...request.args)
        await route.fulfill({ json: { ok: true, data } })
      } catch (error) {
        await route.fulfill({ json: { ok: false, error: String(error) } })
      }
    })
  }

  private snapshot(): Record<string, any> {
    const hasMissingCurse = this.state.effects.some((effect: any) => effect.variant === 'cursed-strong' && !effect.curse_id)
    this.state.status = !this.state.effects.length ? 'incomplete' : hasMissingCurse ? 'error' : 'ready'
    this.state.status_message = !this.state.effects.length ? '添加至少 1 个效果以开始' : hasMissingCurse ? '请选择诅咒' : '就绪'
    this.state.box_count = this.boxItems.length
    return clone(this.state)
  }

  private syncMatches(): void {
    const count = this.state.effects.length
    const curseCount = this.state.effects.filter((effect: any) => effect.variant === 'cursed-strong').length
    this.state.matches = count ? [9001, 9002].map(id => ({
      relic_id: id, relic_name: `测试遗物 ${id}`, color: this.state.color,
      pool_count: count, curse_count: curseCount, is_complete: true,
    })) : []
  }

  private boxSnapshot(): Record<string, any> {
    return {
      items: clone(this.boxItems.map(item => {
        const folderIndex = this.folders.findIndex(folder => folder.item_ids.includes(item.id))
        return { ...item, folder_idx: folderIndex >= 0 ? folderIndex : null }
      })),
      folders: clone(this.folders.map((folder, index) => ({ ...folder, _idx: index }))),
      count: this.boxItems.length,
      error: '',
    }
  }

  private addImportedLine(line: string): void {
    const [relicPart, effectPart, cursePart] = line.split(':')
    const effectIds = effectPart.split(',').filter(Boolean).map(Number)
    const curseIds = (cursePart || '').split(',').filter(Boolean).map(Number)
    const relicId = Number(relicPart || 0)
    const item = {
      id: this.nextId++, effects: effectIds.map((id, index) => ({ eff_id: id, curse_id: curseIds[index] || null })),
      shop: 'normal-old', color: 0, added_at: '2026/12/14', relic_id: relicId,
      relic_name: `测试遗物 ${relicId}`, effect_names: effectIds.map(id => effectCatalog.find(effect => effect.id === id)?.name || `效果 ${id}`),
      curse_names: curseIds.map(id => curseCatalog.find(curse => curse.id === id)?.name || `诅咒 ${id}`),
      relic_shop: true, is_illegal: false,
    }
    this.boxItems.push(item)
  }

  private workshopResult(): Record<string, any> {
    if (!this.settings.github_token_configured) return { error: 'GitHub Token 未配置' }
    return { success: true, issue_url: 'https://example.test/issue/1' }
  }

  private async handle(method: string, ...args: any[]): Promise<any> {
    switch (method) {
      case 'get_settings': return clone(this.settings)
      case 'save_settings': {
        Object.assign(this.settings, args[0])
        if ('github_token' in args[0]) {
          this.settings.github_token_configured = Boolean(args[0].github_token)
          this.settings.github_token = ''
        }
        return { ok: true }
      }
      case 'check_update': return this.options.update ? { has_update: true, version: '9.9.9', url: 'https://example.test/update' } : { has_update: false }
      case 'open_url': return { ok: true }
      case 'reconnect':
        if (this.options.connected === false) return { success: false, message: '无法连接到 Smithbox' }
        this.state.connected = true
        return { success: true, message: '已连接模拟数据', relics: 12, effects: 5, curses: 2 }
      case 'get_state': return this.snapshot()
      case 'set_shop': this.state.shop = args[0]; this.state.selected_relic_id = null; return this.snapshot()
      case 'set_color': this.state.color = args[0]; this.state.selected_relic_id = null; this.syncMatches(); return this.snapshot()
      case 'set_relic': this.state.selected_relic_id = args[0]; return this.snapshot()
      case 'get_available_effects': {
        const effects = effectCatalog.map(effect => ({ ...effect, is_fav: this.state.favorites.includes(effect.id) }))
        const extra = Math.max(0, (this.options.effectCount || 0) - effects.length)
        for (let i = 0; i < extra; i += 1) {
          effects.push({
            id: 7000000 + i, name: `额外测试效果 ${i}`, compat_id: `extra-${i}`, variant: 'normal',
            pool_id: 1, dlc_only: false, is_fav: false,
          })
        }
        return clone(effects)
      }
      case 'get_available_curses': return clone(curseCatalog)
      case 'add_effect': {
        const effect = effectCatalog.find(item => item.id === args[0])
        if (!effect || this.state.effects.length >= 3) return this.snapshot()
        this.state.effects = this.state.effects.filter((item: any) => item.compat_id !== effect.compat_id)
        this.state.effects.push({
          eff_id: effect.id, name: effect.name, pool_id: effect.pool_id, compat_id: effect.compat_id,
          variant: effect.variant, dlc_only: effect.dlc_only, curse_id: null, curse_name: null,
          shop_valid: true, fav: this.state.favorites.includes(effect.id),
        })
        this.state.selected_relic_id = null
        this.syncMatches()
        return this.snapshot()
      }
      case 'remove_effect': this.state.effects.splice(args[0], 1); this.state.selected_relic_id = null; this.syncMatches(); return this.snapshot()
      case 'set_curse': {
        const effect = this.state.effects[args[0]]
        const curse = curseCatalog.find(item => item.id === args[1])
        effect.curse_id = curse.id
        effect.curse_name = curse.name
        return this.snapshot()
      }
      case 'toggle_favorite':
        this.state.favorites = this.state.favorites.includes(args[0])
          ? this.state.favorites.filter((id: number) => id !== args[0])
          : [...this.state.favorites, args[0]]
        this.state.effects.forEach((effect: any) => { if (effect.eff_id === args[0]) effect.fav = this.state.favorites.includes(args[0]) })
        return this.snapshot()
      case 'roll':
        this.state.color = 1
        this.state.effects = [{ eff_id: 101, name: '攻击力提升', pool_id: 1, compat_id: 'attack', variant: 'normal', dlc_only: false, curse_id: null, curse_name: null, shop_valid: true, fav: false }]
        this.state.selected_relic_id = 9001
        this.syncMatches()
        return this.snapshot()
      case 'preview':
        if (!this.state.effects.length) return { success: false, message: '没有可预览的遗物' }
        return {
          success: true, relic_id: 9001, relic_name: '测试遗物 9001', color: this.state.color,
          path_nodes: [{ table_id: 100, item_id: 9001 }],
          pool_mods: this.state.effects.map((effect: any, index: number) => ({ pool_id: index + 1, row_index: index, effect_name: effect.name, curse_name: effect.curse_name })),
        }
      case 'apply': return this.options.failApply ? { success: false, message: '模拟应用失败' } : { success: true, message: '已应用 — 测试遗物 9001' }
      case 'add_to_box': {
        const first = this.state.effects[0]
        if (!first) return { success: false, message: '没有可保存的效果' }
        const item = {
          id: this.nextId++, effects: clone(this.state.effects.map((effect: any) => ({ eff_id: effect.eff_id, curse_id: effect.curse_id }))),
          shop: this.state.shop, color: this.state.color, added_at: '2026/12/14', relic_id: 9001,
          relic_name: '测试遗物 9001', effect_names: this.state.effects.map((effect: any) => effect.name),
          curse_names: this.state.effects.filter((effect: any) => effect.curse_name).map((effect: any) => effect.curse_name),
          relic_shop: true, is_illegal: false,
        }
        this.boxItems.push(item)
        if (args[0] !== null && this.folders[args[0]]) this.folders[args[0]].item_ids.push(item.id)
        return { ...this.snapshot(), message: '已加入遗物盒' }
      }
      case 'get_box': return this.boxSnapshot()
      case 'remove_from_box': {
        const index = this.boxItems.findIndex(item => item.id === args[0])
        if (index >= 0) this.boxItems.splice(index, 1)
        this.folders.forEach(folder => { folder.item_ids = folder.item_ids.filter((id: number) => id !== args[0]) })
        return this.snapshot()
      }
      case 'create_folder': this.folders.push({ name: args[0], item_ids: [], added_at: '2026/12/14' }); return { success: true, message: '已创建' }
      case 'rename_folder': this.folders[args[0]].name = args[1]; return { success: true }
      case 'delete_folder': this.folders.splice(args[0], 1); return { success: true }
      case 'move_to_folder':
        this.folders.forEach(folder => { folder.item_ids = folder.item_ids.filter((id: number) => id !== args[0]) })
        this.folders[args[1]].item_ids.push(args[0])
        return { success: true }
      case 'remove_from_folder': this.folders.forEach(folder => { folder.item_ids = folder.item_ids.filter((id: number) => id !== args[0]) }); return { success: true }
      case 'export_box': {
        const ids = args[0] as number[] | null
        const items = ids?.length ? this.boxItems.filter(item => ids.includes(item.id)) : this.boxItems
        return { text: ['# RelicBox', ...items.map(item => `${item.relic_id}:${item.effects.map((effect: any) => effect.eff_id).join(',')}`)].join('\n') }
      }
      case 'import_box':
        String(args[0]).split(/\r?\n/).filter(line => line && !line.startsWith('#')).forEach(line => this.addImportedLine(line))
        return { ...this.snapshot(), message: '已导入 1 个' }
      case 'open_box_file': return { ok: true, text: '9001:101', filename: 'mock.txt' }
      case 'read_clipboard': return { ok: true, text: '9002:102' }
      case 'save_box_to_file': return { saved: true, message: '已保存到 mock.txt' }
      case 'batch_apply': return { results: (args[0] as number[]).map(id => ({ ok: true, name: `测试遗物 ${id}`, shop: '旧版普通', idx: String(id) })) }
      case 'workshop_list':
      case 'workshop_refresh': return { submissions: clone(this.submissions), version_ok: true }
      case 'workshop_validate_token': return this.settings.github_token_configured ? { valid: true, username: 'tester' } : { valid: false }
      case 'workshop_start_auth': return { success: true, device_code: 'device-1', user_code: 'ABCD-1234', verification_uri: 'https://example.test/device', interval: 0.5 }
      case 'workshop_poll_auth':
        this.authPolls += 1
        if (this.authPolls < 2) return { complete: false }
        this.settings.github_token_configured = true
        return { complete: true, username: 'tester' }
      case 'workshop_share':
      case 'workshop_share_folder':
      case 'workshop_delete': return this.workshopResult()
      default: throw new Error(`未模拟的方法: ${method}`)
    }
  }
}

export async function openApp(page: Page, options: MockOptions = {}): Promise<MockBackend> {
  const backend = new MockBackend(options)
  await backend.install(page)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: '遗物配置', exact: true })).toBeVisible()
  if (options.connected === false) await expect(page.getByText('无法使用 Smithbox 数据')).toBeVisible()
  else await expect(page.getByText('Smithbox 已连接')).toBeVisible()
  return backend
}
