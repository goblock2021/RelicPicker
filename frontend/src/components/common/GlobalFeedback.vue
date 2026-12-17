<script setup lang="ts">
import { onMounted } from 'vue'
import { useDialog, useMessage } from 'naive-ui'
import { installFeedback } from '@/composables/useFeedback'

const message = useMessage()
const dialog = useDialog()
onMounted(() => installFeedback(message, dialog))
</script>

<template><span class="feedback-host" /></template>
