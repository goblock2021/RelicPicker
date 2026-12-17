export type ShopKey = 'normal-old' | 'normal-new' | 'deep-old' | 'deep-new'
export type ThemeName = 'dark' | 'light'
export type EffectVariant = 'normal' | 'cursed-strong' | 'cursed-weak'

export interface SelectedEffect {
  eff_id: number
  name: string
  pool_id: number
  compat_id: string
  variant: EffectVariant
  dlc_only: boolean
  curse_id: number | null
  curse_name: string | null
  shop_valid: boolean
  fav: boolean
}

export interface AvailableEffect {
  id: number
  name: string
  compat_id: string
  variant: EffectVariant
  pool_id: number
  dlc_only: boolean
  is_fav: boolean
}

export interface CurseEffect {
  id: number
  name: string
  compat_id: string
}

export interface RelicMatch {
  relic_id: number
  relic_name: string
  color: number
  pool_count: number
  curse_count: number
  is_complete: boolean
}

export interface AppState {
  shop: ShopKey
  color: number
  selected_relic_id: number | null
  effects: SelectedEffect[]
  favorites: number[]
  matches: RelicMatch[]
  box_count: number
  box_error: string
  status: 'incomplete' | 'error' | 'ready'
  status_message: string
  connected: boolean
  loaded_relics: number
  loaded_effects: number
  loaded_curses: number
  success?: boolean
  message?: string
}

export interface ConnectionResult {
  success: boolean
  message: string
  relics?: number
  effects?: number
  curses?: number
}

export interface BoxEffect {
  eff_id: number
  curse_id: number | null
}

export interface BoxItem {
  id: number
  effects: BoxEffect[]
  shop: ShopKey | 'unknown' | string
  color: number
  added_at: string
  relic_id: number
  relic_name?: string
  effect_names?: string[]
  curse_names?: string[]
  relic_shop?: boolean
  is_illegal?: boolean
  folder_idx: number | null
}

export interface BoxFolder {
  name: string
  added_at: string
  item_ids: number[]
  _idx: number
}

export interface BoxData {
  items: BoxItem[]
  folders: BoxFolder[]
  count: number
  error?: string
}

export interface OperationResult {
  success?: boolean
  ok?: boolean
  message?: string
  error?: string
  [key: string]: unknown
}

export interface FileReadResult {
  ok: boolean
  text?: string
  filename?: string
  error?: string
}

export interface SaveFileResult {
  saved: boolean
  message: string
}

export interface AppSettings {
  theme: ThemeName
  onboarded?: boolean
  github_token_configured: boolean
  [key: string]: unknown
}

export interface UpdateInfo {
  has_update: boolean
  version?: string
  url?: string
}

export interface ApplyPreview {
  success: boolean
  message?: string
  relic_id: number
  relic_name: string
  color: number
  path_nodes: Array<{ table_id: number; item_id?: number; row_index?: number }>
  pool_mods: Array<{
    pool_id: number
    row_index: number
    effect_name: string
    curse_name: string | null
  }>
}

export interface ApplyResult {
  success: boolean
  message: string
}

export interface BatchResult {
  ok: boolean
  name: string
  error?: string
  shop: string
  idx: string
}

export interface WorkshopRelic {
  effects: BoxEffect[]
  shop: string
  color: number
  relic_id: number
  effect_names?: string[]
  curse_names?: string[]
  relic_name?: string
}

export interface WorkshopSubmission {
  id: string
  title: string
  description?: string
  author?: string
  created_at?: string
  relic_count?: number
  relics?: WorkshopRelic[]
}

export interface WorkshopListResult {
  submissions?: WorkshopSubmission[]
  error?: string
  version_ok?: boolean
  app_version?: string
  min_app_version?: string
}

export interface WorkshopResult {
  success?: boolean
  error?: string
  issue_url?: string
}

export interface TokenResult {
  valid: boolean
  username?: string
  error?: string
}

export interface AuthFlow {
  success?: boolean
  error?: string
  device_code: string
  user_code: string
  verification_uri: string
  interval?: number
}

export interface AuthPollResult {
  complete?: boolean
  username?: string
  error?: string
}
