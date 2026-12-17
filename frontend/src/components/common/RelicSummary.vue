<script setup lang="ts">
import { NTag } from 'naive-ui'
import type { BoxItem, WorkshopRelic } from '@/api/types'
import { shopName } from '@/constants'

defineProps<{ relic: BoxItem | WorkshopRelic; compact?: boolean }>()
</script>

<template>
  <div class="relic-summary" :class="{ compact }">
    <div class="relic-heading">
      <span class="color-dot" :class="`color-${relic.color >= 0 ? relic.color : 2}`" />
      <n-tag size="small" :bordered="false">{{ shopName(relic.shop) }}</n-tag>
      <span class="relic-name">
        <template v-if="relic.relic_id">[{{ relic.relic_id }}] {{ relic.relic_name || '未知遗物' }}</template>
        <template v-else>未指定遗物</template>
      </span>
      <n-tag v-if="'relic_shop' in relic && relic.relic_shop === false" size="small" type="error" :bordered="false">非卖</n-tag>
      <n-tag v-if="'is_illegal' in relic && relic.is_illegal" size="small" type="error">非法</n-tag>
    </div>
    <div class="relic-effects">
      <div v-for="(name, index) in relic.effect_names || []" :key="`${name}-${index}`" class="effect-line">{{ name }}</div>
      <div v-if="!relic.effect_names?.length" class="faint">（无效果）</div>
      <div v-for="(name, index) in relic.curse_names || []" :key="`${name}-${index}`" class="curse-line">诅咒：{{ name }}</div>
    </div>
  </div>
</template>

<style scoped>
.relic-summary { min-width: 0; }
.relic-heading { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.relic-name { min-width: 0; flex: 1; color: var(--gold); font-size: 12px; font-weight: 600; }
.relic-effects { margin-top: 5px; color: var(--text); font-size: 11px; line-height: 1.55; }
.effect-line { overflow-wrap: anywhere; }
.curse-line { color: var(--red); }
.compact .relic-effects { font-size: 10px; }
.compact .relic-name { font-size: 11px; }
</style>
