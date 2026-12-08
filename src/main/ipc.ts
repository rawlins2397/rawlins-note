import { app, dialog, ipcMain, shell } from 'electron'
import type { AppConfig, CategoryInput, ConfigPatchResult, NoteColor, NoteUpdate, StorageInfo } from '@shared/types'
import { IPC } from '@shared/ipc'
import { applyAutoLaunch } from './autoLaunch'
import { defaultStorageDir, getConfig, updateConfig } from './config'
import { getStore, hasStore, openStore } from './store-manager'
import { refreshTray } from './tray'
import { getMainWindow, hideMainWindow, markQuitting, suppressBlurHide, toggleMainWindow } from './window'
import { registerGlobalHotkey } from './shortcut'

/** 主进程向渲染进程推送事件（窗口未加载完成时排队） */
export function emitToRenderer(channel: string): void {
  const win = getMainWindow()
  if (!win) return
  const contents = win.webContents
  if (contents.isLoading()) {
    contents.once('did-finish-load', () => contents.send(channel))
  } else {
    contents.send(channel)
  }
}

function emptyStorageInfo(): StorageInfo {
  return { dir: null, noteCount: 0, categoryCount: 0, sizeBytes: 0, configured: false }
}

/** 弹出目录选择框（临时关闭失焦自动隐藏，避免选目录时窗口消失） */
async function pickDirectory(defaultPath: string): Promise<string | null> {
  const options: Electron.OpenDialogOptions = {
    title: '选择便签存储目录',
    buttonLabel: '使用此文件夹',
    defaultPath,
    properties: ['openDirectory', 'createDirectory']
  }
  const parent = getMainWindow()
  suppressBlurHide(true)
  try {
    const result = parent
      ? await dialog.showOpenDialog(parent, options)
      : await dialog.showOpenDialog(options)
    if (result.canceled) return null
    return result.filePaths[0] ?? null
  } finally {
    suppressBlurHide(false)
  }
}

export function registerIpc(): void {
  // ------------------------------------------------------------ 应用与配置
  ipcMain.handle(IPC.appVersion, () => app.getVersion())

  ipcMain.handle(IPC.appOpenExternal, async (_event, url: string): Promise<boolean> => {
    if (!/^https?:\/\//i.test(url)) return false
    await shell.openExternal(url)
    return true
  })

  ipcMain.handle(IPC.configGet, () => getConfig())

  ipcMain.handle(IPC.configPatch, (_event, patch: Partial<AppConfig>): ConfigPatchResult => {
    const before = getConfig()
    const next = updateConfig(patch ?? {})
    let hotkeyRegistered = true

    if (patch?.hotkey !== undefined && patch.hotkey.trim() !== before.hotkey) {
      hotkeyRegistered = registerGlobalHotkey(next.hotkey, toggleMainWindow)
      if (!hotkeyRegistered) {
        // 组合键被占用：回滚，保留原来可用的快捷键
        updateConfig({ hotkey: before.hotkey })
      }
    }

    if (patch?.autoLaunch !== undefined || patch?.startHidden !== undefined) {
      applyAutoLaunch(getConfig())
    }

    refreshTray()
    return { config: getConfig(), hotkeyRegistered }
  })

  // ------------------------------------------------------------ 存储目录
  ipcMain.handle(IPC.storageInfo, async (): Promise<StorageInfo> => {
    if (!hasStore()) return emptyStorageInfo()
    return getStore().info()
  })

  ipcMain.handle(IPC.storageDefaultPath, () => defaultStorageDir())

  ipcMain.handle(IPC.storageSetup, async (_event, dir: string): Promise<StorageInfo> => {
    const target = dir?.trim() ? dir : defaultStorageDir()
    const store = await openStore(target)
    refreshTray()
    const info = await store.info()
    applyAutoLaunch(getConfig())
    return info
  })

  ipcMain.handle(IPC.storagePick, async (_event, defaultPath?: string): Promise<string | null> => {
    return pickDirectory(defaultPath ?? getConfig().storageDir ?? defaultStorageDir())
  })

  ipcMain.handle(IPC.storageChoose, async (): Promise<StorageInfo | null> => {
    const picked = await pickDirectory(getConfig().storageDir ?? defaultStorageDir())
    if (!picked) return null
    const store = await openStore(picked)
    refreshTray()
    return await store.info()
  })

  ipcMain.handle(IPC.storageOpen, async (): Promise<boolean> => {
    const dir = getConfig().storageDir
    if (!dir) return false
    const error = await shell.openPath(dir)
    return !error
  })

  // ------------------------------------------------------------ 便签
  ipcMain.handle(IPC.notesList, () => getStore().list())

  ipcMain.handle(IPC.notesCreate, (_event, input?: Partial<NoteUpdate>) => getStore().create(input ?? {}))

  ipcMain.handle(IPC.notesUpdate, (_event, id: string, patch: NoteUpdate) => getStore().update(id, patch))

  ipcMain.handle(IPC.notesRemove, async (_event, id: string) => {
    await getStore().remove(id)
  })

  // ------------------------------------------------------------ 分类
  ipcMain.handle(IPC.categoriesList, () => getStore().listCategories())

  ipcMain.handle(IPC.categoriesCreate, (_event, input: CategoryInput) =>
    getStore().createCategory(input.name, input.color)
  )

  ipcMain.handle(IPC.categoriesRename, (_event, id: string, name: string) =>
    getStore().renameCategory(id, name)
  )

  ipcMain.handle(IPC.categoriesSetColor, (_event, id: string, color: NoteColor) =>
    getStore().setCategoryColor(id, color)
  )

  ipcMain.handle(IPC.categoriesRemove, (_event, id: string) => getStore().removeCategory(id))

  // ------------------------------------------------------------ 窗口
  ipcMain.on(IPC.windowMinimize, () => getMainWindow()?.minimize())
  ipcMain.on(IPC.windowHide, () => hideMainWindow())
  ipcMain.on(IPC.windowQuit, () => {
    markQuitting()
    app.quit()
  })
}