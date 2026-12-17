import type { ShopKey } from '@/api/types'

export const SHOPS: Array<{ key: ShopKey; label: string; short: string }> = [
  { key: 'normal-old', label: '旧版普通', short: '普通' },
  { key: 'normal-new', label: '新版普通', short: '普通' },
  { key: 'deep-old', label: '旧版深夜', short: '深夜' },
  { key: 'deep-new', label: '新版深夜', short: '深夜' },
]

export const COLORS = [
  { value: 0, label: '火燃', short: '火', className: 'fire' },
  { value: 1, label: '水滴', short: '水', className: 'water' },
  { value: 2, label: '光耀', short: '光', className: 'light' },
  { value: 3, label: '幽静', short: '幽', className: 'green' },
]

export function shopName(key: string): string {
  return SHOPS.find(shop => shop.key === key)?.label || key || '未知来源'
}

export function colorName(color: number): string {
  return COLORS.find(item => item.value === color)?.label || '未知'
}

export function isDeepShop(shop: string): boolean {
  return shop === 'deep-old' || shop === 'deep-new'
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error || '未知错误')
}
