import { app } from 'electron'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import type { AppConfig, ThemeMode, WindowBounds } from '@shared/types'

export const DEFAULT_HOTKEY = 'CommandOrControl+Alt+N'

const DEFAULTS: AppConfig = {
  storageDir: null,
  autoLaunch: true,
  startHidden: true,
  hideOnBlur: false,
  hotkey: DEFAULT_HOTKEY,
  theme: 'light'
}

const THEMES: ThemeMode[] = ['light', 'dark', 'system']

/** 安装器写入的注册表位置（安装时可选择数据存储路径） */
const REG_KEY = 'HKCU\\Software\\RawlinsNote'
const REG_VALUE = 'DataDir'

let cache: AppConfig | null = null

function configFile(): string {
  return path.join(app.getPath('userData'), 'config.json')
}

export function defaultStorageDir(): string {
  return path.join(app.getPath('documents'), 'RawlinsNote')
}

export function ensureDir(dir: string): string {
  const resolved = path.resolve(dir)
  mkdirSync(resolved, { recursive: true })
  return resolved
}

/** 把控制台输出（可能是 GBK 代码页）转成字符串 */
function decodeConsole(buffer: Buffer): string {
  for (const encoding of ['utf-8', 'gbk'] as const) {
    try {
      return new TextDecoder(encoding, { fatal: true }).decode(buffer)
    } catch {
      // 尝试下一种编码
    }
  }
  return buffer.toString('latin1')
}

/**
 * 读取 NSIS 安装向导中选定的存储目录。
 * 未经过安装器（例如开发环境）时返回 null。
 */
export function readInstallerDataDir(): string | null {
  if (process.platform !== 'win32') return null
  try {
    const output = execFileSync('reg', ['query', REG_KEY, '/v', REG_VALUE], {
      windowsHide: true
    })
    const text = decodeConsole(output)
    const match = /DataDir\s+REG_SZ\s+(.+)/.exec(text)
    const value = match?.[1]?.trim().replace(/^"|"$/g, '')
    return value || null
  } catch {
    return null
  }
}

function sanitizeBounds(value: unknown): WindowBounds | undefined {
  if (!value || typeof value !== 'object') return undefined
  const raw = value as Record<string, unknown>
  const width = Number(raw.width)
  const height = Number(raw.height)
  if (!Number.isFinite(width) || !Number.isFinite(height)) return undefined
  const bounds: WindowBounds = {
    width: Math.min(Math.max(Math.round(width), 900), 2000),
    height: Math.min(Math.max(Math.round(height), 600), 1400)
  }
  const x = Number(raw.x)
  const y = Number(raw.y)
  if (Number.isFinite(x) && Number.isFinite(y)) {
    bounds.x = Math.round(x)
    bounds.y = Math.round(y)
  }
  return bounds
}

export function normalizeConfig(input: unknown): AppConfig {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const storageDir =
    typeof raw.storageDir === 'string' && raw.storageDir.trim() ? path.resolve(raw.storageDir) : null
  return {
    storageDir,
    autoLaunch: typeof raw.autoLaunch === 'boolean' ? raw.autoLaunch : DEFAULTS.autoLaunch,
    startHidden: typeof raw.startHidden === 'boolean' ? raw.startHidden : DEFAULTS.startHidden,
    hideOnBlur: typeof raw.hideOnBlur === 'boolean' ? raw.hideOnBlur : DEFAULTS.hideOnBlur,
    hotkey:
      typeof raw.hotkey === 'string' && raw.hotkey.trim() ? raw.hotkey.trim() : DEFAULT_HOTKEY,
    theme: THEMES.includes(raw.theme as ThemeMode) ? (raw.theme as ThemeMode) : DEFAULTS.theme,
    windowBounds: sanitizeBounds(raw.windowBounds)
  }
}

export function saveConfig(config: AppConfig): void {
  const file = configFile()
  mkdirSync(path.dirname(file), { recursive: true })
  const temp = `${file}.tmp`
  writeFileSync(temp, `${JSON.stringify(config, null, 2)}\n`, 'utf8')
  renameSync(temp, file)
}

export function getConfig(): AppConfig {
  if (cache) return cache

  let loaded: unknown = null
  const file = configFile()
  if (existsSync(file)) {
    try {
      loaded = JSON.parse(readFileSync(file, 'utf8'))
    } catch {
      loaded = null
    }
  }

  const config = normalizeConfig(loaded)

  // 首次启动：沿用安装向导中选择的存储目录
  if (!config.storageDir) {
    const installed = readInstallerDataDir()
    if (installed) {
      try {
        config.storageDir = ensureDir(installed)
      } catch {
        config.storageDir = null
      }
    }
  }

  cache = config
  saveConfig(config)
  return config
}

export function updateConfig(patch: Partial<AppConfig>): AppConfig {
  const current = getConfig()
  const next = normalizeConfig({ ...current, ...patch })
  cache = next
  saveConfig(next)
  return next
}

export function setStorageDir(dir: string): AppConfig {
  return updateConfig({ storageDir: ensureDir(dir) })
}