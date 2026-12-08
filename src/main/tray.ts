import { Menu, Tray, app, nativeImage } from 'electron'
import type { AppConfig } from '@shared/types'
import { resourcePath } from './assets'
import { markQuitting } from './window'

export interface TrayActions {
  show: () => void
  quickCreate: () => void
  openSettings: () => void
  toggleAutoLaunch: () => void
  getConfig: () => AppConfig
}

let tray: Tray | null = null
let actions: TrayActions | null = null

function hotkeyLabel(accelerator: string): string {
  return accelerator
    .replace(/CommandOrControl|CmdOrCtrl/gi, 'Ctrl')
    .replace(/Command/gi, 'Cmd')
    .replace(/\+/g, ' + ')
}

function buildMenu(current: AppConfig): Menu {
  const template: Electron.MenuItemConstructorOptions[] = [
    { label: '显示便签', click: () => actions?.show() },
    { label: '新建便签', click: () => actions?.quickCreate() },
    { type: 'separator' },
    {
      label: `唤醒快捷键：${hotkeyLabel(current.hotkey)}`,
      enabled: false
    },
    { type: 'separator' },
    {
      label: '开机自启',
      type: 'checkbox',
      checked: current.autoLaunch,
      click: () => actions?.toggleAutoLaunch()
    },
    { label: '设置…', click: () => actions?.openSettings() },
    { type: 'separator' },
    {
      label: '退出',
      click: () => {
        markQuitting()
        app.quit()
      }
    }
  ]
  return Menu.buildFromTemplate(template)
}

export function createTray(next: TrayActions): void {
  actions = next
  let icon = nativeImage.createFromPath(resourcePath('tray.png'))
  if (icon.isEmpty()) icon = nativeImage.createFromPath(resourcePath('icon.png'))
  tray = new Tray(icon)
  tray.setToolTip('Rawlins 便签')
  tray.on('click', () => actions?.show())
  tray.on('double-click', () => actions?.show())
  refreshTray()
}

export function refreshTray(): void {
  if (!tray || !actions) return
  const current = actions.getConfig()
  tray.setContextMenu(buildMenu(current))
  tray.setToolTip(`Rawlins 便签 · ${hotkeyLabel(current.hotkey)} 唤醒`)
}

export function destroyTray(): void {
  tray?.destroy()
  tray = null
}