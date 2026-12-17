<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { NAlert, NButton, NIcon, NModal, NProgress, NScrollbar, NSpin, NTag } from 'naive-ui'
import { Check, X } from '@lucide/vue'
import { api } from '@/api'
import type { BatchResult, BoxItem } from '@/api/types'
import { errorMessage } from '@/constants'
import RelicSummary from '@/components/common/RelicSummary.vue'

const props = defineProps<{ show: boolean; items: BoxItem[]; ids: number[] }>()
const emit = defineEmits<{ 'update:show': [value: boolean] }>()
const cursor = ref(0)
const results = ref<Array<BatchResult | null>>([])
const busy = ref(false)
const finished = ref(false)

const currentItem = computed(() => props.items.find(item => item.id === props.ids[cursor.value]))
const currentResult = computed(() => results.value[cursor.value])
const successCount = computed(() => results.value.filter(result => result?.ok).length)

async function applyCurrent(): Promise<void> {
  if (finished.value || busy.value || results.value[cursor.value]) return
  const id = props.ids[cursor.value]
  if (id === undefined) return
  busy.value = true
  try {
    const response = await api.batchApply([id])
    results.value[cursor.value] = response.results?.[0] || {
      ok: false, name: '?', error: response.message || '未知错误', shop: '', idx: String(id),
    }
  } catch (error) {
    results.value[cursor.value] = {
      ok: false, name: '?', error: errorMessage(error), shop: '', idx: String(id),
    }
  } finally {
    busy.value = false
  }
}

async function start(): Promise<void> {
  cursor.value = 0
  results.value = props.ids.map(() => null)
  finished.value = false
  await nextTick()
  await applyCurrent()
}

async function next(): Promise<void> {
  if (cursor.value >= props.ids.length - 1) {
    finished.value = true
    return
  }
  cursor.value += 1
  await applyCurrent()
}

function previous(): void {
  if (cursor.value > 0) cursor.value -= 1
}

function updateShow(value: boolean): void {
  if (!busy.value) emit('update:show', value)
}

watch(() => props.show, show => { if (show) void start() })
</script>

<template>
  <n-modal :show="show" preset="card" :title="finished ? '批量应用 — 完成' : `批量应用 — 第 ${cursor + 1}/${ids.length} 个`" class="batch-modal" :closable="!busy" :mask-closable="!busy" @update:show="updateShow">
    <n-spin :show="busy" class="batch-spin">
      <template v-if="finished">
        <n-alert :type="successCount === ids.length ? 'success' : 'warning'" class="batch-summary">
          完成：{{ successCount }} / {{ ids.length }} 个应用成功
        </n-alert>
        <n-scrollbar class="batch-results">
          <div v-for="(id, index) in ids" :key="id" class="batch-result-row">
            <n-icon :component="results[index]?.ok ? Check : X" :class="results[index]?.ok ? 'success-icon' : 'error-icon'" />
            <span class="result-name">{{ items.find(item => item.id === id)?.effect_names?.join(' / ') || '(空)' }}</span>
            <n-tag size="small" :type="results[index]?.ok ? 'success' : 'error'" :bordered="false">{{ results[index]?.ok ? '成功' : '失败' }}</n-tag>
          </div>
        </n-scrollbar>
      </template>
      <template v-else-if="currentItem">
        <RelicSummary :relic="currentItem" class="batch-current" />
        <n-alert v-if="currentResult" :type="currentResult.ok ? 'success' : 'error'" class="batch-status">
          {{ currentResult.ok ? `已应用：${currentResult.name}` : (currentResult.error || '应用失败') }}
        </n-alert>
        <n-alert v-else type="info" class="batch-status">正在应用当前遗物，请稍候。</n-alert>
      </template>
    </n-spin>
    <n-progress type="line" :percentage="ids.length ? Math.round(((finished ? ids.length : cursor) / ids.length) * 100) : 0" :show-indicator="false" class="batch-progress" />
    <template #footer>
      <div class="batch-actions">
        <n-button :disabled="busy" @click="updateShow(false)">关闭</n-button>
        <template v-if="!finished">
          <n-button :disabled="cursor === 0 || busy" @click="previous">上一个</n-button>
          <n-button type="primary" :disabled="busy || !currentResult" @click="next">
            {{ cursor === ids.length - 1 ? '查看结果' : '去游戏购买 → 下一个' }}
          </n-button>
        </template>
        <n-button v-else type="primary" @click="updateShow(false)">完成</n-button>
      </div>
    </template>
  </n-modal>
</template>

<style scoped>
.batch-current { padding: 12px; border: 1px solid var(--border); border-radius: 7px; background: var(--bg); }
.batch-status { margin-top: 10px; }
.batch-progress { margin-top: 14px; }
.batch-actions { display: flex; justify-content: flex-end; gap: 8px; }
.batch-summary { margin-bottom: 10px; }
.batch-spin :deep(.batch-results) { max-height: 300px; }
.batch-result-row { display: flex; align-items: center; gap: 8px; padding: 7px 4px; border-bottom: 1px solid var(--border); font-size: 11px; }
.result-name { min-width: 0; flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.success-icon { color: var(--green); }
.error-icon { color: var(--red); }
</style>
