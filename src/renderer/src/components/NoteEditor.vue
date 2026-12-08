<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Delete, EditPen, Top } from '@element-plus/icons-vue'
import dayjs from 'dayjs'
import { NOTE_COLORS } from '@shared/types'
import type { NoteColor } from '@shared/types'
import { useNotesStore } from '@/stores/notes'
import { countWords, displayTitle } from '@/utils/format'
import MarkdownPreview from './MarkdownPreview.vue'

const store = useNotesStore()

const note = computed(() => store.active)
const draft = ref({ title: '', content: '' })
const category = ref('')
const tags = ref<string[]>([])
const mode = ref<'edit' | 'split' | 'preview'>('edit')
const writingEl = ref<HTMLDivElement | null>(null)

watch(
  () => store.activeId,
  () => {
    const current = store.active
    draft.value = { title: current?.title ?? '', content: current?.content ?? '' }
    category.value = current?.category ?? ''
    tags.value = current?.tags ? [...current.tags] : []
  },
  { immediate: true }
)

const allTags = computed(() => store.tagStats.map((item) => item.name))

const words = computed(() => countWords(draft.value.content))

const savingText = computed(() => {
  if (store.saveState === 'saving') return '正在保存…'
  if (store.saveState === 'saved' && store.savedAt) {
    return `已保存 ${dayjs(store.savedAt).format('HH:mm')}`
  }
  return '自动保存已开启'
})

function dotColor(color: NoteColor): string {
  return NOTE_COLORS.find((item) => item.value === color)?.hex ?? 'var(--rn-dot-default)'
}

function onTitle(value: string): void {
  draft.value.title = value
  if (note.value) store.queueUpdate(note.value.id, { title: value })
}

function onContent(value: string): void {
  draft.value.content = value
  if (note.value) store.queueUpdate(note.value.id, { content: value })
}

function onCategory(value: string | null): void {
  category.value = value ?? ''
  if (note.value) store.queueUpdate(note.value.id, { category: value || null })
}

function onTags(value: string[]): void {
  tags.value = value
  if (note.value) store.queueUpdate(note.value.id, { tags: value })
}

function onColor(color: string): void {
  if (note.value) store.queueUpdate(note.value.id, { color: color as NoteColor })
}

// ---------------------------------------------------------- 编辑器工具栏
function textareaEl(): HTMLTextAreaElement | null {
  return writingEl.value?.querySelector('textarea') ?? null
}

function applyEdit(transform: (value: string, start: number, end: number) => { value: string; caret: number }): void {
  const element = textareaEl()
  const current = note.value
  if (!element || !current) return
  const { selectionStart: start, selectionEnd: end } = element
  const result = transform(draft.value.content, start, end)
  draft.value.content = result.value
  store.queueUpdate(current.id, { content: result.value })
  void nextTick(() => {
    element.focus()
    element.setSelectionRange(result.caret, result.caret)
  })
}

function wrapSelection(prefix: string, suffix = '', placeholder = ''): void {
  applyEdit((value, start, end) => {
    const selected = value.slice(start, end)
    const inner = selected || placeholder
    const next = value.slice(0, start) + prefix + inner + suffix + value.slice(end)
    return { value: next, caret: start + prefix.length + inner.length }
  })
}

function prefixLine(prefix: string): void {
  applyEdit((value, start) => {
    const lineStart = value.lastIndexOf('\n', start - 1) + 1
    const next = value.slice(0, lineStart) + prefix + value.slice(lineStart)
    return { value: next, caret: start + prefix.length }
  })
}

function insertBlock(text: string): void {
  applyEdit((value, start) => ({
    value: value.slice(0, start) + text + value.slice(start),
    caret: start + text.length
  }))
}

function insertTimestamp(): void {
  insertBlock(`\n${dayjs().format('YYYY-MM-DD HH:mm')} `)
}

async function removeNote(): Promise<void> {
  const current = note.value
  if (!current) return
  try {
    await ElMessageBox.confirm(
      '删除后便签文件会移入存储目录下的 .trash 文件夹，之后仍可从那里找回。',
      `删除「${displayTitle(current.title)}」`,
      { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' }
    )
  } catch {
    return
  }
  try {
    await store.remove(current.id)
    ElMessage.success('便签已删除')
  } catch (error) {
    ElMessage.error((error as Error).message)
  }
}

async function createNote(): Promise<void> {
  try {
    await store.create()
  } catch (error) {
    ElMessage.error((error as Error).message)
  }
}
</script>

<template>
  <section v-if="note" class="editor-pane rn-panel">
    <header class="editor-head">
      <el-input
        class="title-input"
        :model-value="draft.title"
        placeholder="给这条便签起个标题"
        maxlength="80"
        @update:model-value="onTitle"
      />
      <div class="head-actions">
        <el-tooltip :content="note.pinned ? '取消置顶' : '置顶便签'" placement="bottom" :show-after="400">
          <button class="ghost-btn" :class="{ on: note.pinned }" type="button" @click="store.togglePin(note)">
            <el-icon><Top /></el-icon>
          </button>
        </el-tooltip>

        <el-dropdown trigger="click" placement="bottom-end" @command="onColor">
          <button class="ghost-btn" type="button">
            <span class="color-dot" :style="{ background: dotColor(note.color) }" />
          </button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item v-for="color in NOTE_COLORS" :key="color.value" :command="color.value">
                <span class="dd-dot" :style="{ background: color.hex }" />
                {{ color.label }}
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>

        <span class="head-divider" />

        <el-tooltip content="删除便签" placement="bottom" :show-after="400">
          <button class="ghost-btn danger" type="button" @click="removeNote">
            <el-icon><Delete /></el-icon>
          </button>
        </el-tooltip>
      </div>
    </header>

    <div class="editor-meta">
      <el-select
        class="meta-select"
        :model-value="category"
        placeholder="未分类"
        clearable
        size="small"
        @update:model-value="onCategory"
      >
        <el-option v-for="item in store.categories" :key="item.id" :label="item.name" :value="item.name">
          <span class="dd-dot" :style="{ background: dotColor(item.color) }" />
          {{ item.name }}
        </el-option>
      </el-select>

      <el-select
        class="tag-select"
        :model-value="tags"
        multiple
        filterable
        allow-create
        default-first-option
        :reserve-keyword="false"
        placeholder="添加标签"
        size="small"
        @update:model-value="onTags"
      >
        <el-option v-for="tag in allTags" :key="tag" :label="tag" :value="tag" />
      </el-select>

      <span class="meta-spacer" />

      <el-radio-group v-model="mode" size="small" class="mode-switch">
        <el-radio-button value="edit">编辑</el-radio-button>
        <el-radio-button value="split">分栏</el-radio-button>
        <el-radio-button value="preview">预览</el-radio-button>
      </el-radio-group>
    </div>

    <div v-if="mode !== 'preview'" class="editor-toolbar">
      <el-tooltip content="大标题" placement="bottom" :show-after="500">
        <button class="tool" type="button" @click="prefixLine('# ')">H1</button>
      </el-tooltip>
      <el-tooltip content="小标题" placement="bottom" :show-after="500">
        <button class="tool" type="button" @click="prefixLine('## ')">H2</button>
      </el-tooltip>
      <span class="tool-divider" />
      <el-tooltip content="粗体" placement="bottom" :show-after="500">
        <button class="tool bold" type="button" @click="wrapSelection('**', '**', '加粗文字')">B</button>
      </el-tooltip>
      <el-tooltip content="斜体" placement="bottom" :show-after="500">
        <button class="tool italic" type="button" @click="wrapSelection('*', '*', '斜体文字')">I</button>
      </el-tooltip>
      <el-tooltip content="行内代码" placement="bottom" :show-after="500">
        <button class="tool" type="button" @click="wrapSelection('`', '`', '代码')">&lt;/&gt;</button>
      </el-tooltip>
      <span class="tool-divider" />
      <el-tooltip content="无序列表" placement="bottom" :show-after="500">
        <button class="tool" type="button" @click="prefixLine('- ')">•</button>
      </el-tooltip>
      <el-tooltip content="待办事项" placement="bottom" :show-after="500">
        <button class="tool" type="button" @click="prefixLine('- [ ] ')">☑</button>
      </el-tooltip>
      <el-tooltip content="引用" placement="bottom" :show-after="500">
        <button class="tool" type="button" @click="prefixLine('> ')">❝</button>
      </el-tooltip>
      <span class="tool-divider" />
      <el-tooltip content="链接" placement="bottom" :show-after="500">
        <button class="tool" type="button" @click="wrapSelection('[', '](https://)', '链接文字')">🔗</button>
      </el-tooltip>
      <el-tooltip content="分隔线" placement="bottom" :show-after="500">
        <button class="tool" type="button" @click="insertBlock('\n---\n')">—</button>
      </el-tooltip>
      <el-tooltip content="插入当前时间" placement="bottom" :show-after="500">
        <button class="tool" type="button" @click="insertTimestamp">
          <el-icon><EditPen /></el-icon>
        </button>
      </el-tooltip>
    </div>

    <div class="editor-body" :class="mode">
      <div v-show="mode !== 'preview'" ref="writingEl" class="writing">
        <el-input
          class="content-input"
          type="textarea"
          resize="none"
          :model-value="draft.content"
          placeholder="写点什么…支持 Markdown 语法，右侧可实时预览"
          @update:model-value="onContent"
        />
      </div>
      <div v-show="mode !== 'edit'" class="preview-pane rn-scroll">
        <MarkdownPreview :source="draft.content" />
      </div>
    </div>

    <footer class="editor-foot">
      <span>{{ words }} 字</span>
      <span class="sep">·</span>
      <span :class="{ saving: store.saveState === 'saving' }">{{ savingText }}</span>
      <span class="foot-spacer" />
      <span class="file-name rn-ellipsis" :title="note.fileName">{{ note.fileName }}</span>
    </footer>
  </section>

  <section v-else class="editor-pane rn-panel empty-pane">
    <el-empty description="从左侧选择一条便签，或新建一条开始记录">
      <el-button type="primary" plain @click="createNote">新建便签</el-button>
    </el-empty>
  </section>
</template>

<style scoped>
.editor-pane {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  padding: 14px 18px 10px;
  overflow: hidden;
}

.empty-pane {
  align-items: center;
  justify-content: center;
}

.editor-head {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: none;
}

.title-input :deep(.el-input__wrapper) {
  background: transparent;
  box-shadow: none;
  padding: 0;
}

.title-input :deep(.el-input__inner) {
  height: 38px;
  font-size: 19px;
  font-weight: 650;
  letter-spacing: 0.2px;
}

.title-input :deep(.el-input__inner::placeholder) {
  color: var(--rn-text-3);
  font-weight: 500;
}

.head-actions {
  display: flex;
  align-items: center;
  gap: 2px;
  flex: none;
}

.ghost-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border: none;
  border-radius: 9px;
  background: transparent;
  color: var(--rn-text-3);
  cursor: pointer;
  transition:
    background-color 0.16s ease,
    color 0.16s ease;
}

.ghost-btn:hover {
  background: var(--rn-panel-soft);
  color: var(--rn-text);
}

.ghost-btn.on {
  background: var(--rn-accent-soft);
  color: var(--rn-accent);
}

.ghost-btn.danger:hover {
  background: rgba(226, 72, 95, 0.1);
  color: #e2485f;
}

.ghost-btn :deep(.el-icon) {
  font-size: 15px;
}

.color-dot {
  width: 13px;
  height: 13px;
  border-radius: 50%;
  box-shadow: 0 0 0 2px var(--rn-panel);
}

.head-divider {
  width: 1px;
  height: 16px;
  margin: 0 4px;
  background: var(--rn-line);
}

.editor-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 6px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--rn-line-soft);
  flex: none;
}

.meta-select {
  width: 118px;
}

.meta-select :deep(.el-select__wrapper) {
  box-shadow: none;
  background: var(--rn-panel-soft);
  min-height: 28px;
}

.tag-select {
  width: 220px;
}

.tag-select :deep(.el-select__wrapper) {
  box-shadow: none;
  background: var(--rn-panel-soft);
  min-height: 28px;
}

.meta-spacer {
  flex: 1;
}

.mode-switch :deep(.el-radio-button__inner) {
  padding: 5px 12px;
  font-size: 12px;
}

.dd-dot {
  display: inline-block;
  width: 9px;
  height: 9px;
  margin-right: 7px;
  border-radius: 50%;
  vertical-align: 0;
}

.editor-toolbar {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 8px 0;
  flex: none;
}

.tool {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 28px;
  height: 26px;
  padding: 0 7px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: var(--rn-text-2);
  font-size: 12px;
  line-height: 1;
  cursor: pointer;
  transition:
    background-color 0.16s ease,
    color 0.16s ease;
}

.tool:hover {
  background: var(--rn-accent-soft);
  color: var(--rn-accent);
}

.tool.bold {
  font-weight: 700;
}

.tool.italic {
  font-style: italic;
  font-family: Georgia, serif;
}

.tool-divider {
  width: 1px;
  height: 14px;
  margin: 0 5px;
  background: var(--rn-line);
}

.editor-body {
  display: flex;
  flex: 1;
  min-height: 0;
  gap: 0;
}

.editor-body.split .writing {
  padding-right: 16px;
}

.editor-body.split .preview-pane {
  padding-left: 18px;
  border-left: 1px solid var(--rn-line-soft);
}

.writing {
  display: flex;
  flex: 1;
  min-width: 0;
  min-height: 0;
}

.content-input {
  display: flex;
  flex: 1;
  min-height: 0;
}

.content-input :deep(.el-textarea) {
  height: 100%;
}

.content-input :deep(.el-textarea__inner) {
  height: 100%;
  min-height: 0;
  padding: 10px 2px;
  background: transparent;
  box-shadow: none;
  font-size: 14px;
  line-height: 1.85;
  color: var(--rn-text);
}

.content-input :deep(.el-textarea__inner:focus) {
  box-shadow: none;
}

.preview-pane {
  flex: 1;
  min-width: 0;
  padding: 10px 4px 4px 0;
}

.editor-foot {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: none;
  padding-top: 7px;
  border-top: 1px solid var(--rn-line-soft);
  font-size: 11.5px;
  color: var(--rn-text-3);
}

.sep {
  opacity: 0.6;
}

.saving {
  color: var(--rn-accent);
}

.foot-spacer {
  flex: 1;
}

.file-name {
  max-width: 40%;
  font-size: 10.5px;
  opacity: 0.75;
}
</style>