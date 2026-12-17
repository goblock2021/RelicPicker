import type { DialogApi, MessageApi } from 'naive-ui'
import { errorMessage } from '@/constants'

let messageApi: MessageApi | null = null
let dialogApi: DialogApi | null = null

export function installFeedback(message: MessageApi, dialog: DialogApi): void {
  messageApi = message
  dialogApi = dialog
}

export const notify = {
  success(message: string) { messageApi?.success(message) },
  error(message: string) { messageApi?.error(message, { duration: 4500 }) },
  info(message: string) { messageApi?.info(message) },
  warning(message: string) { messageApi?.warning(message) },
}

export function confirmDialog(options: {
  title: string
  content: string
  positiveText?: string
  negativeText?: string
  onPositiveClick: () => void | Promise<void>
}): void {
  dialogApi?.warning({
    title: options.title,
    content: options.content,
    positiveText: options.positiveText || '确定',
    negativeText: options.negativeText || '取消',
    onPositiveClick: options.onPositiveClick,
  })
}

export async function perform<T>(action: () => Promise<T>, successMessage?: string): Promise<T | undefined> {
  try {
    const result = await action()
    if (successMessage) notify.success(successMessage)
    return result
  } catch (error) {
    notify.error(errorMessage(error))
    return undefined
  }
}
