<script setup lang="ts">
import { NButton, NIcon, NImage, NModal } from 'naive-ui'
import { ExternalLink, Play } from '@lucide/vue'
import { api } from '@/api'
import createImage from '@/assets/screenshots/create.png'
import rowImage from '@/assets/screenshots/row.png'
import okImage from '@/assets/screenshots/ok.png'

defineProps<{ show: boolean }>()
const emit = defineEmits<{
  'update:show': [value: boolean]
  'start-tour': []
}>()

function openSmithbox(): void {
  void api.openUrl('https://github.com/vawser/Smithbox/releases/latest')
}
</script>

<template>
  <n-modal :show="show" preset="card" title="如何连接 Smithbox" class="help-modal" :close-on-esc="false" @update:show="emit('update:show', $event)">
    <div class="help-intro">
      Relic Picker 需要 Smithbox 2.2.4 或更新版本，并启用 Param Editor。
      <n-button text type="primary" @click="openSmithbox">
        下载 Smithbox <n-icon :component="ExternalLink" />
      </n-button>
    </div>

    <div class="help-step">
      <div class="step-number">1</div>
      <div class="step-content">
        <h3>创建 Smithbox 项目</h3>
        <p>运行 Smithbox.exe，按照下图创建项目。项目名称和项目路径不能包含中文。</p>
        <n-image :src="createImage" width="100%" lazy />
      </div>
    </div>
    <div class="help-step">
      <div class="step-number">2</div>
      <div class="step-content">
        <h3>跳过文本导入</h3>
        <p>项目创建后，Smithbox 会询问是否导入文本，点击 <strong>Cancel</strong> 跳过即可。</p>
        <n-image :src="rowImage" width="100%" lazy />
      </div>
    </div>
    <div class="help-step">
      <div class="step-number">3</div>
      <div class="step-content">
        <h3>保持 Param Editor 可用</h3>
        <p>看到下面的界面说明 Smithbox 已就绪。启动游戏，再返回 Relic Picker 点击重试连接。</p>
        <n-image :src="okImage" width="100%" lazy />
      </div>
    </div>

    <template #footer>
      <div class="help-footer">
        <n-button @click="emit('start-tour')">
          <template #icon><n-icon :component="Play" /></template>
          开始界面引导
        </n-button>
        <n-button type="primary" @click="emit('update:show', false)">我知道了</n-button>
      </div>
    </template>
  </n-modal>
</template>

<style scoped>
.help-intro { margin-bottom: 20px; color: var(--muted); font-size: 12px; line-height: 1.7; }
.help-intro .n-button { margin-left: 6px; }
.help-step { display: flex; gap: 14px; margin: 20px 0; }
.step-number { display: grid; place-items: center; flex: 0 0 28px; height: 28px; border: 1px solid var(--gold-border); border-radius: 50%; background: var(--gold-bg); color: var(--gold); font-size: 12px; font-weight: 700; }
.step-content { min-width: 0; flex: 1; }
.step-content h3 { margin: 3px 0 6px; font-size: 14px; }
.step-content p { margin: 0 0 10px; color: var(--muted); font-size: 12px; line-height: 1.6; }
.step-content :deep(.n-image) { display: block; width: 100%; overflow: hidden; border: 1px solid var(--border); border-radius: 7px; background: var(--bg); cursor: zoom-in; }
.step-content :deep(img) { width: 100%; max-height: 260px; object-fit: contain; }
.help-footer { display: flex; justify-content: space-between; gap: 10px; }
</style>
