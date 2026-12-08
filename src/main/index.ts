import { app, dialog } from 'electron'
import { IPC } from '@shared/ipc'
import { applyAutoLaunch } from './autoLaunch'
import { getConfig, updateConfig } from './config'
import { emitToRenderer, registerIpc } from './ipc'
import { registerGlobalHotkey, unregisterHotkey } from './shortcut'
import { restoreStore } from './store-manager'
import { createTray, refreshTray } from './tray'
import { createMainWindow, markQuitting, showMainWindow, toggleMainWindow } from './window'

const gotLock = app.requestSingleInstanceLock()

if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    showMainWindow()
    emitToRenderer(IPC.eventOpenRequest)
  })

  app.on('before-quit', () => {
    markQuitting()
    unregisterHotkey()
  })

  // 常驻托盘：关闭所有窗口不退出应用
  app.on('window-all-closed', () => {
    // 保持后台运行，仅可通过托盘「退出」结束
  })

  app.on('activate', () => {
    showMainWindow()
  })

  app.whenReady().then(bootstrap).catch(handleFatal)
}

async function bootstrap(): Promise<void> {
  if (process.platform === 'win32') {
    app.setAppUserModelId('com.rawlins.note')
  }

  const config = getConfig()

  // 恢复上次使用的存储目录；若目录已失效则回到初始化向导
  if (config.storageDir) {
    const restored = await restoreStore(config.storageDir)
    if (!restored) updateConfig({ storageDir: null })
  }

  applyAutoLaunch(getConfig())
  registerIpc()
  createMainWindow()

  createTray({
    show: () => {
      showMainWindow()
      emitToRenderer(IPC.eventOpenRequest)
    },
    quickCreate: () => {
      showMainWindow()
      emitToRenderer(IPC.eventQuickCreate)
    },
    openSettings: () => {
      showMainWindow()
      emitToRenderer(IPC.eventOpenSettings)
    },
    toggleAutoLaunch: () => {
      const current = getConfig()
      updateConfig({ autoLaunch: !current.autoLaunch })
      applyAutoLaunch(getConfig())
      refreshTray()
    },
    getConfig
  })

  const hotkeyOk = registerGlobalHotkey(getConfig().hotkey, toggleMainWindow)
  if (!hotkeyOk) {
    console.warn(`[rawlins-note] 全局快捷键注册失败：${getConfig().hotkey}`)
  }

  const launchedHidden = process.argv.includes('--hidden')
  const needsSetup = !getConfig().storageDir
  if (!launchedHidden || needsSetup) {
    showMainWindow()
  } else {
    console.info('[rawlins-note] 已随系统启动，静默驻留托盘')
  }
}

function handleFatal(error: unknown): void {
  const message = error instanceof Error ? error.stack ?? error.message : String(error)
  console.error('[rawlins-note] 启动失败', message)
  dialog.showErrorBox('Rawlins 便签启动失败', message)
  app.quit()
}