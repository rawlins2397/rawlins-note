import { app } from 'electron'
import type { AppConfig } from '@shared/types'

/**
 * 开机自启：通过 Electron 官方登录项 API 写入 HKCU Run 注册表。
 * 自启时带上 --hidden 参数，应用只驻留托盘而不弹窗。
 * 开发环境（未打包）不写入系统，只更新配置，避免污染开发机。
 */
export function applyAutoLaunch(config: AppConfig): boolean {
  if (!app.isPackaged) return config.autoLaunch
  const args = config.startHidden ? ['--hidden'] : []
  try {
    app.setLoginItemSettings({
      openAtLogin: config.autoLaunch,
      path: process.execPath,
      args
    })
    return app.getLoginItemSettings({ path: process.execPath, args }).openAtLogin
  } catch {
    return false
  }
}

export function isAutoLaunchEnabled(): boolean {
  if (!app.isPackaged) return true
  try {
    return app.getLoginItemSettings({ path: process.execPath }).openAtLogin
  } catch {
    return false
  }
}