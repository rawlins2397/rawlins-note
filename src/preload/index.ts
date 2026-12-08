import { contextBridge, ipcRenderer } from 'electron'
import { IPC } from '@shared/ipc'
import type { AppConfig, CategoryInput, NoteColor, NoteUpdate, RawlinsApi, StorageInfo } from '@shared/types'

const api: RawlinsApi = {
  platform: process.platform,
  version: () => ipcRenderer.invoke(IPC.appVersion) as Promise<string>,

  config: {
    get: () => ipcRenderer.invoke(IPC.configGet) as Promise<AppConfig>,
    patch: (patch: Partial<AppConfig>) => ipcRenderer.invoke(IPC.configPatch, patch)
  },

  storage: {
    info: () => ipcRenderer.invoke(IPC.storageInfo) as Promise<StorageInfo>,
    defaultPath: () => ipcRenderer.invoke(IPC.storageDefaultPath) as Promise<string>,
    choose: () => ipcRenderer.invoke(IPC.storageChoose) as Promise<StorageInfo | null>,
    pickDirectory: (defaultPath?: string) =>
      ipcRenderer.invoke(IPC.storagePick, defaultPath) as Promise<string | null>,
    setup: (dir: string) => ipcRenderer.invoke(IPC.storageSetup, dir) as Promise<StorageInfo>,
    open: () => ipcRenderer.invoke(IPC.storageOpen) as Promise<boolean>
  },

  notes: {
    list: () => ipcRenderer.invoke(IPC.notesList),
    create: (input = {}) => ipcRenderer.invoke(IPC.notesCreate, input),
    update: (id: string, patch: NoteUpdate) => ipcRenderer.invoke(IPC.notesUpdate, id, patch),
    remove: (id: string) => ipcRenderer.invoke(IPC.notesRemove, id)
  },

  categories: {
    list: () => ipcRenderer.invoke(IPC.categoriesList),
    create: (input: CategoryInput) => ipcRenderer.invoke(IPC.categoriesCreate, input),
    rename: (id: string, name: string) => ipcRenderer.invoke(IPC.categoriesRename, id, name),
    setColor: (id: string, color: NoteColor) => ipcRenderer.invoke(IPC.categoriesSetColor, id, color),
    remove: (id: string) => ipcRenderer.invoke(IPC.categoriesRemove, id)
  },

  window: {
    minimize: () => ipcRenderer.send(IPC.windowMinimize),
    hide: () => ipcRenderer.send(IPC.windowHide),
    quit: () => ipcRenderer.send(IPC.windowQuit)
  },

  openExternal: (url: string) => ipcRenderer.invoke(IPC.appOpenExternal, url) as Promise<boolean>,

  onQuickCreate: (callback: () => void) => subscribe(IPC.eventQuickCreate, callback),
  onOpenRequest: (callback: () => void) => subscribe(IPC.eventOpenRequest, callback),
  onOpenSettings: (callback: () => void) => subscribe(IPC.eventOpenSettings, callback)
}

function subscribe(channel: string, callback: () => void): () => void {
  const listener = (): void => callback()
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.removeListener(channel, listener)
}

contextBridge.exposeInMainWorld('api', api)