import { callBackend } from './bridge'
import type {
  AppSettings, AppState, ApplyPreview, ApplyResult, AuthFlow, AuthPollResult,
  AvailableEffect, BatchResult, BoxData, ConnectionResult, CurseEffect, FileReadResult,
  OperationResult, SaveFileResult, TokenResult, UpdateInfo, WorkshopListResult,
  WorkshopResult,
} from './types'

export const api = {
  getState: () => callBackend<AppState>('get_state'),
  reconnect: () => callBackend<ConnectionResult>('reconnect'),
  setShop: (shop: string) => callBackend<AppState>('set_shop', shop),
  setColor: (color: number) => callBackend<AppState>('set_color', color),
  setRelic: (id: number) => callBackend<AppState>('set_relic', id),
  getAvailableEffects: (query = '') => callBackend<AvailableEffect[]>('get_available_effects', query),
  getAvailableCurses: (query = '') => callBackend<CurseEffect[]>('get_available_curses', query),
  addEffect: (id: number) => callBackend<AppState>('add_effect', id),
  removeEffect: (index: number) => callBackend<AppState>('remove_effect', index),
  setCurse: (index: number, id: number) => callBackend<AppState>('set_curse', index, id),
  toggleFavorite: (id: number) => callBackend<AppState>('toggle_favorite', id),
  roll: () => callBackend<AppState>('roll'),
  preview: () => callBackend<ApplyPreview>('preview'),
  apply: () => callBackend<ApplyResult>('apply'),

  getBox: () => callBackend<BoxData>('get_box'),
  addToBox: (folderIndex: number | null = null) => callBackend<AppState>('add_to_box', folderIndex),
  removeFromBox: (id: number) => callBackend<AppState>('remove_from_box', id),
  importBox: (text: string, folderIndex: number | null = null) => callBackend<AppState>('import_box', text, folderIndex),
  exportBox: (ids: number[] | null = null) => callBackend<{ text: string }>('export_box', ids),
  createFolder: (name: string) => callBackend<OperationResult>('create_folder', name),
  renameFolder: (index: number, name: string) => callBackend<OperationResult>('rename_folder', index, name),
  deleteFolder: (index: number) => callBackend<OperationResult>('delete_folder', index),
  moveToFolder: (id: number, index: number) => callBackend<OperationResult>('move_to_folder', id, index),
  removeFromFolder: (id: number) => callBackend<OperationResult>('remove_from_folder', id),
  batchApply: (ids: number[]) => callBackend<{ results?: BatchResult[]; message?: string }>('batch_apply', ids),
  openBoxFile: () => callBackend<FileReadResult>('open_box_file'),
  readClipboard: () => callBackend<FileReadResult>('read_clipboard'),
  saveBoxToFile: (text: string) => callBackend<SaveFileResult>('save_box_to_file', text),

  getSettings: () => callBackend<AppSettings>('get_settings'),
  saveSettings: (settings: Partial<AppSettings>) => callBackend<OperationResult>('save_settings', settings),
  checkUpdate: () => callBackend<UpdateInfo>('check_update'),
  openUrl: (url: string) => callBackend<OperationResult>('open_url', url),

  workshopList: () => callBackend<WorkshopListResult>('workshop_list'),
  workshopRefresh: () => callBackend<WorkshopListResult>('workshop_refresh'),
  workshopShare: (title: string, description: string, ids: number[] | null = null) =>
    callBackend<WorkshopResult>('workshop_share', title, description, ids),
  workshopShareFolder: (index: number, title: string, description: string) =>
    callBackend<WorkshopResult>('workshop_share_folder', index, title, description),
  workshopDelete: (id: string) => callBackend<WorkshopResult>('workshop_delete', id),
  workshopValidateToken: () => callBackend<TokenResult>('workshop_validate_token', ''),
  workshopStartAuth: () => callBackend<AuthFlow>('workshop_start_auth'),
  workshopPollAuth: (deviceCode: string) => callBackend<AuthPollResult>('workshop_poll_auth', deviceCode),
}
