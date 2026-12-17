<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { NAlert, NButton, NInput, NModal } from 'naive-ui'
import { errorMessage } from '@/constants'
import { notify } from '@/composables/useFeedback'
import { useBoxStore } from '@/stores/box'
import { useSessionStore } from '@/stores/session'
import { useWorkshopStore } from '@/stores/workshop'
import type { ShareSource } from '@/stores/workshop'
import { api } from '@/api'
import GitHubAuthModal from './GitHubAuthModal.vue'

const props = defineProps<{ show: boolean; source: ShareSource | null; defaultTitle?: string }>()
const emit = defineEmits<{ 'update:show': [value: boolean] }>()
const box = useBoxStore()
const session = useSessionStore()
const workshop = useWorkshopStore()
const title = ref('')
const description = ref('')
const sharing = ref(false)
const error = ref('')
const issueUrl = ref('')
const authOpen = ref(false)

const sourceDescription = computed(() => {
  if (!props.source) return ''
  if (props.source.type === 'current') return `当前配置（${session.state.effects.length} 个效果）`
  if (props.source.type === 'item') {
    const source = props.source
    const item = box.items.find(value => value.id === source.id)
    return item ? `单个遗物：${item.effect_names?.join(' / ') || item.relic_name}` : '单个遗物'
  }
  const folder = box.folders[props.source.index]
  return folder ? `文件夹：${folder.name}（${folder.item_ids.length} 个遗物）` : '文件夹'
})

function reset(): void {
  title.value = props.defaultTitle || ''
  description.value = ''
  error.value = ''
  issueUrl.value = ''
}

async function share(): Promise<void> {
  if (!props.source || !title.value.trim()) {
    error.value = '请输入标题'
    return
  }
  sharing.value = true
  error.value = ''
  try {
    const result = await workshop.share(props.source, title.value.trim(), description.value.trim())
    issueUrl.value = result.issue_url || ''
    notify.success('分享已提交，等待审核后发布')
  } catch (caught) {
    const message = errorMessage(caught)
    if (message.includes('Token') || message.includes('授权')) {
      authOpen.value = true
      error.value = '请先完成 GitHub 授权，然后再次点击分享。'
    } else {
      error.value = message
    }
  } finally {
    sharing.value = false
  }
}

watch(() => props.show, show => { if (show) reset() })
watch(authOpen, open => {
  if (!open && workshop.authComplete) error.value = '授权已完成，请再次点击分享。'
})
</script>

<template>
  <n-modal :show="show" preset="card" title="分享到创意工坊" class="share-modal" @update:show="emit('update:show', $event)">
    <div class="share-source">{{ sourceDescription }}</div>
    <n-alert v-if="issueUrl" type="success" class="share-result">
      提交已创建，审核通过后自动发布。
    </n-alert>
    <template v-else>
      <n-alert v-if="error" type="warning" class="share-error">{{ error }}</n-alert>
      <label class="field-label">标题</label>
      <n-input v-model:value="title" maxlength="60" show-count placeholder="给配置起个名字…" @keyup.enter="share" />
      <label class="field-label">描述（可选）</label>
      <n-input v-model:value="description" type="textarea" :rows="4" maxlength="200" show-count placeholder="简单描述一下…" />
    </template>
    <template #footer>
      <div class="share-actions">
        <n-button :disabled="sharing" @click="emit('update:show', false)">{{ issueUrl ? '关闭' : '取消' }}</n-button>
        <n-button v-if="!issueUrl" type="primary" :loading="sharing" @click="share">分享</n-button>
        <n-button v-else-if="issueUrl" type="primary" @click="api.openUrl(issueUrl)">查看提交</n-button>
      </div>
    </template>
  </n-modal>
  <GitHubAuthModal v-model:show="authOpen" />
</template>

<style scoped>
.share-source { margin-bottom: 14px; color: var(--muted); font-size: 12px; }
.field-label { display: block; margin: 13px 0 6px; color: var(--muted); font-size: 11px; }
.share-actions { display: flex; justify-content: flex-end; gap: 8px; }
.share-error, .share-result { margin-bottom: 12px; }
.share-result .n-button { margin-left: 8px; }
</style>
