import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import type { Category, CategoryInput, Note, NoteColor, NoteUpdate } from '@shared/types'

export type FilterKind = 'all' | 'pinned' | 'category' | 'tag'

export interface NoteFilter {
  kind: FilterKind
  value?: string
}

function byRecent(a: Note, b: Note): number {
  if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
  return Date.parse(b.updatedAt) - Date.parse(a.updatedAt)
}

export const useNotesStore = defineStore('notes', () => {
  const api = window.api

  const notes = ref<Note[]>([])
  const categories = ref<Category[]>([])
  const activeId = ref<string | null>(null)
  const filter = ref<NoteFilter>({ kind: 'all' })
  const keyword = ref('')
  const loading = ref(false)
  const saveState = ref<'idle' | 'saving' | 'saved'>('idle')
  const savedAt = ref(0)

  const pending = new Map<string, NoteUpdate>()
  const timers = new Map<string, ReturnType<typeof setTimeout>>()

  /** 按筛选与关键词计算可见列表（置顶优先，其次按更新时间倒序） */
  const visibleNotes = computed<Note[]>(() => {
    const text = keyword.value.trim().toLowerCase()
    return notes.value
      .filter((note) => {
        if (filter.value.kind === 'pinned' && !note.pinned) return false
        if (filter.value.kind === 'category' && note.category !== filter.value.value) return false
        if (filter.value.kind === 'tag' && !note.tags.includes(filter.value.value ?? '')) return false
        if (!text) return true
        const haystack = `${note.title}\n${note.content}\n${note.tags.join(' ')}\n${note.category ?? ''}`
        return haystack.toLowerCase().includes(text)
      })
      .sort(byRecent)
  })

  const active = computed<Note | null>(
    () => notes.value.find((note) => note.id === activeId.value) ?? null
  )

  /** 标签云：按使用次数倒序 */
  const tagStats = computed<Array<{ name: string; count: number }>>(() => {
    const map = new Map<string, number>()
    for (const note of notes.value) {
      for (const tag of note.tags) {
        map.set(tag, (map.get(tag) ?? 0) + 1)
      }
    }
    return [...map.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-Hans-CN'))
  })

  const categoryCounts = computed<Record<string, number>>(() => {
    const map: Record<string, number> = {}
    for (const note of notes.value) {
      if (!note.category) continue
      map[note.category] = (map[note.category] ?? 0) + 1
    }
    return map
  })

  const counts = computed(() => ({
    all: notes.value.length,
    pinned: notes.value.filter((note) => note.pinned).length
  }))

  async function load(): Promise<void> {
    loading.value = true
    try {
      const [nextNotes, nextCategories] = await Promise.all([api.notes.list(), api.categories.list()])
      notes.value = nextNotes.sort(byRecent)
      categories.value = nextCategories
      if (!notes.value.some((note) => note.id === activeId.value)) {
        activeId.value = visibleNotes.value[0]?.id ?? null
      }
    } finally {
      loading.value = false
    }
  }

  function setFilter(next: NoteFilter): void {
    filter.value = next
    if (activeId.value && !visibleNotes.value.some((note) => note.id === activeId.value)) {
      activeId.value = visibleNotes.value[0]?.id ?? null
    }
  }

  function setKeyword(value: string): void {
    keyword.value = value
  }

  async function select(id: string | null): Promise<void> {
    if (id === activeId.value) return
    await flush()
    activeId.value = id
  }

  async function create(input: NoteUpdate = {}): Promise<Note> {
    await flush()
    const defaults: NoteUpdate = {
      title: '',
      content: '',
      category: filter.value.kind === 'category' ? (filter.value.value ?? null) : null,
      tags: filter.value.kind === 'tag' && filter.value.value ? [filter.value.value] : []
    }
    const note = await api.notes.create({ ...defaults, ...input })
    notes.value = [note, ...notes.value]
    activeId.value = note.id
    saveState.value = 'idle'
    return note
  }

  /** 本地立即生效 + 600ms 防抖落盘 */
  function queueUpdate(id: string, patch: NoteUpdate): void {
    const note = notes.value.find((item) => item.id === id)
    if (!note) return
    Object.assign(note, patch)
    note.updatedAt = new Date().toISOString()
    pending.set(id, { ...(pending.get(id) ?? {}), ...patch })
    saveState.value = 'saving'

    const timer = timers.get(id)
    if (timer) clearTimeout(timer)
    timers.set(id, setTimeout(() => void flush(id), 600))
  }

  /** 立即保存（切换便签、关闭窗口、Ctrl+S 时调用） */
  async function flush(id?: string): Promise<void> {
    const ids = id ? [id] : [...pending.keys()]
    for (const noteId of ids) {
      const patch = pending.get(noteId)
      if (!patch) continue
      const timer = timers.get(noteId)
      if (timer) clearTimeout(timer)
      timers.delete(noteId)
      pending.delete(noteId)
      try {
        const saved = await api.notes.update(noteId, patch)
        const index = notes.value.findIndex((item) => item.id === noteId)
        if (index >= 0) notes.value[index] = saved
        savedAt.value = Date.now()
      } catch (error) {
        saveState.value = 'idle'
        ElMessage.error(`保存失败：${(error as Error).message}`)
        return
      }
    }
    if (!pending.size && saveState.value === 'saving') saveState.value = 'saved'
  }

  async function togglePin(note: Note): Promise<void> {
    queueUpdate(note.id, { pinned: !note.pinned })
  }

  async function remove(id: string): Promise<void> {
    const timer = timers.get(id)
    if (timer) clearTimeout(timer)
    timers.delete(id)
    pending.delete(id)
    await api.notes.remove(id)
    notes.value = notes.value.filter((note) => note.id !== id)
    if (activeId.value === id) {
      activeId.value = visibleNotes.value[0]?.id ?? null
    }
    elapsedHint()
  }

  function elapsedHint(): void {
    saveState.value = 'idle'
  }

  async function addCategory(input: CategoryInput): Promise<void> {
    categories.value = await api.categories.create(input)
  }

  async function renameCategory(id: string, name: string): Promise<void> {
    categories.value = await api.categories.rename(id, name)
    if (filter.value.kind === 'category') {
      const target = categories.value.find((item) => item.id === id)
      if (target) filter.value = { kind: 'category', value: target.name }
    }
    await load()
  }

  async function recolorCategory(id: string, color: NoteColor): Promise<void> {
    categories.value = await api.categories.setColor(id, color)
  }

  async function deleteCategory(id: string): Promise<void> {
    const target = categories.value.find((item) => item.id === id)
    categories.value = await api.categories.remove(id)
    if (filter.value.kind === 'category' && filter.value.value === target?.name) {
      filter.value = { kind: 'all' }
    }
    await load()
  }

  return {
    notes,
    categories,
    activeId,
    filter,
    keyword,
    loading,
    saveState,
    savedAt,
    visibleNotes,
    active,
    tagStats,
    categoryCounts,
    counts,
    load,
    setFilter,
    setKeyword,
    select,
    create,
    queueUpdate,
    flush,
    togglePin,
    remove,
    addCategory,
    renameCategory,
    recolorCategory,
    deleteCategory
  }
})