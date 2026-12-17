import { ref } from 'vue'
import { defineStore } from 'pinia'
import { api } from '@/api'
import type { AuthFlow, WorkshopResult, WorkshopSubmission } from '@/api/types'
import { useSettingsStore } from './settings'
import { useSessionStore } from './session'
import { useBoxStore } from './box'

export type ShareSource =
  | { type: 'current' }
  | { type: 'item'; id: number }
  | { type: 'folder'; index: number }

export const useWorkshopStore = defineStore('workshop', () => {
  const submissions = ref<WorkshopSubmission[]>([])
  const loading = ref(false)
  const loaded = ref(false)
  const error = ref('')
  const username = ref('')
  const versionMessage = ref('')
  const authFlow = ref<AuthFlow | null>(null)
  const authPending = ref(false)
  const authComplete = ref(false)
  const authError = ref('')
  let authTimer: ReturnType<typeof setTimeout> | null = null
  let authGeneration = 0

  async function validateToken(): Promise<void> {
    const settings = useSettingsStore()
    if (!settings.githubTokenConfigured) {
      username.value = ''
      return
    }
    try {
      const result = await api.workshopValidateToken()
      username.value = result.valid ? result.username || '' : ''
    } catch {
      username.value = ''
    }
  }

  async function load(force = false): Promise<void> {
    if (loading.value) return
    loading.value = true
    error.value = ''
    void validateToken()
    try {
      const result = force ? await api.workshopRefresh() : await api.workshopList()
      if (result.error) {
        error.value = result.error
        submissions.value = []
      } else {
        submissions.value = result.submissions || []
        loaded.value = true
      }
      versionMessage.value = result.version_ok === false
        ? `当前 RelicPicker 版本 (${result.app_version || '?'}) 过旧，创意工坊需要 v${result.min_app_version || '?'} 或更高版本。`
        : ''
    } catch (caught) {
      error.value = caught instanceof Error ? caught.message : String(caught)
    } finally {
      loading.value = false
    }
  }

  async function share(source: ShareSource, title: string, description: string): Promise<WorkshopResult> {
    let result: WorkshopResult
    if (source.type === 'current') result = await api.workshopShare(title, description)
    else if (source.type === 'item') result = await api.workshopShare(title, description, [source.id])
    else result = await api.workshopShareFolder(source.index, title, description)
    if (!result.success) throw new Error(result.error || '分享失败')
    setTimeout(() => void load(true), 3000)
    return result
  }

  async function deleteSubmission(id: string): Promise<WorkshopResult> {
    const result = await api.workshopDelete(id)
    if (!result.success) throw new Error(result.error || '删除失败')
    setTimeout(() => void load(true), 3000)
    return result
  }

  async function importToBox(submission: WorkshopSubmission): Promise<number> {
    if (!submission.relics?.length) throw new Error('该配置没有可导入的遗物')
    const session = useSessionStore()
    const box = useBoxStore()
    for (const relic of submission.relics) {
      const effectIds = (relic.effects || []).map(effect => String(effect.eff_id)).join(',')
      const curseIds = (relic.effects || []).filter(effect => effect.curse_id).map(effect => String(effect.curse_id)).join(',')
      let line = `${relic.relic_id || 0}:${effectIds}`
      if (curseIds) line += `:${curseIds}`
      session.applyState(await api.importBox(line))
    }
    await box.refresh()
    return submission.relics.length
  }

  async function startAuth(): Promise<void> {
    cancelAuth()
    authPending.value = true
    authError.value = ''
    authComplete.value = false
    try {
      const flow = await api.workshopStartAuth()
      if (!flow.success) throw new Error(flow.error || '无法启动授权')
      authFlow.value = flow
      void api.openUrl(flow.verification_uri).catch(() => undefined)
      const generation = authGeneration
      authTimer = setTimeout(() => void pollAuth(generation), 0)
    } catch (caught) {
      authPending.value = false
      authError.value = caught instanceof Error ? caught.message : String(caught)
    }
  }

  async function pollAuth(generation: number): Promise<void> {
    if (generation !== authGeneration || !authFlow.value) return
    try {
      const result = await api.workshopPollAuth(authFlow.value.device_code)
      if (generation !== authGeneration) return
      if (result.complete) {
        authPending.value = false
        authComplete.value = true
        username.value = result.username || ''
        const settings = useSettingsStore()
        settings.githubTokenConfigured = true
        return
      }
      if (result.error) throw new Error(result.error)
      authTimer = setTimeout(
        () => void pollAuth(generation),
        (authFlow.value?.interval || 5) * 1000,
      )
    } catch (caught) {
      if (generation !== authGeneration) return
      authPending.value = false
      authError.value = caught instanceof Error ? caught.message : String(caught)
    }
  }

  async function logout(): Promise<void> {
    const result = await api.saveSettings({ github_token: '' })
    if (result.ok === false) throw new Error(result.error || '登出失败')
    cancelAuth()
    useSettingsStore().githubTokenConfigured = false
    username.value = ''
  }

  function cancelAuth(): void {
    authGeneration += 1
    if (authTimer) clearTimeout(authTimer)
    authTimer = null
    authPending.value = false
    authFlow.value = null
    authComplete.value = false
    authError.value = ''
  }

  return {
    submissions, loading, loaded, error, username, versionMessage,
    authFlow, authPending, authComplete, authError,
    load, validateToken, share, deleteSubmission, importToBox, startAuth, logout, cancelAuth,
  }
})
