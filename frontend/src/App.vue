<script setup lang="ts">
import { computed } from 'vue'
import { darkTheme, NConfigProvider, NDialogProvider, NMessageProvider, zhCN, dateZhCN } from 'naive-ui'
import type { GlobalThemeOverrides } from 'naive-ui'
import { useSettingsStore } from '@/stores/settings'
import AppShell from '@/components/layout/AppShell.vue'

const settings = useSettingsStore()
const theme = computed(() => settings.theme === 'dark' ? darkTheme : null)
const themeOverrides = computed<GlobalThemeOverrides>(() => {
  const dark = settings.theme === 'dark'
  const colors = dark
    ? { bg: '#111318', card: '#191c23', text: '#e5e1d9', muted: '#969189', border: '#2b2f39' }
    : { bg: '#f3f3f5', card: '#fcfcfd', text: '#28272c', muted: '#706e76', border: '#dcdce0' }
  return {
    common: {
      primaryColor: dark ? '#c9aa63' : '#87661f',
      primaryColorHover: dark ? '#dbc17f' : '#a17e32',
      primaryColorPressed: dark ? '#aa8d4d' : '#6d5017',
      primaryColorSuppl: dark ? '#c9aa63' : '#87661f',
      successColor: dark ? '#65c486' : '#388a48',
      errorColor: dark ? '#dc6958' : '#c74f43',
      warningColor: dark ? '#d6a15d' : '#a87030',
      infoColor: dark ? '#76a5dc' : '#3870a8',
      bodyColor: colors.bg,
      cardColor: colors.card,
      modalColor: colors.card,
      popoverColor: colors.card,
      textColorBase: colors.text,
      textColor1: colors.text,
      textColor2: colors.text,
      textColor3: colors.muted,
      borderColor: colors.border,
      borderRadius: '8px',
      fontFamily: 'Inter, "Segoe UI", "Microsoft YaHei", system-ui, sans-serif',
    },
    Card: { color: colors.card, borderColor: colors.border, textColor: colors.text },
    Dialog: { color: colors.card, textColor: colors.text, titleTextColor: colors.text },
  }
})
</script>

<template>
  <n-config-provider :theme="theme" :theme-overrides="themeOverrides" :locale="zhCN" :date-locale="dateZhCN" class="app-provider">
    <n-message-provider placement="bottom" :max="3">
      <n-dialog-provider>
        <AppShell />
      </n-dialog-provider>
    </n-message-provider>
  </n-config-provider>
</template>

<style scoped>
.app-provider { display: block; height: 100%; }
</style>
