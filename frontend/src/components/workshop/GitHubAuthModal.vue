<script setup lang="ts">
import { NAlert, NButton, NIcon, NModal, NSpin } from 'naive-ui'
import { Copy, ExternalLink, GitBranch } from '@lucide/vue'
import { api } from '@/api'
import { copyText } from '@/composables/useClipboard'
import { notify, perform } from '@/composables/useFeedback'
import { useWorkshopStore } from '@/stores/workshop'

const props = defineProps<{ show: boolean }>()
const emit = defineEmits<{ 'update:show': [value: boolean] }>()
const workshop = useWorkshopStore()

function updateShow(value: boolean): void {
  if (!value) workshop.cancelAuth()
  emit('update:show', value)
}

async function copyCode(): Promise<void> {
  if (!workshop.authFlow?.user_code) return
  await perform(async () => {
    await copyText(workshop.authFlow!.user_code)
    notify.success('验证码已复制')
  })
}
</script>

<template>
  <n-modal :show="props.show" preset="card" title="GitHub 授权" class="auth-modal" @update:show="updateShow" @after-enter="!workshop.authFlow && !workshop.authPending && workshop.startAuth()">
    <div class="auth-intro">
      <n-icon :component="GitBranch" size="32" />
      <p>分享和删除工坊配置需要 GitHub 授权。授权信息仅保存在本机设置中。</p>
    </div>
    <n-alert v-if="workshop.authError" type="error" class="auth-alert">{{ workshop.authError }}</n-alert>
    <n-alert v-else-if="workshop.authComplete" type="success" class="auth-alert">
      授权成功{{ workshop.username ? `：${workshop.username}` : '' }}
    </n-alert>
    <template v-else-if="workshop.authFlow">
      <p class="auth-description">浏览器已打开授权页面，请输入下面的验证码。如果没有自动打开，请手动访问。</p>
      <n-button text type="primary" class="auth-link" @click="api.openUrl(workshop.authFlow.verification_uri)">
        {{ workshop.authFlow.verification_uri }} <n-icon :component="ExternalLink" />
      </n-button>
      <button class="user-code" title="点击复制验证码" @click="copyCode">
        <span>{{ workshop.authFlow.user_code }}</span>
        <n-icon :component="Copy" />
      </button>
      <div class="waiting"><n-spin size="small" />等待授权中…</div>
    </template>
    <div v-else class="waiting"><n-spin size="small" />正在连接 GitHub…</div>
    <template #footer>
      <div class="auth-actions">
        <n-button v-if="!workshop.authComplete" @click="updateShow(false)">取消</n-button>
        <n-button v-if="workshop.authError" type="primary" @click="workshop.startAuth">重试</n-button>
        <n-button v-if="workshop.authComplete" type="primary" @click="updateShow(false)">完成</n-button>
      </div>
    </template>
  </n-modal>
</template>

<style scoped>
.auth-intro { text-align: center; color: var(--muted); }
.auth-intro p { margin: 10px auto 16px; max-width: 340px; font-size: 12px; line-height: 1.6; }
.auth-alert { margin-bottom: 12px; }
.auth-description { color: var(--muted); font-size: 12px; line-height: 1.6; }
.auth-link { max-width: 100%; margin-bottom: 12px; overflow-wrap: anywhere; }
.user-code { display: flex; align-items: center; justify-content: center; width: 100%; gap: 12px; padding: 16px; border: 2px dashed var(--gold-border); border-radius: 8px; background: var(--gold-bg); color: var(--gold); cursor: pointer; }
.user-code span { font-family: Consolas, monospace; font-size: 23px; font-weight: 700; letter-spacing: .16em; }
.waiting { display: flex; align-items: center; justify-content: center; gap: 10px; min-height: 58px; color: var(--muted); font-size: 12px; }
.auth-actions { display: flex; justify-content: flex-end; gap: 8px; }
</style>
