<script setup lang="ts">
import { NButton, NIcon, NModal } from 'naive-ui'
import { Play } from '@lucide/vue'

defineProps<{ show: boolean }>()
const emit = defineEmits<{
  'update:show': [value: boolean]
  'start-tour': []
}>()
</script>

<template>
  <n-modal :show="show" preset="card" title="如何配置和应用遗物" class="help-modal" :close-on-esc="false" @update:show="emit('update:show', $event)">
    <div class="help-step">
      <div class="step-number">1</div>
      <div class="step-content">
        <h3>离线配置遗物</h3>
        <p>本地数据加载完成后，选择商店来源、颜色和最多三个效果。每个深夜强效都需要搭配一个诅咒。选好遗物后，可以预览或保存到遗物盒。</p>
      </div>
    </div>
    <div class="help-step">
      <div class="step-number">2</div>
      <div class="step-content">
        <h3>启动游戏并应用</h3>
        <p>启动游戏，返回 Relic Picker 点击「应用」。核对预览后点击「确认应用」，看到成功提示后，去相应商店购买遗物。</p>
      </div>
    </div>
    <div class="help-step">
      <div class="step-number">3</div>
      <div class="step-content">
        <h3>批量应用时逐件购买</h3>
        <p>保持游戏运行，在遗物盒中勾选多件遗物。点击「批量应用」会立即应用第一件，每次购买后再点击「去游戏购买 → 下一个」。</p>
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
.help-step { display: flex; gap: 14px; margin: 20px 0; }
.step-number { display: grid; place-items: center; flex: 0 0 28px; height: 28px; border: 1px solid var(--gold-border); border-radius: 50%; background: var(--gold-bg); color: var(--gold); font-size: 12px; font-weight: 700; }
.step-content { min-width: 0; flex: 1; }
.step-content h3 { margin: 3px 0 6px; font-size: 14px; }
.step-content p { margin: 0 0 10px; color: var(--muted); font-size: 12px; line-height: 1.6; }
.help-footer { display: flex; justify-content: space-between; gap: 10px; }
</style>
