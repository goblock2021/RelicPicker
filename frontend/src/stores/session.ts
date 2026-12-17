import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { api } from '@/api'
import type { AppState, AvailableEffect, BoxItem, CurseEffect } from '@/api/types'
import { SHOPS } from '@/constants'

function emptyState(): AppState {
  return {
    shop: 'normal-old', color: 0, selected_relic_id: null, effects: [], favorites: [],
    matches: [], box_count: 0, box_error: '', status: 'incomplete',
    status_message: '添加至少 1 个效果以开始', connected: false,
    loaded_relics: 0, loaded_effects: 0, loaded_curses: 0,
  }
}

export const useSessionStore = defineStore('session', () => {
  const state = ref<AppState>(emptyState())
  const connecting = ref(false)
  const busy = ref(false)
  const connectionError = ref('')
  const needsSmithboxDownload = ref(false)
  const availableEffects = ref<AvailableEffect[]>([])
  const availableCurses = ref<CurseEffect[]>([])
  const effectsLoadedFor = ref('')
  const cursesLoaded = ref(false)

  const connected = computed(() => state.value.connected)
  const ready = computed(() => connected.value && state.value.status === 'ready')
  const isDeep = computed(() => state.value.shop.startsWith('deep-'))

  function applyState(next: AppState): void {
    state.value = { ...next }
    for (const effect of availableEffects.value) {
      effect.is_fav = next.favorites.includes(effect.id)
    }
  }

  async function refresh(): Promise<void> {
    applyState(await api.getState())
  }

  async function reconnect(): Promise<boolean> {
    if (connecting.value) return false
    connecting.value = true
    connectionError.value = ''
    needsSmithboxDownload.value = false
    try {
      const result = await api.reconnect()
      if (!result.success) throw new Error(result.message)
      if (!result.relics && !result.effects && !result.curses) {
        throw new Error('未加载到任何数据。请先在 Smithbox 中创建项目并启用 Param Editor。')
      }
      await refresh()
      effectsLoadedFor.value = ''
      cursesLoaded.value = false
      return true
    } catch (error) {
      const raw = error instanceof Error ? error.message : String(error)
      state.value.connected = false
      if (/UNIMPLEMENTED/i.test(raw)) {
        connectionError.value = 'Smithbox 版本太旧，请下载 2.2.4 或更新版本。'
        needsSmithboxDownload.value = true
      } else if (raw.includes('无法连接到 Smithbox')) {
        connectionError.value = '无法连接到 Smithbox，请确认 Smithbox 已启动并加载了项目。'
        needsSmithboxDownload.value = true
      } else {
        connectionError.value = raw
      }
      return false
    } finally {
      connecting.value = false
    }
  }

  async function mutate(operation: () => Promise<AppState>): Promise<AppState> {
    busy.value = true
    try {
      const next = await operation()
      // roll/add_to_box may return only { success: false, message } on failure.
      // Never replace the complete session snapshot with that partial result.
      if (Array.isArray(next.effects)) applyState(next)
      return next
    } finally {
      busy.value = false
    }
  }

  async function setShop(shop: string): Promise<void> {
    await mutate(() => api.setShop(shop))
    effectsLoadedFor.value = ''
  }

  async function setColor(color: number): Promise<void> {
    await mutate(() => api.setColor(color))
  }

  async function selectRelic(id: number): Promise<void> {
    await mutate(() => api.setRelic(id))
  }

  async function addEffect(id: number, replaceIndex: number | null = null): Promise<void> {
    if (replaceIndex !== null) await mutate(() => api.removeEffect(replaceIndex))
    await mutate(() => api.addEffect(id))
  }

  async function removeEffect(index: number): Promise<void> {
    await mutate(() => api.removeEffect(index))
  }

  async function setCurse(index: number, id: number): Promise<void> {
    await mutate(() => api.setCurse(index, id))
  }

  async function toggleFavorite(id: number): Promise<void> {
    await mutate(() => api.toggleFavorite(id))
  }

  async function loadEffects(force = false): Promise<void> {
    if (!force && effectsLoadedFor.value === state.value.shop) return
    availableEffects.value = await api.getAvailableEffects()
    effectsLoadedFor.value = state.value.shop
  }

  async function loadCurses(force = false): Promise<void> {
    if (!force && cursesLoaded.value) return
    availableCurses.value = await api.getAvailableCurses()
    cursesLoaded.value = true
  }

  async function roll(): Promise<AppState> {
    const result = await mutate(() => api.roll())
    if (result.success === false) throw new Error(result.message || '抽取失败')
    return result
  }

  async function addCurrentToBox(folderIndex: number | null = null): Promise<string> {
    const result = await mutate(() => api.addToBox(folderIndex))
    if (result.success === false) throw new Error(result.message || '加入遗物盒失败')
    return result.message || '已加入遗物盒'
  }

  async function loadBoxItem(item: BoxItem): Promise<void> {
    busy.value = true
    try {
      if (SHOPS.some(shop => shop.key === item.shop)) applyState(await api.setShop(item.shop))
      for (let index = state.value.effects.length - 1; index >= 0; index -= 1) {
        applyState(await api.removeEffect(index))
      }
      for (const effect of item.effects) {
        applyState(await api.addEffect(effect.eff_id))
        if (effect.curse_id) {
          applyState(await api.setCurse(state.value.effects.length - 1, effect.curse_id))
        }
      }
      if (item.color !== undefined && item.color >= 0) applyState(await api.setColor(item.color))
      if (item.relic_id) applyState(await api.setRelic(item.relic_id))
      effectsLoadedFor.value = ''
    } finally {
      busy.value = false
    }
  }

  return {
    state, connecting, busy, connectionError, needsSmithboxDownload,
    availableEffects, availableCurses, connected, ready, isDeep,
    applyState, refresh, reconnect, setShop, setColor, selectRelic,
    addEffect, removeEffect, setCurse, toggleFavorite, loadEffects, loadCurses,
    roll, addCurrentToBox, loadBoxItem,
  }
})
