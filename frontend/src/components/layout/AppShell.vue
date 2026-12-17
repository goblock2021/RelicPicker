<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  NAlert, NButton, NIcon, NScrollbar, NTooltip,
} from 'naive-ui'
import { CircleHelp, Globe2, Moon, Package, RefreshCw, SlidersHorizontal, Sun } from '@lucide/vue'
import { useSessionStore } from '@/stores/session'
import { useSettingsStore } from '@/stores/settings'
import { useBoxStore } from '@/stores/box'
import { api } from '@/api'
import { perform } from '@/composables/useFeedback'
import GlobalFeedback from '@/components/common/GlobalFeedback.vue'
import HelpModal from '@/components/help/HelpModal.vue'
import AppTour from '@/components/help/AppTour.vue'

const route = useRoute()
const router = useRouter()
const session = useSessionStore()
const settings = useSettingsStore()
const box = useBoxStore()
const helpOpen = ref(false)
const tour = ref<InstanceType<typeof AppTour> | null>(null)

const navigation = [
  { name: 'builder', label: '遗物配置', icon: SlidersHorizontal },
  { name: 'box', label: '遗物盒', icon: Package },
  { name: 'workshop', label: '创意工坊', icon: Globe2 },
]

async function bootstrap(): Promise<void> {
  await settings.init()
  const connected = await session.reconnect()
  void settings.checkUpdate()
  void box.refresh().catch(() => undefined)
  if (connected && !settings.onboarded) {
    setTimeout(() => tour.value?.start(), 600)
  }
}

async function reconnect(): Promise<void> {
  const connected = await perform(() => session.reconnect())
  if (connected) tour.value?.refresh()
}

async function openTour(): Promise<void> {
  helpOpen.value = false
  await router.push({ name: 'builder' })
  await nextTick()
  tour.value?.start()
}

onMounted(() => void bootstrap())
</script>

<template>
  <GlobalFeedback />
  <div class="app-layout">
    <header class="app-header">
      <button class="brand" data-tour="brand" @click="router.push({ name: 'builder' })">
        <span class="brand-mark">R</span>
        <span>Relic Picker</span>
      </button>

      <nav class="main-nav" aria-label="主导航">
        <n-button
          v-for="item in navigation"
          :key="item.name"
          quaternary
          :type="route.name === item.name ? 'primary' : 'default'"
          :class="{ active: route.name === item.name }"
          :data-tour="item.name === 'box' ? 'box-nav' : undefined"
          @click="router.push({ name: item.name })"
        >
          <template #icon><n-icon :component="item.icon" /></template>
          {{ item.label }}
          <span v-if="item.name === 'box' && (box.initialized ? box.count : session.state.box_count)" class="nav-count">{{ box.initialized ? box.count : session.state.box_count }}</span>
        </n-button>
      </nav>

      <div class="header-actions">
        <n-tooltip v-if="!session.connected">
          <template #trigger>
            <n-button size="small" quaternary :type="session.connecting ? 'default' : 'error'" :loading="session.connecting" @click="reconnect">
              <template #icon><n-icon :component="RefreshCw" /></template>
              {{ session.connecting ? '加载中' : '数据未就绪' }}
            </n-button>
          </template>
          重新加载本地数据
        </n-tooltip>
        <span v-else class="connection-pill"><i />本地数据已就绪</span>
        <n-tooltip>
          <template #trigger>
            <n-button quaternary circle aria-label="切换主题" @click="perform(() => settings.toggleTheme())">
              <template #icon><n-icon :component="settings.theme === 'dark' ? Sun : Moon" /></template>
            </n-button>
          </template>
          切换主题
        </n-tooltip>
        <n-tooltip>
          <template #trigger>
            <n-button quaternary circle aria-label="使用帮助" @click="helpOpen = true">
              <template #icon><n-icon :component="CircleHelp" /></template>
            </n-button>
          </template>
          使用帮助
        </n-tooltip>
      </div>
    </header>

    <main class="app-content">
      <n-scrollbar class="app-scroll">
      <div v-if="settings.update.has_update && !settings.updateDismissed" class="update-wrap">
        <n-alert type="warning" closable @close="settings.updateDismissed = true">
          发现新版本 {{ settings.update.version }}
          <n-button text type="primary" class="update-link" @click="api.openUrl(settings.update.url || '')">
            下载更新
          </n-button>
        </n-alert>
      </div>
      <router-view />
      </n-scrollbar>
    </main>
  </div>

  <HelpModal v-model:show="helpOpen" @start-tour="openTour" />
  <AppTour ref="tour" />
</template>

<style scoped>
.app-layout { display: flex; height: 100%; flex-direction: column; overflow: hidden; background: var(--bg); }
.app-header { z-index: 10; display: flex; flex: 0 0 58px; align-items: center; gap: 22px; height: 58px; padding: 0 22px; border-bottom: 1px solid var(--border); background: var(--card); }
.brand { display: flex; align-items: center; gap: 9px; padding: 0; border: 0; color: var(--gold); background: none; font-size: 15px; font-weight: 700; cursor: pointer; white-space: nowrap; }
.brand-mark { display: grid; place-items: center; width: 27px; height: 27px; border: 1px solid var(--gold-border); border-radius: 8px; background: var(--gold-bg); font-family: Georgia, serif; font-size: 17px; }
.main-nav { display: flex; align-items: center; gap: 3px; }
.main-nav .n-button { padding: 0 12px; color: var(--muted); }
.main-nav .n-button.active { background: var(--gold-bg); color: var(--gold); }
.nav-count { min-width: 17px; margin-left: 2px; padding: 1px 4px; border-radius: 8px; background: var(--gold-bg); color: var(--gold); font-size: 9px; line-height: 1.4; text-align: center; }
.header-actions { display: flex; align-items: center; gap: 3px; margin-left: auto; }
.connection-pill { display: flex; align-items: center; gap: 6px; margin-right: 8px; color: var(--muted); font-size: 11px; white-space: nowrap; }
.connection-pill i { width: 6px; height: 6px; border-radius: 50%; background: var(--green); box-shadow: 0 0 6px var(--green); }
.app-content { position: relative; flex: 1; min-height: 0; overflow: hidden; background: var(--bg); }
.app-content :deep(.app-scroll) { height: 100%; }
.app-content :deep(.app-scroll .n-scrollbar-content) { height: 100%; }
.update-wrap { position: absolute; top: 10px; left: 50%; z-index: 30; width: min(760px, calc(100% - 32px)); margin: 0; transform: translateX(-50%); }
.update-link { margin-left: 12px; }
.page-fade-enter-active, .page-fade-leave-active { transition: opacity .12s ease; }
.page-fade-enter-from, .page-fade-leave-to { opacity: 0; }
@media (max-width: 860px) {
  .app-header { padding: 0 14px; gap: 10px; }
  .brand > span:last-child { display: none; }
  .connection-pill { display: none; }
  .main-nav .n-button { padding: 0 8px; }
}
</style>
