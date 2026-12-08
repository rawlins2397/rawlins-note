import { setStorageDir } from './config'
import { NoteStore } from './store'

let store: NoteStore | null = null

export function getStore(): NoteStore {
  if (!store) throw new Error('尚未选择存储目录，请先完成初始化')
  return store
}

export function hasStore(): boolean {
  return store !== null
}

/**
 * 打开（或切换）存储目录。
 * @param persist 是否写回配置；启动时配置已包含路径可传 false
 */
export async function openStore(dir: string, persist = true): Promise<NoteStore> {
  const next = new NoteStore(dir)
  await next.init()
  store = next
  if (persist) setStorageDir(next.dir)
  return next
}

/** 启动时恢复存储目录，失败（目录不存在/无权限）返回 false */
export async function restoreStore(dir: string): Promise<boolean> {
  try {
    await openStore(dir, false)
    return true
  } catch (error) {
    console.error('[rawlins-note] 无法打开存储目录', dir, error)
    return false
  }
}