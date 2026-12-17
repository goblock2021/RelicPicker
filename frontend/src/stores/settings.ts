import { computed, ref } from 'vue'
import { darkTheme } from 'naive-ui'
import { defineStore } from 'pinia'
import { api } from '@/api'
import type { AppSettings, ThemeName, UpdateInfo } from '@/api/types'

export const useSettingsStore = defineStore('settings', () => {
  const theme = ref<ThemeName>('dark')
  const onboarded = ref(true)
  const githubTokenConfigured = ref(false)
  const initialized = ref(false)
  const update = ref<UpdateInfo>({ has_update: false })
  const updateDismissed = ref(false)
  const naiveTheme = computed(() => theme.value === 'dark' ? darkTheme : null)

  function applyTheme(): void {
    document.documentElement.dataset.theme = theme.value
    document.documentElement.style.colorScheme = theme.value
  }

  async function init(): Promise<void> {
    if (initialized.value) return
    initialized.value = true
    try {
      const settings: AppSettings = await api.getSettings()
      theme.value = settings.theme === 'light' ? 'light' : 'dark'
      onboarded.value = Boolean(settings.onboarded)
      githubTokenConfigured.value = Boolean(settings.github_token_configured)
      applyTheme()
    } catch {
      applyTheme()
    }
  }

  async function toggleTheme(): Promise<void> {
    theme.value = theme.value === 'dark' ? 'light' : 'dark'
    applyTheme()
    await api.saveSettings({ theme: theme.value })
  }

  async function markOnboarded(): Promise<void> {
    onboarded.value = true
    await api.saveSettings({ onboarded: true })
  }

  async function checkUpdate(): Promise<void> {
    try {
      update.value = await api.checkUpdate()
    } catch {
      update.value = { has_update: false }
    }
  }

  return {
    theme, onboarded, githubTokenConfigured, update, updateDismissed, naiveTheme,
    init, toggleTheme, markOnboarded, checkUpdate,
  }
})
