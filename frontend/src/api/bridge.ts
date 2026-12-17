type BackendMode = 'pywebview' | 'http'

let resolvedMode: BackendMode | null = null

function hasPywebviewApi(): boolean {
  return Boolean(window.pywebview?.api)
}

async function resolveMode(): Promise<BackendMode> {
  if (resolvedMode) return resolvedMode
  if (hasPywebviewApi()) {
    resolvedMode = 'pywebview'
    return resolvedMode
  }
  if (location.protocol === 'http:' || location.protocol === 'https:') {
    resolvedMode = 'http'
    return resolvedMode
  }

  for (let attempt = 0; attempt < 30; attempt += 1) {
    await new Promise(resolve => setTimeout(resolve, 200))
    if (hasPywebviewApi()) {
      resolvedMode = 'pywebview'
      return resolvedMode
    }
  }
  throw new Error('后端尚未就绪，请重启应用后重试')
}

export async function callBackend<T>(method: string, ...args: unknown[]): Promise<T> {
  const mode = await resolveMode()

  if (mode === 'http') {
    const response = await fetch('/api/call', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ method, args, kwargs: {} }),
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const payload = await response.json() as { ok: boolean; data?: T; error?: string }
    if (!payload.ok) throw new Error(payload.error || '后端调用失败')
    return payload.data as T
  }

  const api = window.pywebview?.api
  if (!api) throw new Error('pywebview API 不可用')
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const fn = api[method]
    if (typeof fn === 'function') return await fn(...args) as T
    await new Promise(resolve => setTimeout(resolve, 200))
  }
  throw new Error(`后端方法 ${method} 不可用`)
}
