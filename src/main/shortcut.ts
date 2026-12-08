import { globalShortcut } from 'electron'

let active: string | null = null

/** 注册全局快捷键，返回是否成功（被占用或非法组合时返回 false） */
export function registerGlobalHotkey(accelerator: string, handler: () => void): boolean {
  unregisterHotkey()
  if (!accelerator.trim()) return false
  try {
    const ok = globalShortcut.register(accelerator, handler)
    if (ok) active = accelerator
    return ok
  } catch {
    return false
  }
}

export function unregisterHotkey(): void {
  if (!active) return
  try {
    globalShortcut.unregister(active)
  } catch {
    // ignore
  }
  active = null
}

export function currentHotkey(): string | null {
  return active
}