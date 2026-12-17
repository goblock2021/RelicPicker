<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  NAlert, NButton, NCard, NEmpty, NIcon, NRadioButton, NRadioGroup, NScrollbar,
  NSpin, NTag, NTooltip,
} from 'naive-ui'
import { Check, Dices, Download, PackagePlus, Plus, Star, WandSparkles, X } from '@lucide/vue'
import { api } from '@/api'
import { COLORS, errorMessage, SHOPS } from '@/constants'
import { useSessionStore } from '@/stores/session'
import { useBoxStore } from '@/stores/box'
import { notify, perform } from '@/composables/useFeedback'
import EffectPickerModal from '@/components/builder/EffectPickerModal.vue'
import ApplyPreviewModal from '@/components/builder/ApplyPreviewModal.vue'

const session = useSessionStore()
const box = useBoxStore()
const pickerOpen = ref(false)
const pickerMode = ref<'effect' | 'curse'>('effect')
const curseIndex = ref<number | null>(null)
const replaceIndex = ref<number | null>(null)
const applyOpen = ref(false)
const rolling = ref(false)
const saving = ref(false)

const selectedMatch = computed(() => session.state.matches.find(item => item.relic_id === session.state.selected_relic_id))
const matchInfo = computed(() => {
  if (!session.state.selected_relic_id) return ''
  return selectedMatch.value ? `已选 [${selectedMatch.value.relic_id}] ${selectedMatch.value.relic_name}` : '所选遗物在当前商店不可用'
})

function openEffectPicker(index: number | null = null): void {
  pickerMode.value = 'effect'
  replaceIndex.value = index
  curseIndex.value = null
  pickerOpen.value = true
}

function openCursePicker(index: number): void {
  pickerMode.value = 'curse'
  curseIndex.value = index
  replaceIndex.value = null
  pickerOpen.value = true
}

async function roll(): Promise<void> {
  rolling.value = true
  try {
    await session.roll()
    notify.success(`抽到了 ${session.state.matches.find(item => item.relic_id === session.state.selected_relic_id)?.relic_name || session.state.matches[0]?.relic_name || '遗物'}`)
  } catch (error) {
    notify.error(errorMessage(error))
  } finally {
    rolling.value = false
  }
}

async function addToBox(): Promise<void> {
  saving.value = true
  try {
    const message = await session.addCurrentToBox()
    await box.refresh()
    notify.success(message)
  } catch (error) {
    notify.error(errorMessage(error))
  } finally {
    saving.value = false
  }
}

function openSmithbox(): void {
  void api.openUrl('https://github.com/vawser/Smithbox/releases/latest')
}
</script>

<template>
  <div class="page builder-page">
    <div class="page-heading">
      <div>
        <h1>遗物配置</h1>
        <p>选择来源和词条，找到目标遗物后应用到游戏。</p>
      </div>
      <div v-if="session.connected" class="data-stats">
        {{ session.state.loaded_relics }} 遗物 · {{ session.state.loaded_effects }} 效果 · {{ session.state.loaded_curses }} 诅咒
      </div>
    </div>

    <n-alert v-if="session.connectionError" type="error" class="connection-alert" title="无法使用 Smithbox 数据">
      {{ session.connectionError }}
      <div class="connection-actions">
        <n-button size="small" :loading="session.connecting" @click="perform(() => session.reconnect())">重试连接</n-button>
        <n-button v-if="session.needsSmithboxDownload" size="small" secondary @click="openSmithbox">
          <template #icon><n-icon :component="Download" /></template>下载 Smithbox
        </n-button>
      </div>
    </n-alert>

    <n-spin :show="session.connecting && !session.connected" class="builder-spin">
      <div class="builder-content">
      <n-card size="small" class="filter-card" data-tour="filters">
        <div class="filter-row">
          <span class="filter-label">来源</span>
          <n-radio-group :value="session.state.shop" size="small" :disabled="!session.connected || session.busy" @update:value="value => perform(() => session.setShop(String(value)))">
            <n-radio-button v-for="shop in SHOPS" :key="shop.key" :value="shop.key">{{ shop.label }}</n-radio-button>
          </n-radio-group>
        </div>
        <div class="filter-row color-filter">
          <span class="filter-label">颜色</span>
          <n-radio-group :value="session.state.color" size="small" :disabled="!session.connected || session.busy" @update:value="value => perform(() => session.setColor(Number(value)))">
            <n-radio-button v-for="color in COLORS" :key="color.value" :value="color.value" :class="`color-choice ${color.className}`">
              <span class="color-choice-content"><i class="color-dot" :class="`color-${color.value}`" />{{ color.label }}</span>
            </n-radio-button>
          </n-radio-group>
        </div>
      </n-card>

      <div class="builder-grid">
        <n-card size="small" class="effects-card" data-tour="effects">
          <template #header>
            <div class="card-heading"><span>效果</span><span class="faint">{{ session.state.effects.length }} / 3</span></div>
          </template>
          <div class="selected-effects">
            <div v-for="(effect, index) in session.state.effects" :key="`${effect.eff_id}-${index}`" class="selected-effect">
              <button class="effect-main" :class="{ invalid: effect.shop_valid === false }" @click="openEffectPicker(index)">
                <n-button quaternary circle size="tiny" class="effect-star" :class="{ favorite: effect.fav }" @click.stop="perform(() => session.toggleFavorite(effect.eff_id))">
                  <template #icon><n-icon :component="Star" :fill="effect.fav ? 'currentColor' : 'none'" /></template>
                </n-button>
                <span class="effect-name">{{ effect.name }}</span>
                <span class="effect-id">#{{ effect.eff_id }}</span>
                <n-tag v-if="effect.dlc_only" size="small" type="warning" :bordered="false">DLC</n-tag>
                <n-tag v-if="effect.variant === 'cursed-strong'" size="small" type="warning" :bordered="false">强 · 需诅咒</n-tag>
                <n-tag v-else-if="effect.variant === 'cursed-weak'" size="small" type="success" :bordered="false">弱 · 无诅咒</n-tag>
                <n-tooltip v-if="effect.shop_valid === false"><template #trigger><span class="invalid-mark">!</span></template>当前商店不可用</n-tooltip>
              </button>
              <n-button v-if="effect.variant === 'cursed-strong'" size="small" :type="effect.curse_id ? 'warning' : 'default'" :dashed="!effect.curse_id" secondary class="curse-button" @click="openCursePicker(index)">
                {{ effect.curse_name ? `诅咒：${effect.curse_name}` : '选择诅咒' }}
              </n-button>
              <n-tooltip>
                <template #trigger><n-button quaternary circle size="small" class="remove-effect" @click="perform(() => session.removeEffect(index))"><template #icon><n-icon :component="X" /></template></n-button></template>
                移除效果
              </n-tooltip>
            </div>
            <n-button v-if="session.state.effects.length < 3" dashed block :disabled="!session.connected || session.busy" @click="openEffectPicker()">
              <template #icon><n-icon :component="Plus" /></template>添加效果
            </n-button>
            <n-empty v-if="!session.state.effects.length" size="small" description="尚未选择效果" />
          </div>
        </n-card>

        <n-card size="small" class="matches-card" data-tour="matches">
          <template #header>
            <div class="card-heading"><span>匹配遗物</span><n-tag size="small" :bordered="false">{{ session.state.matches.length }}</n-tag></div>
          </template>
          <n-scrollbar class="matches-scroll">
            <div v-if="session.state.matches.length" class="match-list">
              <button
                v-for="match in session.state.matches"
                :key="match.relic_id"
                class="match-item"
                :class="{ selected: match.relic_id === session.state.selected_relic_id }"
                @click="perform(() => session.selectRelic(match.relic_id))"
              >
                <span class="color-dot" :class="`color-${match.color >= 0 ? match.color : 2}`" />
                <span class="match-name">[{{ match.relic_id }}] {{ match.relic_name }}</span>
                <span class="match-slots">{{ match.pool_count }} 槽<template v-if="match.curse_count"> + {{ match.curse_count }} 诅咒</template></span>
                <n-icon v-if="match.relic_id === session.state.selected_relic_id" :component="Check" class="selected-check" />
              </button>
            </div>
            <n-empty v-else :description="session.state.effects.length ? '没有能容纳这些效果的遗物' : '添加效果后显示匹配遗物'" />
          </n-scrollbar>
          <div class="match-info" :class="{ unavailable: session.state.selected_relic_id && !selectedMatch }">{{ matchInfo }}</div>
        </n-card>
      </div>

      <div class="action-bar" data-tour="actions">
        <div class="status-block">
          <span class="status-dot" :class="session.connected ? session.state.status : 'error'" />
          <div>
            <div class="status-text" :class="session.connected ? session.state.status : 'error'">
              {{ session.connected ? session.state.status_message : '请先连接 Smithbox 并加载项目' }}
            </div>
            <div class="status-hint">{{ session.ready ? '配置有效，可以保存或应用' : '选择效果后会自动检查配置' }}</div>
          </div>
        </div>
        <div class="action-buttons">
          <n-button secondary :disabled="!session.connected || session.busy" :loading="rolling" @click="roll">
            <template #icon><n-icon :component="Dices" /></template>随机
          </n-button>
          <n-button secondary :disabled="!session.ready || session.busy" :loading="saving" @click="addToBox">
            <template #icon><n-icon :component="PackagePlus" /></template>加入遗物盒
          </n-button>
          <n-button type="primary" :disabled="!session.ready || session.busy" @click="applyOpen = true">
            <template #icon><n-icon :component="WandSparkles" /></template>应用
          </n-button>
        </div>
      </div>
      </div>
    </n-spin>
  </div>

  <EffectPickerModal v-model:show="pickerOpen" :mode="pickerMode" :curse-index="curseIndex" :replace-index="replaceIndex" />
  <ApplyPreviewModal v-model:show="applyOpen" />
</template>

<style scoped>
.builder-page { max-width: 940px; }
.data-stats { color: var(--faint); font-size: 11px; }
.connection-alert { margin-bottom: 14px; }
.connection-actions { display: flex; gap: 8px; margin-top: 10px; }
.filter-card { margin-bottom: 12px; }
.filter-card :deep(.n-card-content) { padding: 12px 15px !important; }
.filter-row { display: flex; align-items: center; gap: 14px; }
.filter-row + .filter-row { margin-top: 10px; }
.filter-label { flex: 0 0 32px; color: var(--faint); font-size: 11px; }
.color-choice-content { display: flex; align-items: center; gap: 6px; }
.color-choice.fire :deep(.n-radio-button__state-border), .color-choice.fire:deep(.n-radio-button--checked) { --n-button-text-color-active: var(--dot-0); }
.builder-grid { display: grid; grid-template-columns: minmax(0, 1.12fr) minmax(280px, .88fr); gap: 12px; align-items: start; }
.card-heading { display: flex; align-items: center; justify-content: space-between; width: 100%; font-size: 13px; }
.effects-card, .matches-card { min-height: 292px; }
.effects-card :deep(.n-card-content), .matches-card :deep(.n-card-content) { padding-top: 4px !important; }
.selected-effects { display: flex; flex-direction: column; gap: 8px; }
.selected-effect { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.effect-main { display: flex; align-items: center; min-width: 0; flex: 1 1 230px; gap: 6px; padding: 5px 7px; border: 1px solid var(--border); border-radius: 7px; background: var(--bg); color: var(--text); text-align: left; cursor: pointer; }
.effect-main:hover { border-color: var(--gold-border); }
.effect-main.invalid { border-color: var(--red); }
.effect-name { min-width: 0; flex: 1; font-size: 12px; }
.effect-id { color: var(--faint); font-family: Consolas, monospace; font-size: 10px; }
.effect-star { color: var(--faint); }
.effect-star.favorite { color: var(--gold); }
.invalid-mark { display: grid; place-items: center; width: 15px; height: 15px; border-radius: 50%; background: var(--red); color: white; font-size: 10px; font-weight: 700; }
.curse-button { max-width: 210px; }
.remove-effect { color: var(--faint); }
.remove-effect:hover { color: var(--red); }
.matches-card :deep(.matches-scroll) { max-height: 265px; min-height: 220px; }
.match-list { display: flex; flex-direction: column; gap: 4px; padding-right: 5px; }
.match-item { display: flex; align-items: center; width: 100%; gap: 8px; padding: 8px; border: 1px solid transparent; border-radius: 6px; background: transparent; color: var(--text); text-align: left; cursor: pointer; }
.match-item:hover { border-color: var(--border); background: var(--bg); }
.match-item.selected { border-color: var(--green); background: var(--green-bg); }
.match-name { min-width: 0; flex: 1; font-size: 12px; }
.match-slots { color: var(--faint); font-size: 10px; white-space: nowrap; }
.selected-check { color: var(--green); }
.match-info { min-height: 16px; margin-top: 6px; color: var(--green); font-size: 10px; }
.match-info.unavailable { color: var(--red); }
.action-bar { position: sticky; bottom: 0; z-index: 5; display: flex; align-items: center; gap: 16px; margin-top: 12px; padding: 13px 15px; border: 1px solid var(--border); border-radius: 9px; background: color-mix(in srgb, var(--card) 94%, transparent); box-shadow: 0 -6px 18px color-mix(in srgb, var(--bg) 65%, transparent); backdrop-filter: blur(12px); }
.status-block { display: flex; align-items: center; min-width: 0; flex: 1; gap: 9px; }
.status-dot { width: 7px; height: 7px; flex: 0 0 7px; border-radius: 50%; background: var(--faint); }
.status-dot.ready { background: var(--green); }
.status-dot.error { background: var(--red); }
.status-text { font-size: 12px; }
.status-text.ready { color: var(--green); }
.status-text.error { color: var(--red); }
.status-hint { margin-top: 3px; color: var(--faint); font-size: 10px; }
.action-buttons { display: flex; gap: 8px; }
.builder-page { display: flex; height: 100%; max-width: 1100px; flex-direction: column; padding: 16px 24px 18px; }
.builder-page .page-heading { flex: 0 0 auto; margin-bottom: 12px; }
.builder-spin { flex: 1; min-height: 0; }
.builder-spin :deep(.n-spin-container), .builder-spin :deep(.n-spin-content) { height: 100%; }
.builder-content { display: flex; height: 100%; min-height: 0; flex-direction: column; }
.builder-content > .filter-card { flex: 0 0 auto; margin-bottom: 10px; }
.builder-grid { flex: 1; min-height: 150px; }
.effects-card, .matches-card { display: flex; height: 100%; min-height: 0; flex-direction: column; }
.effects-card :deep(.n-card-content), .matches-card :deep(.n-card-content) { flex: 1; min-height: 0; }
.matches-card :deep(.n-card-content) { display: flex; flex-direction: column; }
.selected-effects { min-height: 0; overflow-y: auto; }
.matches-card :deep(.matches-scroll) { flex: 1; min-height: 0; max-height: none; }
.match-info { flex: 0 0 auto; }
.action-bar { position: static; flex: 0 0 auto; margin-top: 10px; padding: 10px 12px; backdrop-filter: none; }
.connection-alert { flex: 0 0 auto; margin-bottom: 10px; }

@media (max-height: 760px) {
  .builder-page .page-heading p { display: none; }
}

@media (max-width: 790px) {
  .builder-grid { grid-template-columns: 1fr; }
  .effects-card, .matches-card { min-height: auto; }
  .matches-card :deep(.matches-scroll) { min-height: 140px; }
  .action-bar { align-items: flex-start; flex-direction: column; }
  .action-buttons { width: 100%; justify-content: flex-end; }
  .data-stats { display: none; }
}
</style>
