<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import draggable from 'vuedraggable'
import {
  NAlert, NButton, NCard, NEmpty, NIcon, NInput, NModal, NSpin, NTag, NTooltip,
} from 'naive-ui'
import {
  CheckSquare, ChevronDown, Clipboard, Copy, FileText, Folder,
  FolderPlus, Import, Pencil, Play, Save, Search, Share2, Trash2, Upload, X,
} from '@lucide/vue'
import { api } from '@/api'
import type { BoxItem } from '@/api/types'
import { errorMessage } from '@/constants'
import { copyText } from '@/composables/useClipboard'
import { confirmDialog, notify, perform } from '@/composables/useFeedback'
import { useBoxStore } from '@/stores/box'
import { useSessionStore } from '@/stores/session'
import type { ShareSource } from '@/stores/workshop'
import BoxItemRow from '@/components/box/BoxItemRow.vue'
import BatchApplyModal from '@/components/box/BatchApplyModal.vue'
import ShareModal from '@/components/workshop/ShareModal.vue'

const router = useRouter()
const box = useBoxStore()
const session = useSessionStore()
const query = ref('')
const collapsed = ref<number[]>([])
const rootList = ref<BoxItem[]>([])
const folderLists = ref<BoxItem[][]>([])
const folderModalOpen = ref(false)
const folderModalMode = ref<'create' | 'rename'>('create')
const folderName = ref('')
const folderIndex = ref<number | null>(null)
const folderSaving = ref(false)
const importOpen = ref(false)
const importing = ref(false)
const exportOpen = ref(false)
const exportLoading = ref(false)
const exportText = ref('')
const batchOpen = ref(false)
const batchIds = ref<number[]>([])
const shareOpen = ref(false)
const shareSource = ref<ShareSource | null>(null)
const shareTitle = ref('')

const hasVisibleItems = computed(() => rootList.value.length > 0 || folderLists.value.some(list => list.length > 0))

function matches(item: BoxItem, needle: string): boolean {
  const text = [...(item.effect_names || []), ...(item.curse_names || []), item.relic_name || '', String(item.relic_id || '')].join(' ').toLocaleLowerCase()
  return text.includes(needle)
}

function rebuildLists(): void {
  const needle = query.value.trim().toLocaleLowerCase()
  folderLists.value = box.folders.map(folder => {
    const items = folder.item_ids.map(id => box.itemById.get(id)).filter((item): item is BoxItem => Boolean(item))
    if (needle && folder.name.toLocaleLowerCase().includes(needle)) return items
    return needle ? items.filter(item => matches(item, needle)) : items
  })
  rootList.value = box.items.filter(item => item.folder_idx === null && (!needle || matches(item, needle)))
}

interface DragAddEvent { item: HTMLElement; newIndex: number }

async function onDragAdd(event: DragAddEvent, targetFolder: number | null): Promise<void> {
  const id = Number(event.item.dataset.id)
  if (!Number.isFinite(id)) return
  await perform(() => box.moveToFolder(id, targetFolder), targetFolder === null ? '已移出文件夹' : '已移动')
}

async function loadItem(item: BoxItem): Promise<void> {
  if (!session.connected) {
    notify.warning('本地数据未就绪，暂时无法加载遗物配置')
    return
  }
  try {
    await session.loadBoxItem(item)
    box.clearSelection()
    notify.success('已加载配置')
    await router.push({ name: 'builder' })
  } catch (error) {
    notify.error(errorMessage(error))
  }
}

function removeItem(item: BoxItem): void {
  confirmDialog({
    title: '删除遗物',
    content: `确定删除「${item.effect_names?.join(' / ') || item.relic_name || item.id}」吗？`,
    positiveText: '删除',
    onPositiveClick: () => perform(() => box.remove(item.id), '已删除'),
  })
}

function openFolderModal(mode: 'create' | 'rename', index: number | null = null): void {
  folderModalMode.value = mode
  folderIndex.value = index
  folderName.value = mode === 'rename' && index !== null ? box.folders[index]?.name || '' : ''
  folderModalOpen.value = true
}

async function saveFolder(): Promise<void> {
  if (!folderName.value.trim()) {
    notify.warning('请输入文件夹名称')
    return
  }
  folderSaving.value = true
  try {
    if (folderModalMode.value === 'create') await box.createFolder(folderName.value.trim())
    else if (folderIndex.value !== null) await box.renameFolder(folderIndex.value, folderName.value.trim())
    folderModalOpen.value = false
    notify.success(folderModalMode.value === 'create' ? '已创建文件夹' : '已重命名')
  } catch (error) {
    notify.error(errorMessage(error))
  } finally {
    folderSaving.value = false
  }
}

function deleteFolder(index: number): void {
  const folder = box.folders[index]
  if (!folder) return
  confirmDialog({
    title: '删除文件夹',
    content: `确定删除「${folder.name}」吗？其中 ${folder.item_ids.length} 个遗物将回到未分组。`,
    positiveText: '删除',
    onPositiveClick: () => perform(() => box.deleteFolder(index), '已删除文件夹'),
  })
}

async function importFromFile(): Promise<void> {
  importing.value = true
  try {
    const file = await api.openBoxFile()
    if (!file.ok) {
      if (file.error) notify.error(file.error)
      return
    }
    const message = await box.importText(file.text || '')
    importOpen.value = false
    notify.success(message)
  } catch (error) {
    notify.error(errorMessage(error))
  } finally {
    importing.value = false
  }
}

async function importFromClipboard(): Promise<void> {
  importing.value = true
  try {
    const file = await api.readClipboard()
    if (!file.ok) throw new Error(file.error || '剪贴板读取失败')
    const message = await box.importText(file.text || '')
    importOpen.value = false
    notify.success(message)
  } catch (error) {
    notify.error(errorMessage(error))
  } finally {
    importing.value = false
  }
}

async function openExport(): Promise<void> {
  exportOpen.value = true
  exportLoading.value = true
  exportText.value = ''
  try {
    exportText.value = await box.exportText()
  } catch (error) {
    exportOpen.value = false
    notify.error(errorMessage(error))
  } finally {
    exportLoading.value = false
  }
}

async function copyExport(): Promise<void> {
  await perform(async () => {
    await copyText(exportText.value)
    notify.success('已复制到剪贴板')
  })
}

async function saveExport(): Promise<void> {
  const result = await perform(() => api.saveBoxToFile(exportText.value))
  if (result) {
    notify.success(result.message)
    if (result.saved) exportOpen.value = false
  }
}

function openBatch(ids?: number[]): void {
  if (!session.connected) {
    notify.warning('本地数据未就绪，暂时无法批量应用')
    return
  }
  const target = ids || (box.selectedIds.length ? [...box.selectedIds] : box.items.map(item => item.id))
  if (!target.length) {
    notify.warning('没有可应用的条目')
    return
  }
  batchIds.value = target
  batchOpen.value = true
}

function deleteSelected(): void {
  if (!box.selectedIds.length) {
    notify.warning('请先选择要删除的条目')
    return
  }
  confirmDialog({
    title: '删除选中条目',
    content: `确定删除选中的 ${box.selectedIds.length} 个遗物吗？`,
    positiveText: '删除',
    onPositiveClick: async () => {
      const count = await box.deleteSelected()
      notify.success(`已删除 ${count} 个`)
    },
  })
}

function openShare(source: ShareSource, title = ''): void {
  shareSource.value = source
  shareTitle.value = title
  shareOpen.value = true
}

function onKeydown(event: KeyboardEvent): void {
  if ((event.ctrlKey || event.metaKey) && event.key.toLocaleLowerCase() === 'a') {
    event.preventDefault()
    box.selectAll()
  }
}

watch(() => [box.items, box.folders, query.value], rebuildLists, { deep: true, immediate: true })
onMounted(() => {
  void box.ensureLoaded().catch(error => notify.error(errorMessage(error)))
  window.addEventListener('keydown', onKeydown)
})
onUnmounted(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div class="page box-page">
    <div class="page-heading">
      <div>
        <h1>遗物盒 <span class="heading-count">{{ box.count }}</span></h1>
        <p>双击加载配置，单击选择，拖动条目可调整文件夹。</p>
      </div>
      <div class="page-actions">
        <n-button @click="openFolderModal('create')"><template #icon><n-icon :component="FolderPlus" /></template>新建文件夹</n-button>
        <n-button @click="importOpen = true"><template #icon><n-icon :component="Import" /></template>导入</n-button>
        <n-button @click="openExport"><template #icon><n-icon :component="Upload" /></template>导出</n-button>
        <n-tooltip>
          <template #trigger><n-button type="primary" @click="openBatch()"><template #icon><n-icon :component="Play" /></template>批量应用</n-button></template>
          请先启动游戏。点击后立即应用第一件遗物。
        </n-tooltip>
      </div>
    </div>

    <div class="box-toolbar">
      <n-input v-model:value="query" clearable placeholder="搜索遗物、效果或 ID" class="box-search">
        <template #prefix><n-icon :component="Search" /></template>
      </n-input>
      <n-button quaternary @click="box.selectAll"><template #icon><n-icon :component="CheckSquare" /></template>全选</n-button>
      <n-button quaternary :disabled="!box.selectedIds.length" @click="box.clearSelection"><template #icon><n-icon :component="X" /></template>取消选择</n-button>
      <n-button quaternary type="error" :disabled="!box.selectedIds.length" @click="deleteSelected"><template #icon><n-icon :component="Trash2" /></template>删除选中</n-button>
    </div>
    <div v-if="box.selectedIds.length" class="selection-info">已选择 {{ box.selectedIds.length }} 项，导出和批量应用将只处理选中项。</div>

    <n-alert v-if="box.error" type="error" class="box-alert">{{ box.error }}</n-alert>
    <n-spin :show="box.loading && !box.initialized">
      <div class="box-content">
        <section v-for="(folder, index) in box.folders" :key="`${folder._idx}-${folder.name}`" class="folder-section">
          <div class="folder-header" @click="collapsed = collapsed.includes(index) ? collapsed.filter(value => value !== index) : [...collapsed, index]">
            <n-icon :component="ChevronDown" class="folder-caret" :class="{ collapsed: collapsed.includes(index) }" />
            <n-icon :component="Folder" class="folder-icon" />
            <strong>{{ folder.name }}</strong>
            <n-tag size="small" :bordered="false">{{ folder.item_ids.length }}</n-tag>
            <span class="flex-spacer" />
            <div class="folder-actions" @click.stop>
              <n-tooltip><template #trigger><n-button quaternary circle size="small" @click="openFolderModal('rename', index)"><template #icon><n-icon :component="Pencil" /></template></n-button></template>重命名</n-tooltip>
              <n-tooltip><template #trigger><n-button quaternary circle size="small" :disabled="!folder.item_ids.length" @click="openBatch([...folder.item_ids])"><template #icon><n-icon :component="Play" /></template></n-button></template>批量应用此文件夹，需先启动游戏</n-tooltip>
              <n-tooltip><template #trigger><n-button quaternary circle size="small" @click="openShare({ type: 'folder', index }, folder.name)"><template #icon><n-icon :component="Share2" /></template></n-button></template>分享到工坊</n-tooltip>
              <n-tooltip><template #trigger><n-button quaternary circle size="small" @click="deleteFolder(index)"><template #icon><n-icon :component="Trash2" /></template></n-button></template>删除文件夹</n-tooltip>
            </div>
          </div>
          <draggable
            v-show="!collapsed.includes(index)"
            :list="folderLists[index]"
            item-key="id"
            :group="{ name: 'relic-box', pull: true, put: true }"
            :animation="150"
            ghost-class="drag-ghost"
            class="folder-items drop-zone"
            @add="onDragAdd($event, index)"
          >
            <template #item="{ element }">
              <BoxItemRow :item="element" :selected="box.selectedIds.includes(element.id)" in-folder @toggle="box.toggleSelected" @load="loadItem" @remove="removeItem" @share="item => openShare({ type: 'item', id: item.id }, item.effect_names?.join(' / '))" @move-out="id => perform(() => box.moveToFolder(id, null), '已移出文件夹')" />
            </template>
            <template #footer><div v-if="!folderLists[index]?.length" class="empty-folder">拖到这里，或从其他文件夹移入</div></template>
          </draggable>
        </section>

        <section class="folder-section unorganized-section">
          <div class="folder-header static"><n-icon :component="Folder" class="folder-icon" /><strong>未分组</strong><n-tag size="small" :bordered="false">{{ rootList.length }}</n-tag></div>
          <draggable
            :list="rootList"
            item-key="id"
            :group="{ name: 'relic-box', pull: true, put: true }"
            :animation="150"
            ghost-class="drag-ghost"
            class="folder-items drop-zone"
            @add="onDragAdd($event, null)"
          >
            <template #item="{ element }">
              <BoxItemRow :item="element" :selected="box.selectedIds.includes(element.id)" @toggle="box.toggleSelected" @load="loadItem" @remove="removeItem" @share="item => openShare({ type: 'item', id: item.id }, item.effect_names?.join(' / '))" />
            </template>
          </draggable>
        </section>

        <n-card v-if="!hasVisibleItems && !box.folders.length" class="empty-card"><n-empty description="遗物盒是空的，先在配置页添加一个遗物吧" /></n-card>
        <n-card v-else-if="!hasVisibleItems" class="empty-card"><n-empty description="没有匹配的遗物" /></n-card>
      </div>
    </n-spin>
  </div>

  <n-modal v-model:show="folderModalOpen" preset="card" :title="folderModalMode === 'create' ? '新建文件夹' : '重命名文件夹'" class="folder-modal">
    <n-input v-model:value="folderName" maxlength="40" placeholder="文件夹名称" autofocus @keyup.enter="saveFolder" />
    <template #footer><div class="modal-actions"><n-button @click="folderModalOpen = false">取消</n-button><n-button type="primary" :loading="folderSaving" @click="saveFolder">确定</n-button></div></template>
  </n-modal>

  <n-modal v-model:show="importOpen" preset="card" title="导入遗物盒" class="import-modal">
    <n-spin :show="importing">
      <div class="import-options">
        <n-card hoverable class="import-option" @click="importFromFile"><div class="import-option-content"><n-icon :component="FileText" size="24" /><div><strong>打开文件</strong><p>从 .txt 文件导入</p></div></div></n-card>
        <n-card hoverable class="import-option" @click="importFromClipboard"><div class="import-option-content"><n-icon :component="Clipboard" size="24" /><div><strong>从剪贴板读取</strong><p>导入已复制的 RelicBox 文本</p></div></div></n-card>
      </div>
    </n-spin>
  </n-modal>

  <n-modal v-model:show="exportOpen" preset="card" title="导出遗物盒" class="export-modal">
    <n-spin :show="exportLoading">
      <n-input v-model:value="exportText" type="textarea" readonly :rows="14" class="export-text" placeholder="正在生成导出内容…" />
    </n-spin>
    <template #footer><div class="modal-actions"><n-button @click="exportOpen = false">关闭</n-button><n-button :disabled="!exportText" @click="copyExport"><template #icon><n-icon :component="Copy" /></template>复制</n-button><n-button type="primary" :disabled="!exportText" @click="saveExport"><template #icon><n-icon :component="Save" /></template>保存到文件</n-button></div></template>
  </n-modal>

  <BatchApplyModal v-model:show="batchOpen" :items="box.items" :ids="batchIds" />
  <ShareModal v-model:show="shareOpen" :source="shareSource" :default-title="shareTitle" />
</template>

<style scoped>
.box-page { max-width: 940px; }
.heading-count { margin-left: 5px; color: var(--faint); font-size: 13px; font-weight: 400; }
.box-toolbar { display: flex; align-items: center; gap: 5px; margin-bottom: 6px; }
.box-search { max-width: 420px; margin-right: auto; }
.selection-info { margin: 0 0 10px; color: var(--gold); font-size: 11px; }
.box-alert { margin-bottom: 10px; }
.box-content { min-height: 240px; }
.folder-section { margin-bottom: 10px; overflow: hidden; border: 1px solid var(--border); border-radius: 8px; background: var(--card); }
.folder-header { display: flex; align-items: center; gap: 7px; min-height: 42px; padding: 6px 10px; border-bottom: 1px solid var(--border); background: var(--bg); cursor: pointer; user-select: none; }
.folder-header.static { cursor: default; }
.folder-header strong { font-size: 12px; }
.folder-caret { color: var(--faint); transition: transform .15s; }
.folder-caret.collapsed { transform: rotate(-90deg); }
.folder-icon { color: var(--gold); }
.folder-actions { display: flex; gap: 1px; }
.folder-items { display: flex; min-height: 20px; flex-direction: column; gap: 3px; padding: 5px; }
.drop-zone { transition: background .12s; }
.empty-folder { padding: 12px; border: 1px dashed var(--border); border-radius: 6px; color: var(--faint); font-size: 11px; text-align: center; }
.empty-card { margin-top: 20px; }
:deep(.drag-ghost) { opacity: .35; outline: 1px dashed var(--gold); }
.import-options { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.import-option { cursor: pointer; }
.import-option-content { display: flex; align-items: center; gap: 12px; color: var(--gold); }
.import-option-content strong { color: var(--text); font-size: 13px; }
.import-option-content p { margin: 4px 0 0; color: var(--muted); font-size: 11px; }
.export-text { font-family: Consolas, monospace; font-size: 11px; }
.modal-actions { display: flex; justify-content: flex-end; gap: 8px; }
@media (max-width: 800px) {
  .box-toolbar { flex-wrap: wrap; }
  .box-search { width: 100%; max-width: none; flex-basis: 100%; }
  .page-actions { gap: 5px; }
}
</style>
