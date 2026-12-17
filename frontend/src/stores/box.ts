import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { api } from '@/api'
import type { BoxFolder, BoxItem } from '@/api/types'
import { useSessionStore } from './session'

export const useBoxStore = defineStore('box', () => {
  const items = ref<BoxItem[]>([])
  const folders = ref<BoxFolder[]>([])
  const count = ref(0)
  const error = ref('')
  const loading = ref(false)
  const initialized = ref(false)
  const selectedIds = ref<number[]>([])

  const itemById = computed(() => new Map(items.value.map(item => [item.id, item])))

  async function refresh(): Promise<void> {
    loading.value = true
    try {
      const result = await api.getBox()
      items.value = result.items || []
      folders.value = result.folders || []
      count.value = result.count || items.value.length
      error.value = result.error || ''
      selectedIds.value = selectedIds.value.filter(id => itemById.value.has(id))
      initialized.value = true
    } finally {
      loading.value = false
    }
  }

  async function ensureLoaded(): Promise<void> {
    if (!initialized.value && !loading.value) await refresh()
  }

  function toggleSelected(id: number): void {
    selectedIds.value = selectedIds.value.includes(id)
      ? selectedIds.value.filter(value => value !== id)
      : [...selectedIds.value, id]
  }

  function selectAll(): void {
    selectedIds.value = items.value.map(item => item.id)
  }

  function clearSelection(): void {
    selectedIds.value = []
  }

  async function remove(id: number): Promise<void> {
    const session = useSessionStore()
    session.applyState(await api.removeFromBox(id))
    selectedIds.value = selectedIds.value.filter(value => value !== id)
    await refresh()
  }

  async function deleteSelected(): Promise<number> {
    const ids = [...selectedIds.value]
    const session = useSessionStore()
    for (const id of ids) session.applyState(await api.removeFromBox(id))
    clearSelection()
    await refresh()
    return ids.length
  }

  async function importText(text: string, folderIndex: number | null = null): Promise<string> {
    const session = useSessionStore()
    const result = await api.importBox(text, folderIndex)
    session.applyState(result)
    await refresh()
    return result.message || '已导入'
  }

  async function createFolder(name: string): Promise<void> {
    const result = await api.createFolder(name)
    if (result.success === false) throw new Error(result.message || '创建文件夹失败')
    await refresh()
  }

  async function renameFolder(index: number, name: string): Promise<void> {
    const result = await api.renameFolder(index, name)
    if (result.success === false) throw new Error(result.message || '重命名失败')
    await refresh()
  }

  async function deleteFolder(index: number): Promise<void> {
    const result = await api.deleteFolder(index)
    if (result.success === false) throw new Error(result.message || '删除文件夹失败')
    await refresh()
  }

  async function moveToFolder(id: number, index: number | null): Promise<void> {
    try {
      const result = index === null ? await api.removeFromFolder(id) : await api.moveToFolder(id, index)
      if (result.success === false) throw new Error(result.message || '移动失败')
    } finally {
      // vuedraggable updates its local list optimistically; always reconcile.
      await refresh()
    }
  }

  async function exportText(): Promise<string> {
    const ids = selectedIds.value.length ? [...selectedIds.value] : null
    const result = await api.exportBox(ids)
    if (!result.text) throw new Error('没有可导出的内容')
    return result.text
  }

  return {
    items, folders, count, error, loading, initialized, selectedIds, itemById,
    refresh, ensureLoaded, toggleSelected, selectAll, clearSelection,
    remove, deleteSelected, importText, createFolder, renameFolder, deleteFolder,
    moveToFolder, exportText,
  }
})
