import { app } from 'electron'
import path from 'node:path'

/** 开发环境读取项目 resources，打包后读取 <resources> 目录 */
export function resourcePath(name: string): string {
  const base = app.isPackaged ? process.resourcesPath : path.join(app.getAppPath(), 'resources')
  return path.join(base, name)
}