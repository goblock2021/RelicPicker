<script setup lang="ts">
import { ref, watch } from 'vue'
import { NAlert, NButton, NModal, NSpin, NTag } from 'naive-ui'
import { api } from '@/api'
import type { ApplyPreview, ApplyResult } from '@/api/types'
import { colorName, errorMessage } from '@/constants'
import { useSessionStore } from '@/stores/session'
import { notify } from '@/composables/useFeedback'

const props = defineProps<{ show: boolean }>()
const emit = defineEmits<{ 'update:show': [value: boolean] }>()
const session = useSessionStore()
const loading = ref(false)
const applying = ref(false)
const preview = ref<ApplyPreview | null>(null)
const result = ref<ApplyResult | null>(null)

async function loadPreview(): Promise<void> {
  loading.value = true
  preview.value = null
  result.value = null
  try {
    const value = await api.preview()
    if (!value.success) throw new Error(value.message || '预览失败')
    preview.value = value
  } catch (error) {
    notify.error(errorMessage(error))
    emit('update:show', false)
  } finally {
    loading.value = false
  }
}

async function apply(): Promise<void> {
  applying.value = true
  try {
    result.value = await api.apply()
    await session.refresh()
  } catch (error) {
    result.value = { success: false, message: errorMessage(error) }
  } finally {
    applying.value = false
  }
}

function updateShow(value: boolean): void {
  if (!applying.value) emit('update:show', value)
}

watch(() => props.show, show => { if (show) void loadPreview() })
</script>

<template>
  <n-modal :show="show" preset="card" title="应用修改" class="apply-modal" :closable="!applying" :mask-closable="!applying" @update:show="updateShow">
    <n-spin :show="loading || applying">
      <template v-if="result">
        <n-alert :type="result.success ? 'success' : 'error'" :show-icon="true">
          {{ result.message }}
        </n-alert>
      </template>
      <template v-else-if="preview">
        <p class="preview-section">确认应用前，请确保游戏正在运行。</p>
        <div class="preview-section">
          <span class="preview-label">遗物</span>
          <div class="preview-relic">
            <span class="color-dot" :class="`color-${preview.color}`" />
            <strong>[{{ preview.relic_id }}] {{ preview.relic_name }}</strong>
            <n-tag size="small" :bordered="false">{{ colorName(preview.color) }}</n-tag>
          </div>
        </div>
        <div class="preview-section">
          <span class="preview-label">ItemTable 路径</span>
          <div v-for="(node, index) in preview.path_nodes" :key="index" class="preview-row mono">
            表 {{ node.table_id }} → itemId={{ node.item_id ?? node.row_index ?? '—' }}
          </div>
        </div>
        <div class="preview-section">
          <span class="preview-label">效果修改</span>
          <div v-for="mod in preview.pool_mods" :key="`${mod.pool_id}-${mod.row_index}`" class="preview-effect">
            <span>{{ mod.effect_name }}</span>
            <span class="mono faint">pool {{ mod.pool_id }} / row {{ mod.row_index }}</span>
            <div v-if="mod.curse_name" class="curse-line">诅咒：{{ mod.curse_name }}</div>
          </div>
        </div>
      </template>
      <div v-else class="loading-placeholder">正在生成修改预览…</div>
    </n-spin>
    <template #footer>
      <div class="modal-actions">
        <n-button v-if="!result" :disabled="applying" @click="updateShow(false)">取消</n-button>
        <n-button v-if="!result" type="primary" :loading="applying" :disabled="!preview || loading" @click="apply">确认应用</n-button>
        <n-button v-else type="primary" @click="updateShow(false)">关闭</n-button>
      </div>
    </template>
  </n-modal>
</template>

<style scoped>
.preview-section + .preview-section { margin-top: 16px; }
.preview-label { display: block; margin-bottom: 6px; color: var(--faint); font-size: 10px; letter-spacing: .08em; }
.preview-relic { display: flex; align-items: center; gap: 8px; }
.preview-row, .preview-effect { padding: 5px 9px; border-radius: 5px; background: var(--bg); color: var(--muted); font-size: 11px; }
.preview-row + .preview-row, .preview-effect + .preview-effect { margin-top: 4px; }
.preview-effect { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 5px; color: var(--text); }
.curse-line { width: 100%; color: var(--red); }
.loading-placeholder { padding: 36px 0; color: var(--muted); text-align: center; }
.modal-actions { display: flex; justify-content: flex-end; gap: 8px; }
</style>
