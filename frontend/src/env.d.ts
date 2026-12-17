/// <reference types="vite/client" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<Record<string, never>, Record<string, never>, unknown>
  export default component
}

interface PyWebviewApi {
  [method: string]: ((...args: unknown[]) => Promise<unknown>) | undefined
}

interface Window {
  pywebview?: { api?: PyWebviewApi }
}
