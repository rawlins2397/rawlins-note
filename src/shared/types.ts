// 主进程 / 预加载 / 渲染进程共享的数据契约

export type ThemeMode = 'light' | 'dark' | 'system'

/** 便签卡片与分类的主题色 */
export type NoteColor = 'default' | 'amber' | 'rose' | 'sky' | 'mint' | 'violet'

export const NOTE_COLORS: Array<{ value: NoteColor; label: string; hex: string }> = [
  { value: 'default', label: '云白', hex: '#8d94a8' },
  { value: 'amber', label: '琥珀', hex: '#f0a63c' },
  { value: 'rose', label: '绯樱', hex: '#ef7f92' },
  { value: 'sky', label: '晴空', hex: '#5b9df5' },
  { value: 'mint', label: '薄荷', hex: '#4bbf9a' },
  { value: 'violet', label: '紫藤', hex: '#8f7bf0' }
]

export interface Note {
  id: string
  title: string
  content: string
  category: string | null
  tags: string[]
  pinned: boolean
  color: NoteColor
  /** ISO 时间字符串 */
  createdAt: string
  /** ISO 时间字符串 */
  updatedAt: string
  /** 在磁盘上的文件名（相对存储目录 notes/） */
  fileName: string
}

export interface Category {
  id: string
  name: string
  color: NoteColor
  order: number
}

export interface AppConfig {
  /** 数据存储根目录；null 表示尚未初始化 */
  storageDir: string | null
  /** 开机自动启动 */
  autoLaunch: boolean
  /** 开机自启时隐藏窗口，仅在后台运行 */
  startHidden: boolean
  /** 窗口失焦后自动隐藏（可关闭） */
  hideOnBlur: boolean
  /** 唤醒窗口的全局快捷键 */
  hotkey: string
  theme: ThemeMode
  windowBounds?: WindowBounds
}

export interface WindowBounds {
  width: number
  height: number
  x?: number
  y?: number
}

export interface StorageInfo {
  dir: string | null
  noteCount: number
  categoryCount: number
  sizeBytes: number
  configured: boolean
}

export interface ConfigPatchResult {
  config: AppConfig
  /** 快捷键是否注册成功；false 代表被系统或其它软件占用 */
  hotkeyRegistered: boolean
}

export interface NoteUpdate {
  title?: string
  content?: string
  category?: string | null
  tags?: string[]
  pinned?: boolean
  color?: NoteColor
}

export interface NoteCreateInput extends NoteUpdate {
  title?: string
}

export interface CategoryInput {
  name: string
  color: NoteColor
}

/** 渲染进程可通过 window.api 调用的能力集合 */
export interface RawlinsApi {
  platform: string
  version(): Promise<string>
  config: {
    get(): Promise<AppConfig>
    patch(patch: Partial<AppConfig>): Promise<ConfigPatchResult>
  }
  storage: {
    info(): Promise<StorageInfo>
    defaultPath(): Promise<string>
    /** 弹出系统目录选择框（仅返回路径，不切换） */
    pickDirectory(defaultPath?: string): Promise<string | null>
    /** 弹出系统目录选择框，选择后立即切换存储目录 */
    choose(): Promise<StorageInfo | null>
    /** 首次启动时指定存储目录 */
    setup(dir: string): Promise<StorageInfo>
    open(): Promise<boolean>
  }
  notes: {
    list(): Promise<Note[]>
    create(input?: NoteCreateInput): Promise<Note>
    update(id: string, patch: NoteUpdate): Promise<Note>
    remove(id: string): Promise<void>
  }
  categories: {
    list(): Promise<Category[]>
    create(input: CategoryInput): Promise<Category[]>
    rename(id: string, name: string): Promise<Category[]>
    setColor(id: string, color: NoteColor): Promise<Category[]>
    remove(id: string): Promise<Category[]>
  }
  window: {
    minimize(): void
    hide(): void
    quit(): void
  }
  /** 用系统浏览器打开链接 */
  openExternal(url: string): Promise<boolean>
  /** 托盘菜单「新建便签」时触发，返回取消订阅函数 */
  onQuickCreate(callback: () => void): () => void
  /** 窗口被快捷键/托盘唤起时触发，返回取消订阅函数 */
  onOpenRequest(callback: () => void): () => void
  /** 托盘菜单「设置」时触发，返回取消订阅函数 */
  onOpenSettings(callback: () => void): () => void
}