<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  NAlert, NButton, NCard, NEmpty, NIcon, NInput, NModal, NSpin, NTag,
} from 'naive-ui'
import { Download, ExternalLink, GitBranch, RefreshCw, Search, Trash2 } from '@lucide/vue'
import type { WorkshopSubmission } from '@/api/types'
import { errorMessage } from '@/constants'
import { confirmDialog, notify, perform } from '@/composables/useFeedback'
import { useWorkshopStore } from '@/stores/workshop'
import { useBoxStore } from '@/stores/box'
import { useSettingsStore } from '@/stores/settings'
import { api } from '@/api'
import RelicSummary from '@/components/common/RelicSummary.vue'
import GitHubAuthModal from '@/components/workshop/GitHubAuthModal.vue'

const workshop = useWorkshopStore()
const box = useBoxStore()
const settings = useSettingsStore()
const query = ref('')
const detailOpen = ref(false)
const detail = ref<WorkshopSubmission | null>(null)
const importingId = ref('')
const resultUrl = ref('')
const authOpen = ref(false)

const filtered = computed(() => {
  const needle = query.value.trim().toLocaleLowerCase()
  if (!needle) return workshop.submissions
  return workshop.submissions.filter(submission => {
    let text = `${submission.title} ${submission.author || ''} ${submission.description || ''}`
    for (const relic of submission.relics || []) {
      text += ` ${(relic.effect_names || []).join(' ')} ${relic.relic_name || ''}`
    }
    return text.toLocaleLowerCase().includes(needle)
  })
})

function isOwn(submission: WorkshopSubmission): boolean {
  return Boolean(workshop.username && submission.author && submission.author.toLocaleLowerCase() === workshop.username.toLocaleLowerCase())
}

function showDetail(submission: WorkshopSubmission): void {
  detail.value = submission
  detailOpen.value = true
}

async function addToBox(submission: WorkshopSubmission): Promise<void> {
  importingId.value = submission.id
  try {
    const count = await workshop.importToBox(submission)
    notify.success(`已导入 ${count} 个遗物`)
    detailOpen.value = false
  } catch (error) {
    notify.error(errorMessage(error))
  } finally {
    importingId.value = ''
  }
}

function deleteSubmission(submission: WorkshopSubmission): void {
  confirmDialog({
    title: '删除工坊配置',
    content: `确定提交「${submission.title}」的删除请求吗？审核通过后生效。`,
    positiveText: '提交删除请求',
    onPositiveClick: async () => {
      try {
        const result = await workshop.deleteSubmission(submission.id)
        resultUrl.value = result.issue_url || ''
        notify.success('删除请求已提交')
      } catch (error) {
        const message = errorMessage(error)
        if (message.includes('Token') || message.includes('授权')) authOpen.value = true
        else notify.error(message)
      }
    },
  })
}

function logout(): void {
  confirmDialog({
    title: '登出 GitHub',
    content: '登出后将清除保存在本机的 GitHub 授权，分享和删除工坊配置需要重新授权。',
    positiveText: '登出',
    onPositiveClick: async () => {
      try {
        await workshop.logout()
        notify.success('已登出')
      } catch (error) {
        notify.error(errorMessage(error))
      }
    },
  })
}

onMounted(() => {
  if (!workshop.loaded) void workshop.load()
  void box.ensureLoaded().catch(() => undefined)
})
</script>

<template>
  <div class="page workshop-page">
    <div class="page-heading">
      <div>
        <h1>创意工坊 <span class="heading-count">{{ workshop.submissions.length }}</span></h1>
        <p>浏览社区分享的遗物配置，一键加入自己的遗物盒。</p>
      </div>
      <div class="page-actions">
        <n-tag v-if="workshop.username" size="small" :bordered="false"><template #icon><n-icon :component="GitBranch" /></template>{{ workshop.username }}</n-tag>
        <n-button v-if="settings.githubTokenConfigured" size="small" @click="logout">登出</n-button>
        <n-button :loading="workshop.loading" @click="perform(() => workshop.load(true))"><template #icon><n-icon :component="RefreshCw" /></template>刷新</n-button>
      </div>
    </div>

    <n-alert v-if="workshop.versionMessage" type="warning" class="workshop-alert">{{ workshop.versionMessage }}</n-alert>
    <n-alert v-if="resultUrl" type="success" closable class="workshop-alert" @close="resultUrl = ''">
      请求已提交，等待审核后生效。
      <n-button text type="primary" @click="api.openUrl(resultUrl)">查看提交 <n-icon :component="ExternalLink" /></n-button>
    </n-alert>

    <n-input v-model:value="query" clearable placeholder="搜索标题、作者、描述或效果" class="workshop-search">
      <template #prefix><n-icon :component="Search" /></template>
    </n-input>

    <n-spin :show="workshop.loading && !workshop.loaded">
      <n-alert v-if="workshop.error" type="error" class="workshop-alert">
        {{ workshop.error }}
        <n-button size="small" class="retry-button" @click="workshop.load(true)">重试</n-button>
      </n-alert>
      <div v-if="filtered.length" class="submission-list">
        <n-card v-for="submission in filtered" :key="submission.id" size="small" hoverable class="submission-card" @click="showDetail(submission)">
          <div class="submission-heading">
            <div class="submission-title">{{ submission.title || '未命名配置' }}</div>
            <n-tag size="small" :bordered="false">{{ submission.relic_count || submission.relics?.length || 0 }} 个遗物</n-tag>
          </div>
          <p v-if="submission.description" class="submission-description">{{ submission.description }}</p>
          <div class="submission-footer">
            <div class="submission-meta"><span class="author">{{ submission.author || '匿名' }}</span><span>{{ (submission.created_at || '').slice(0, 10) }}</span></div>
            <div class="submission-actions" @click.stop>
              <n-button size="small" secondary type="primary" :loading="importingId === submission.id" :disabled="!submission.relics?.length" @click="addToBox(submission)"><template #icon><n-icon :component="Download" /></template>加入遗物盒</n-button>
              <n-button v-if="isOwn(submission)" size="small" quaternary type="error" @click="deleteSubmission(submission)"><template #icon><n-icon :component="Trash2" /></template>删除</n-button>
            </div>
          </div>
        </n-card>
      </div>
      <n-card v-else-if="!workshop.loading && !workshop.error"><n-empty :description="query ? '没有匹配的工坊条目' : '创意工坊暂无内容'" /></n-card>
    </n-spin>
  </div>

  <n-modal v-model:show="detailOpen" preset="card" class="detail-modal">
    <template #header>
      <div class="detail-title">{{ detail?.title || '未命名配置' }} <span>{{ detail?.relics?.length || 0 }} 个遗物</span></div>
    </template>
    <template v-if="detail">
      <p v-if="detail.description" class="detail-description">{{ detail.description }}</p>
      <div class="detail-meta">{{ detail.author || '匿名' }} · {{ (detail.created_at || '').slice(0, 10) }}</div>
      <div class="detail-relics"><n-card v-for="(relic, index) in detail.relics || []" :key="`${relic.relic_id}-${index}`" size="small" embedded><RelicSummary :relic="relic" /></n-card></div>
    </template>
    <template #footer>
      <div class="detail-actions"><n-button @click="detailOpen = false">关闭</n-button><n-button v-if="detail" type="primary" :loading="importingId === detail.id" :disabled="!detail.relics?.length" @click="addToBox(detail)">加入遗物盒（{{ detail.relics?.length || 0 }}）</n-button></div>
    </template>
  </n-modal>
  <GitHubAuthModal v-model:show="authOpen" />
</template>

<style scoped>
.workshop-page { max-width: 940px; }
.heading-count { margin-left: 5px; color: var(--faint); font-size: 13px; font-weight: 400; }
.workshop-alert { margin-bottom: 12px; }
.workshop-alert .n-button { margin-left: 8px; }
.workshop-search { margin-bottom: 14px; }
.submission-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.submission-card { cursor: pointer; }
.submission-heading { display: flex; align-items: flex-start; gap: 8px; }
.submission-title { min-width: 0; flex: 1; font-size: 14px; font-weight: 600; line-height: 1.4; }
.submission-description { display: -webkit-box; overflow: hidden; margin: 8px 0; color: var(--muted); font-size: 11px; line-height: 1.5; white-space: pre-wrap; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.submission-footer { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 12px; }
.submission-meta { display: flex; min-width: 0; flex-direction: column; gap: 3px; color: var(--faint); font-size: 10px; }
.submission-meta .author { overflow: hidden; color: var(--blue); text-overflow: ellipsis; white-space: nowrap; }
.submission-actions { display: flex; flex: 0 0 auto; gap: 5px; }
.retry-button { margin-left: 10px; }
.detail-title span { margin-left: 6px; color: var(--faint); font-size: 11px; font-weight: 400; }
.detail-description { margin: 0 0 8px; color: var(--muted); font-size: 12px; line-height: 1.6; white-space: pre-wrap; }
.detail-meta { margin-bottom: 14px; color: var(--faint); font-size: 10px; }
.detail-relics { display: flex; max-height: 52vh; flex-direction: column; gap: 8px; overflow-y: auto; }
.detail-actions { display: flex; justify-content: flex-end; gap: 8px; }
@media (max-width: 780px) { .submission-list { grid-template-columns: 1fr; } }
</style>
