<script setup lang="ts">
import { driver } from 'driver.js'
import type { Driver } from 'driver.js'
import 'driver.js/dist/driver.css'
import { useSettingsStore } from '@/stores/settings'

const settings = useSettingsStore()
let instance: Driver | null = null

function start(): void {
  instance?.destroy()
  instance = driver({
    showProgress: true,
    allowClose: true,
    overlayOpacity: 0.45,
    stagePadding: 6,
    stageRadius: 8,
    nextBtnText: '下一步',
    prevBtnText: '上一步',
    doneBtnText: '完成',
    progressText: '{{current}} / {{total}}',
    steps: [
      {
        element: '[data-tour="brand"]',
        popover: {
          title: '欢迎使用 Relic Picker',
          description: '通过选择想要的词条效果，快速筛选并应用遗物到游戏中。',
        },
      },
      {
        element: '[data-tour="filters"]',
        popover: {
          title: '选择购买选项与颜色',
          description: '普通和深夜各有新旧两个版本。描述中带“游戏版本 1.02”的为旧版，下方可选择遗物颜色。',
        },
      },
      {
        element: '[data-tour="effects"]',
        popover: {
          title: '添加想要的效果',
          description: '最多添加三个词条。点击星标收藏词条；深夜强效还需要选择对应诅咒。',
        },
      },
      {
        element: '[data-tour="matches"]',
        popover: {
          title: '浏览匹配遗物',
          description: '所有符合当前词条的遗物会显示在这里，点击即可选中。',
        },
      },
      {
        element: '[data-tour="actions"]',
        popover: {
          title: '随机、保存或应用',
          description: '随机生成一个遗物，将当前配置加入遗物盒，或确认预览后应用到游戏。',
        },
      },
      {
        element: '[data-tour="box-nav"]',
        popover: {
          title: '遗物盒与创意工坊',
          description: '遗物盒支持文件夹、搜索、导入导出和批量应用，也可以从创意工坊获取或分享配置。',
        },
      },
    ],
    onDestroyed: () => { void settings.markOnboarded().catch(() => undefined) },
  })
  instance.drive()
}

function refresh(): void {
  instance?.refresh()
}

defineExpose({ start, refresh })
</script>

<template><span /></template>
