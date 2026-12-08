import { BrowserWindow, app, screen } from 'electron'
import path from 'node:path'
import { getConfig, updateConfig } from './config'
import { resourcePath } from './assets'
import type { WindowBounds } from '@shared/types'

let mainWindow: BrowserWindow | null = null
let quitting = false
let blurSuppressed = false
let boundsTimer: NodeJS.Timeout | null = null

export function markQuitting(): void {
  quitting = true
}

export function isQuitting(): boolean {
  return quitting
}

export function suppressBlurHide(value: boolean): void {
  blurSuppressed = value
}

export function getMainWindow(): BrowserWindow | null {
  return mainWindow && !mainWindow.isDestroyed() ? mainWindow : null
}

function safeBounds(bounds: WindowBounds): WindowBounds {
  const { width, height } = bounds
  const displays = screen.getAllDisplays()
  const fallback = screen.getPrimaryDisplay().workArea
  const x = bounds.x ?? Math.round(fallback.x + (fallback.width - width) / 2)
  const y = bounds.y ?? Math.round(fallback.y + (fallback.height - height) / 2)

  const visible = displays.some((display) => {
    const area = display.workArea
    return (
      x < area.x + area.width - 80 &&
      x + width > area.x + 80 &&
      y < area.y + area.height - 40 &&
      y + height > area.y
    )
  })

  if (visible) return { ...bounds, x, y }
  return {
    width,
    height,
    x: Math.round(fallback.x + (fallback.width - width) / 2),
    y: Math.round(fallback.y + (fallback.height - height) / 2)
  }
}

export function createMainWindow(): BrowserWindow {
  const config = getConfig()
  const bounds = safeBounds(config.windowBounds ?? { width: 1160, height: 760 })

  mainWindow = new BrowserWindow({
    ...bounds,
    minWidth: 920,
    minHeight: 600,
    show: false,
    frame: false,
    roundedCorners: true,
    backgroundColor: '#f5f6fa',
    title: 'Rawlins 便签',
    icon: resourcePath('icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false
    }
  })

  mainWindow.setMenuBarVisibility(false)
  mainWindow.setMenu(null)

  if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
    void mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    void mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'))
  }

  mainWindow.on('close', (event) => {
    if (!quitting) {
      event.preventDefault()
      mainWindow?.hide()
    }
  })

  mainWindow.on('blur', () => {
    if (!getConfig().hideOnBlur || blurSuppressed || quitting) return
    const win = getMainWindow()
    if (win && !win.webContents.isDevToolsOpened()) win.hide()
  })


  // 记住窗口大小与位置（防抖 500ms）
  const persistBounds = (): void => {
    if (boundsTimer) clearTimeout(boundsTimer)
    boundsTimer = setTimeout(() => {
      const win = getMainWindow()
      if (!win || win.isMaximized() || win.isMinimized() || win.isFullScreen()) return
      updateConfig({ windowBounds: win.getNormalBounds() })
    }, 500)
  }
  mainWindow.on('resize', persistBounds)
  mainWindow.on('move', persistBounds)

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  return mainWindow
}

export function showMainWindow(): void {
  const win = getMainWindow() ?? createMainWindow()
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
}

export function hideMainWindow(): void {
  getMainWindow()?.hide()
}

export function toggleMainWindow(): void {
  const win = getMainWindow()
  if (!win) {
    showMainWindow()
    return
  }
  if (win.isVisible() && win.isFocused()) {
    win.hide()
  } else {
    showMainWindow()
  }
}
