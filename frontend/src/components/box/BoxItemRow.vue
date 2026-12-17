<script setup lang="ts">
import { NButton, NCheckbox, NIcon, NTooltip } from 'naive-ui'
import { LogOut, Share2, Trash2 } from '@lucide/vue'
import type { BoxItem } from '@/api/types'
import RelicSummary from '@/components/common/RelicSummary.vue'

withDefaults(defineProps<{ item: BoxItem; selected: boolean; inFolder?: boolean }>(), { inFolder: false })
const emit = defineEmits<{
  toggle: [id: number]
  load: [item: BoxItem]
  remove: [item: BoxItem]
  share: [item: BoxItem]
  moveOut: [id: number]
}>()
</script>

<template>
  <div class="box-item-row" :class="{ selected }" :data-id="item.id" @click="emit('toggle', item.id)" @dblclick="emit('load', item)">
    <n-checkbox :checked="selected" class="item-check" @click.stop @update:checked="emit('toggle', item.id)" />
    <RelicSummary :relic="item" class="item-summary" />
    <div class="item-actions" @click.stop @dblclick.stop>
      <n-tooltip>
        <template #trigger><n-button quaternary circle size="small" aria-label="分享遗物" @click="emit('share', item)"><template #icon><n-icon :component="Share2" /></template></n-button></template>
        分享到创意工坊
      </n-tooltip>
      <n-tooltip v-if="inFolder">
        <template #trigger><n-button quaternary circle size="small" aria-label="移出文件夹" @click="emit('moveOut', item.id)"><template #icon><n-icon :component="LogOut" /></template></n-button></template>
        移出文件夹
      </n-tooltip>
      <n-tooltip>
        <template #trigger><n-button quaternary circle size="small" class="delete-button" aria-label="删除遗物" @click="emit('remove', item)"><template #icon><n-icon :component="Trash2" /></template></n-button></template>
        删除
      </n-tooltip>
    </div>
  </div>
</template>

<style scoped>
.box-item-row { display: flex; align-items: center; gap: 8px; min-height: 62px; padding: 8px 10px; border: 1px solid transparent; border-radius: 7px; background: var(--card); cursor: grab; transition: border-color .12s, background .12s; }
.box-item-row:hover { border-color: var(--border); background: var(--card-hover); }
.box-item-row.selected { border-color: var(--gold-border); background: var(--gold-bg); }
.box-item-row:active { cursor: grabbing; }
.item-check { flex: 0 0 auto; }
.item-summary { min-width: 0; flex: 1; }
.item-actions { display: flex; flex: 0 0 auto; gap: 1px; opacity: 0; transition: opacity .12s; }
.box-item-row:hover .item-actions, .box-item-row:focus-within .item-actions { opacity: 1; }
.delete-button:hover { color: var(--red); }
</style>
