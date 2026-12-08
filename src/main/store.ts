import { promises as fs, type Dirent } from 'node:fs'
import path from 'node:path'
import type { Category, Note, NoteColor, NoteUpdate, StorageInfo } from '@shared/types'
import { NOTE_COLORS } from '@shared/types'

const COLOR_VALUES = new Set<string>(NOTE_COLORS.map((c) => c.value))

const DEFAULT_CATEGORIES: Array<{ name: string; color: NoteColor }> = [
  { name: '工作', color: 'sky' },
  { name: '生活', color: 'mint' },
  { name: '灵感', color: 'amber' }
]

const TITLE_MAX = 32
const FALLBACK_TITLE = '无标题'

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n)
}

function timestamp(d: Date): string {
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`
}

function createId(): string {
  const rand = Math.random().toString(36).slice(2, 6)
  return `n${Date.now().toString(36)}${rand}`
}

function uniqueStrings(input: unknown): string[] {
  if (!Array.isArray(input)) return []
  const seen = new Set<string>()
  const result: string[] = []
  for (const item of input) {
    if (typeof item !== 'string') continue
    const tag = item.trim().replace(/\s+/g, ' ')
    if (!tag || seen.has(tag)) continue
    seen.add(tag)
    result.push(tag)
  }
  return result
}

function safeTitle(title: string): string {
  const cleaned = title
    .replace(/[\\/:*?"<>|\r\n\t]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/g, '')
  return Array.from(cleaned).slice(0, TITLE_MAX).join('')
}

function normalizeColor(value: unknown): NoteColor {
  return typeof value === 'string' && COLOR_VALUES.has(value) ? (value as NoteColor) : 'default'
}

/** 分类归一化：null / undefined / 空串 / "null" 字符串都视为「无分类」 */
function normalizeCategory(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const text = value.trim()
  if (!text || text.toLowerCase() === 'null' || text.toLowerCase() === 'undefined') return null
  return text
}

interface ParsedFrontMatter {
  meta: Record<string, unknown>
  body: string
}

function parseScalar(raw: string): unknown {
  const value = raw.trim()
  if (!value) return ''
  if (value.startsWith('[')) {
    try {
      const parsed = JSON.parse(value)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return value
        .replace(/^\[|\]$/g, '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    }
  }
  if (value.startsWith('"')) {
    try {
      return JSON.parse(value)
    } catch {
      return value.replace(/^"|"$/g, '')
    }
  }
  if (value === 'null' || value === '~') return null
  if (value === 'true') return true
  if (value === 'false') return false
  return value
}

function parseFrontMatter(raw: string): ParsedFrontMatter {
  const text = raw.replace(/^\uFEFF/, '')
  const match = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*\r?\n?/.exec(text)
  if (!match) return { meta: {}, body: text }

  const meta: Record<string, unknown> = {}
  for (const line of match[1].split(/\r?\n/)) {
    const idx = line.indexOf(':')
    if (idx <= 0) continue
    const key = line.slice(0, idx).trim()
    if (!key) continue
    meta[key] = parseScalar(line.slice(idx + 1))
  }
  return { meta, body: text.slice(match[0].length) }
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value : value == null ? '' : String(value)
}

function asDate(value: unknown, fallback: string): string {
  if (typeof value === 'string') {
    const time = Date.parse(value)
    if (!Number.isNaN(time)) return new Date(time).toISOString()
  }
  return fallback
}

function serializeNote(note: Note): string {
  const lines = [
    '---',
    `id: ${JSON.stringify(note.id)}`,
    `title: ${JSON.stringify(note.title)}`,
    `category: ${note.category ? JSON.stringify(note.category) : 'null'}`,
    `tags: ${JSON.stringify(note.tags)}`,
    `pinned: ${note.pinned}`,
    `color: ${JSON.stringify(note.color)}`,
    `created: ${JSON.stringify(note.createdAt)}`,
    `updated: ${JSON.stringify(note.updatedAt)}`,
    '---',
    ''
  ]
  return `${lines.join('\n')}${note.content}`
}

/**
 * 基于文本文件的便签存储：
 * <dir>/notes/xxx.md      —— 每条便签一份 Markdown（YAML front matter + 正文）
 * <dir>/categories.json   —— 分类定义
 * <dir>/.trash/           —— 删除的便签（保留最近删除，便于找回）
 */
export class NoteStore {
  readonly dir: string
  private files = new Map<string, string>()
  private categories: Category[] = []
  private queue: Promise<unknown> = Promise.resolve()

  constructor(dir: string) {
    this.dir = path.resolve(dir)
  }

  get notesDir(): string {
    return path.join(this.dir, 'notes')
  }

  get trashDir(): string {
    return path.join(this.dir, '.trash')
  }

  private get categoriesFile(): string {
    return path.join(this.dir, 'categories.json')
  }

  /** 串行化所有写操作，避免并发写坏文件 */
  private withLock<T>(task: () => Promise<T>): Promise<T> {
    const next = this.queue.then(task, task)
    this.queue = next.catch(() => undefined)
    return next
  }

  async init(): Promise<void> {
    await fs.mkdir(this.notesDir, { recursive: true })
    await fs.mkdir(this.trashDir, { recursive: true })
    await this.loadCategories()
    await this.scan()
  }

  async list(): Promise<Note[]> {
    return this.withLock(async () => {
      const notes = await this.scan()
      return notes.sort(compareNotes)
    })
  }

  async create(input: Partial<Note> = {}): Promise<Note> {
    return this.withLock(async () => {
      const now = new Date().toISOString()
      const note: Note = {
        id: createId(),
        title: asString(input.title).trim(),
        content: asString(input.content),
        category: normalizeCategory(input.category),
        tags: uniqueStrings(input.tags),
        pinned: Boolean(input.pinned),
        color: normalizeColor(input.color),
        createdAt: now,
        updatedAt: now,
        fileName: ''
      }
      await this.writeNote(note)
      return note
    })
  }

  async update(id: string, patch: NoteUpdate): Promise<Note> {
    return this.withLock(async () => {
      const current = await this.find(id)
      const next: Note = {
        ...current,
        title: patch.title === undefined ? current.title : String(patch.title).trim(),
        content: patch.content === undefined ? current.content : String(patch.content),
        category:
          patch.category === undefined ? current.category : normalizeCategory(patch.category),
        tags: patch.tags === undefined ? current.tags : uniqueStrings(patch.tags),
        pinned: patch.pinned === undefined ? current.pinned : Boolean(patch.pinned),
        color: patch.color === undefined ? current.color : normalizeColor(patch.color),
        updatedAt: new Date().toISOString()
      }
      await this.writeNote(next)
      return next
    })
  }

  async remove(id: string): Promise<void> {
    await this.withLock(async () => {
      const file = this.files.get(id)
      if (!file) return
      const base = path.basename(file, '.md')
      const target = path.join(this.trashDir, `${base}__${Date.now()}.md`)
      await fs.rename(file, target).catch(async () => {
        await fs.rm(file, { force: true })
      })
      this.files.delete(id)
    })
  }

  async info(): Promise<StorageInfo> {
    return this.withLock(async () => {
      const notes = await this.scan()
      let sizeBytes = 0
      for (const file of this.files.values()) {
        try {
          const stat = await fs.stat(file)
          sizeBytes += stat.size
        } catch {
          // 文件可能刚被外部删除，忽略
        }
      }
      try {
        const stat = await fs.stat(this.categoriesFile)
        sizeBytes += stat.size
      } catch {
        // ignore
      }
      return {
        dir: this.dir,
        noteCount: notes.length,
        categoryCount: this.categories.length,
        sizeBytes,
        configured: true
      }
    })
  }

  // ---------------------------------------------------------------- 分类

  async listCategories(): Promise<Category[]> {
    return this.withLock(async () => {
      await this.loadCategories()
      return sortCategories(this.categories)
    })
  }

  async createCategory(name: string, color: NoteColor): Promise<Category[]> {
    return this.withLock(async () => {
      const clean = name.trim()
      if (!clean) throw new Error('分类名称不能为空')
      if (this.categories.some((c) => c.name === clean)) throw new Error('已存在同名分类')
      const category: Category = {
        id: `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
        name: clean,
        color: normalizeColor(color),
        order: this.categories.length
      }
      this.categories.push(category)
      await this.saveCategories()
      return sortCategories(this.categories)
    })
  }

  async renameCategory(id: string, name: string): Promise<Category[]> {
    return this.withLock(async () => {
      const target = this.categories.find((c) => c.id === id)
      if (!target) throw new Error('分类不存在')
      const clean = name.trim()
      if (!clean) throw new Error('分类名称不能为空')
      if (this.categories.some((c) => c.id !== id && c.name === clean)) throw new Error('已存在同名分类')
      const oldName = target.name
      if (oldName === clean) return sortCategories(this.categories)

      target.name = clean
      await this.saveCategories()
      await this.reassignCategory(oldName, clean)
      return sortCategories(this.categories)
    })
  }

  async setCategoryColor(id: string, color: NoteColor): Promise<Category[]> {
    return this.withLock(async () => {
      const target = this.categories.find((c) => c.id === id)
      if (!target) throw new Error('分类不存在')
      target.color = normalizeColor(color)
      await this.saveCategories()
      return sortCategories(this.categories)
    })
  }

  async removeCategory(id: string): Promise<Category[]> {
    return this.withLock(async () => {
      const target = this.categories.find((c) => c.id === id)
      if (!target) return sortCategories(this.categories)
      this.categories = this.categories.filter((c) => c.id !== id)
      this.categories.forEach((c, index) => {
        c.order = index
      })
      await this.saveCategories()
      await this.reassignCategory(target.name, null)
      return sortCategories(this.categories)
    })
  }

  /** 分类改名/删除后，同步更新引用它的便签 */
  private async reassignCategory(oldName: string, nextName: string | null): Promise<void> {
    const affected: Note[] = []
    for (const [id, file] of this.files) {
      try {
        const note = await this.readNote(file, path.basename(file))
        if (note.id === id && note.category === oldName) affected.push(note)
      } catch {
        // ignore broken file
      }
    }
    for (const note of affected) {
      note.category = nextName
      note.updatedAt = new Date().toISOString()
      await this.writeNote(note)
    }
  }

  private async loadCategories(): Promise<void> {
    try {
      const raw = await fs.readFile(this.categoriesFile, 'utf8')
      const parsed: unknown = JSON.parse(raw)
      const list = Array.isArray(parsed)
        ? parsed
        : (parsed as { categories?: unknown }).categories
      this.categories = (Array.isArray(list) ? list : [])
        .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
        .map((item, index) => ({
          id: asString(item.id) || `c${index}`,
          name: asString(item.name),
          color: normalizeColor(item.color),
          order: typeof item.order === 'number' ? item.order : index
        }))
        .filter((c) => c.name)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        this.categories = DEFAULT_CATEGORIES.map((c, index) => ({
          id: `c_default_${index}`,
          name: c.name,
          color: c.color,
          order: index
        }))
        await this.saveCategories()
      } else {
        this.categories = []
      }
    }
  }

  private async saveCategories(): Promise<void> {
    const payload = JSON.stringify(
      { version: 1, categories: sortCategories(this.categories) },
      null,
      2
    )
    await fs.writeFile(this.categoriesFile, `${payload}\n`, 'utf8')
  }

  // ---------------------------------------------------------------- 文件读写

  private fileNameFor(note: Note): string {
    const created = new Date(note.createdAt)
    const date = Number.isNaN(created.getTime()) ? new Date() : created
    const head = timestamp(date)
    const name = safeTitle(note.title) || FALLBACK_TITLE
    const suffix = note.id.slice(-5)
    return `${head}_${name}_${suffix}.md`
  }

  private async find(id: string): Promise<Note> {
    let file = this.files.get(id)
    if (!file) {
      await this.scan()
      file = this.files.get(id)
    }
    if (!file) throw new Error('便签不存在或已被删除')
    return this.readNote(file, path.basename(file))
  }

  private async scan(): Promise<Note[]> {
    let entries: Dirent[]
    try {
      entries = await fs.readdir(this.notesDir, { withFileTypes: true })
    } catch {
      await fs.mkdir(this.notesDir, { recursive: true })
      entries = []
    }

    const files = new Map<string, string>()
    const notes: Note[] = []
    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.md')) continue
      const full = path.join(this.notesDir, entry.name)
      try {
        const note = await this.readNote(full, entry.name)
        if (files.has(note.id)) continue
        files.set(note.id, full)
        notes.push(note)
      } catch {
        // 跳过损坏文件
      }
    }
    this.files = files
    return notes
  }

  private async readNote(file: string, fileName: string): Promise<Note> {
    const raw = await fs.readFile(file, 'utf8')
    const { meta, body } = parseFrontMatter(raw)
    const stat = await fs.stat(file).catch(() => null)
    const fallbackTime = (stat ? stat.mtime : new Date()).toISOString()
    const id = asString(meta.id) || `f${Buffer.from(fileName).toString('hex').slice(0, 16)}`
    const created = asDate(meta.created, fallbackTime)
    return {
      id,
      title: asString(meta.title),
      content: body,
      category: normalizeCategory(meta.category),
      tags: uniqueStrings(meta.tags),
      pinned: meta.pinned === true,
      color: normalizeColor(meta.color),
      createdAt: created,
      updatedAt: asDate(meta.updated, created),
      fileName
    }
  }

  private async writeNote(note: Note): Promise<void> {
    const fileName = this.fileNameFor(note)
    const target = path.join(this.notesDir, fileName)
    const previous = this.files.get(note.id)
    const temp = `${target}.tmp`
    note.fileName = fileName

    await fs.mkdir(this.notesDir, { recursive: true })
    await fs.writeFile(temp, serializeNote(note), 'utf8')
    await fs.rename(temp, target)

    if (previous && path.resolve(previous) !== path.resolve(target)) {
      await fs.rm(previous, { force: true }).catch(() => undefined)
    }
    this.files.set(note.id, target)
  }
}

function compareNotes(a: Note, b: Note): number {
  if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
  return Date.parse(b.updatedAt) - Date.parse(a.updatedAt)
}

function sortCategories(list: Category[]): Category[] {
  return [...list].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'zh-Hans-CN'))
}