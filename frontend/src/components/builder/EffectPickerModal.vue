<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { NButton, NEmpty, NIcon, NInput, NModal, NScrollbar, NSpin, NTag } from 'naive-ui'
import { Search, Star } from '@lucide/vue'
import { useSessionStore } from '@/stores/session'
import { errorMessage, isDeepShop } from '@/constants'
import { notify } from '@/composables/useFeedback'
import type { AvailableEffect } from '@/api/types'

const props = defineProps<{
  show: boolean
  mode: 'effect' | 'curse'
  curseIndex: number | null
  replaceIndex: number | null
}>()
const emit = defineEmits<{ 'update:show': [value: boolean] }>()
const session = useSessionStore()
const query = ref('')
const loading = ref(false)
const submitting = ref(false)

const filteredEffects = computed(() => {
  const needle = query.value.trim().toLocaleLowerCase()
  const items = needle
    ? session.availableEffects.filter(item => item.name.toLocaleLowerCase().includes(needle) || String(item.id).includes(needle))
    : [...session.availableEffects]
  return items.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
})
const filteredCurses = computed(() => {
  const needle = query.value.trim().toLocaleLowerCase()
  return session.availableCurses.filter(item => !needle || item.name.toLocaleLowerCase().includes(needle) || String(item.id).includes(needle))
})

const favoriteEffects = computed(() => filteredEffects.value.filter(item => item.is_fav))
const strongEffects = computed(() => filteredEffects.value.filter(item => !item.is_fav && item.variant === 'cursed-strong'))
const weakEffects = computed(() => filteredEffects.value.filter(item => !item.is_fav && item.variant === 'cursed-weak'))
const normalEffects = computed(() => filteredEffects.value.filter(item => !item.is_fav && item.variant === 'normal'))

const usedCompats = computed(() => new Set(
  session.state.effects
    .filter((_, index) => index !== props.replaceIndex)
    .map(effect => effect.compat_id)
    .filter(Boolean),
))
const usedCurseIds = computed(() => new Set(
  session.state.effects
    .filter((_, index) => index !== props.curseIndex)
    .map(effect => effect.curse_id)
    .filter((id): id is number => Boolean(id)),
))

function effectDisabled(effect: AvailableEffect): boolean {
  const picked = session.state.effects.some(item => item.eff_id === effect.id)
  return picked || usedCompats.value.has(effect.compat_id)
}

function effectConflict(effect: AvailableEffect): boolean {
  return !session.state.effects.some(item => item.eff_id === effect.id) && usedCompats.value.has(effect.compat_id)
}

async function load(): Promise<void> {
  loading.value = true
  query.value = ''
  try {
    if (props.mode === 'curse') await session.loadCurses()
    else await session.loadEffects()
  } catch (error) {
    notify.error(errorMessage(error))
  } finally {
    loading.value = false
  }
}

async function pickEffect(id: number): Promise<void> {
  submitting.value = true
  try {
    await session.addEffect(id, props.replaceIndex)
    emit('update:show', false)
  } catch (error) {
    notify.error(errorMessage(error))
  } finally {
    submitting.value = false
  }
}

async function pickCurse(id: number): Promise<void> {
  if (props.curseIndex === null) return
  submitting.value = true
  try {
    await session.setCurse(props.curseIndex, id)
    emit('update:show', false)
  } catch (error) {
    notify.error(errorMessage(error))
  } finally {
    submitting.value = false
  }
}

async function toggleFavorite(id: number): Promise<void> {
  try { await session.toggleFavorite(id) } catch (error) { notify.error(errorMessage(error)) }
}

watch(() => props.show, show => { if (show) void load() })
</script>

<template>
  <n-modal :show="show" preset="card" :title="mode === 'curse' ? '选择诅咒' : (replaceIndex === null ? '添加效果' : '替换效果')" class="picker-modal" @update:show="emit('update:show', $event)">
    <n-input v-model:value="query" clearable autofocus :placeholder="mode === 'curse' ? '搜索诅咒名称或 ID' : '搜索效果名称或 ID'">
      <template #prefix><n-icon :component="Search" /></template>
    </n-input>
    <n-spin :show="loading" class="picker-spin">
      <n-scrollbar class="picker-scroll">
        <template v-if="mode === 'effect'">
          <section v-if="favoriteEffects.length" class="picker-section">
            <h3>收藏</h3>
            <button v-for="effect in favoriteEffects" :key="`fav-${effect.id}`" class="picker-item" :disabled="effectDisabled(effect) || submitting" @click="pickEffect(effect.id)">
              <n-button quaternary circle size="tiny" class="favorite-button" @click.stop="toggleFavorite(effect.id)">
                <template #icon><n-icon :component="Star" :fill="effect.is_fav ? 'currentColor' : 'none'" /></template>
              </n-button>
              <span class="picker-name">{{ effect.name }}</span>
              <n-tag v-if="effect.dlc_only" size="small" type="warning" :bordered="false">DLC</n-tag>
              <span class="effect-id">#{{ effect.id }}</span>
              <n-tag v-if="effectConflict(effect)" size="small" type="error" :bordered="false">冲突</n-tag>
              <span v-else-if="session.state.effects.some(item => item.eff_id === effect.id)" class="picked">已选择</span>
            </button>
          </section>
          <section v-if="isDeepShop(session.state.shop) && strongEffects.length" class="picker-section">
            <h3>强效 · 需诅咒</h3>
            <button v-for="effect in strongEffects" :key="effect.id" class="picker-item" :disabled="effectDisabled(effect) || submitting" @click="pickEffect(effect.id)">
              <n-button quaternary circle size="tiny" class="favorite-button" @click.stop="toggleFavorite(effect.id)"><template #icon><n-icon :component="Star" /></template></n-button>
              <span class="picker-name">{{ effect.name }}</span><n-tag size="small" type="warning" :bordered="false">强</n-tag><span class="effect-id">#{{ effect.id }}</span><n-tag v-if="effectConflict(effect)" size="small" type="error" :bordered="false">冲突</n-tag>
            </button>
          </section>
          <section v-if="isDeepShop(session.state.shop) && weakEffects.length" class="picker-section">
            <h3>弱效 · 无诅咒</h3>
            <button v-for="effect in weakEffects" :key="effect.id" class="picker-item" :disabled="effectDisabled(effect) || submitting" @click="pickEffect(effect.id)">
              <n-button quaternary circle size="tiny" class="favorite-button" @click.stop="toggleFavorite(effect.id)"><template #icon><n-icon :component="Star" /></template></n-button>
              <span class="picker-name">{{ effect.name }}</span><n-tag size="small" type="success" :bordered="false">弱</n-tag><span class="effect-id">#{{ effect.id }}</span><n-tag v-if="effectConflict(effect)" size="small" type="error" :bordered="false">冲突</n-tag>
            </button>
          </section>
          <section v-if="normalEffects.length" class="picker-section">
            <h3>普通效果</h3>
            <button v-for="effect in normalEffects" :key="effect.id" class="picker-item" :disabled="effectDisabled(effect) || submitting" @click="pickEffect(effect.id)">
              <n-button quaternary circle size="tiny" class="favorite-button" @click.stop="toggleFavorite(effect.id)"><template #icon><n-icon :component="Star" /></template></n-button>
              <span class="picker-name">{{ effect.name }}</span><n-tag v-if="effect.dlc_only" size="small" type="warning" :bordered="false">DLC</n-tag><span class="effect-id">#{{ effect.id }}</span><n-tag v-if="effectConflict(effect)" size="small" type="error" :bordered="false">冲突</n-tag><span v-else-if="session.state.effects.some(item => item.eff_id === effect.id)" class="picked">已选择</span>
            </button>
          </section>
          <n-empty v-if="!filteredEffects.length" description="没有匹配的效果" />
        </template>

        <template v-else>
          <button
            v-for="curse in filteredCurses"
            :key="curse.id"
            class="picker-item curse-item"
            :disabled="usedCurseIds.has(curse.id) || submitting"
            @click="pickCurse(curse.id)"
          >
            <span class="picker-name">{{ curse.name }}</span>
            <span class="effect-id">#{{ curse.id }}</span>
            <n-tag v-if="usedCurseIds.has(curse.id)" size="small" type="error" :bordered="false">已使用</n-tag>
            <span v-else-if="curseIndex !== null && session.state.effects[curseIndex]?.curse_id === curse.id" class="picked">已选择</span>
          </button>
          <n-empty v-if="!filteredCurses.length" description="没有匹配的诅咒" />
        </template>
      </n-scrollbar>
    </n-spin>
  </n-modal>
</template>

<style scoped>
.picker-spin { display: block; min-height: 160px; margin-top: 12px; }
.picker-spin :deep(.picker-scroll) { max-height: min(480px, 58vh); }
.picker-section + .picker-section { margin-top: 8px; }
.picker-section h3 { margin: 0; padding: 8px 10px 5px; color: var(--faint); font-size: 10px; font-weight: 600; letter-spacing: .08em; }
.picker-item { display: flex; align-items: center; width: 100%; min-height: 38px; gap: 8px; padding: 5px 9px; border: 1px solid transparent; border-radius: 6px; background: transparent; color: var(--text); text-align: left; cursor: pointer; }
.picker-item:hover:not(:disabled) { border-color: var(--border); background: var(--card-hover); }
.picker-item:disabled { color: var(--faint); cursor: not-allowed; opacity: .65; }
.picker-name { min-width: 0; flex: 1; font-size: 12px; }
.favorite-button { flex: 0 0 auto; color: var(--gold); }
.effect-id { flex: 0 0 auto; color: var(--faint); font-family: Consolas, monospace; font-size: 10px; }
.picked { color: var(--green); font-size: 10px; }
.curse-item { padding-left: 13px; }
</style>
