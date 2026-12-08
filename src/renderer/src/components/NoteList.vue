<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Plus, Search, Top } from '@element-plus/icons-vue'
import { NOTE_COLORS } from '@shared/types'
import type { Note, NoteColor } from '@shared/types'
import { useNotesStore } from '@/stores/notes'
import { displayTitle, excerpt, formatRelative } from '@/utils/format'

const store = useNotesStore()
const searchRef = ref<{ focus: () => void } | null>(null)

const paneTitle = computed(() => {
  const { kind, value } = store.filter
  if (kind === 'pinned') return '置顶便签'
  if (kind === 'category') return value ?? '分类'
  if (kind === 'tag') return `# ${value ?? ''}`
  return '全部便签'
})

const emptyText = computed(() => {
  if (store.keyword.trim()) return '没有找到匹配的便签，换个关键词试试'
  if (store.filter.kind === 'pinned') return '还没有置顶的便签'
  if (store.filter.kind !== 'all') return '这里还空着，写一条吧'
  return '便签本还是空的，写点什么吧'
})

function preview(note: Note): string {
  return excerpt(note.content) || '空白便签，点开写点什么吧'
}

function dotColor(color: NoteColor): string {
  return NOTE_COLORS.find((item) => item.value === color)?.hex ?? 'transparent'
}

async function createNote(): Promise<void> {
  try {
    await store.create()
  } catch (error) {
    ElMessage.error((error as Error).message)
  }
}

defineExpose({
  focusSearch: () => {
    const input = searchRef.value as unknown as { input?: HTMLInputElement }
    input?.input?.focus()
  }
})
</script>

<template>
  <section class="list-pane rn-panel">
    <div class="list-head">
      <el-input
        class="search"
        :model-value="store.keyword"
        placeholder="搜索标题、正文、标签"
        clearable
        @update:model-value="store.setKeyword"
      >
        <template #prefix>
          <el-icon><Search /></el-icon>
        </template>
      </el-input>
      <el-tooltip content="新建便签 · Ctrl+N" placement="bottom" :show-after="420">
        <el-button class="new-btn" type="primary" :icon="Plus" circle @click="createNote" />
      </el-tooltip>
    </div>

    <div class="list-meta">
      <span class="pane-title">{{ paneTitle }}</span>
      <em>{{ store.visibleNotes.length }}</em>
    </div>

    <div class="note-list rn-scroll">
      <article
        v-for="note in store.visibleNotes"
        :key="note.id"
        class="note-card"
        :class="{ active: note.id === store.activeId }"
        @click="store.select(note.id)"
      >
        <div class="card-top">
          <span
            v-if="note.color !== 'default'"
            class="card-dot"
            :style="{ background: dotColor(note.color) }"
          />
          <h3 class="rn-ellipsis">{{ displayTitle(note.title) }}</h3>
          <el-icon v-if="note.pinned" class="pin"><Top /></el-icon>
        </div>
        <p class="excerpt">{{ preview(note) }}</p>
        <div class="card-foot">
          <span v-if="note.category" class="badge category">{{ note.category }}</span>
          <span v-for="tag in note.tags.slice(0, 2)" :key="tag" class="badge">#{{ tag }}</span>
          <span v-if="note.tags.length > 2" class="badge more">+{{ note.tags.length - 2 }}</span>
          <time>{{ formatRelative(note.updatedAt) }}</time>
        </div>
      </article>

      <el-empty v-if="!store.visibleNotes.length" :description="emptyText" :image-size="92">
        <el-button v-if="!store.keyword && store.filter.kind === 'all'" type="primary" plain @click="createNote">
          写第一条便签
        </el-button>
      </el-empty>
    </div>
  </section>
</template>

<style scoped>
.list-pane {
  display: flex;
  flex-direction: column;
  width: 316px;
  flex: none;
  padding: 12px 10px 8px;
  overflow: hidden;
}

.list-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 2px;
}

.search :deep(.el-input__wrapper) {
  background: var(--rn-panel-soft);
  box-shadow: none;
  height: 34px;
}

.search :deep(.el-input__wrapper.is-focus) {
  box-shadow: 0 0 0 1px var(--rn-accent) inset;
  background: var(--rn-panel);
}

.search :deep(.el-input__inner) {
  font-size: 13px;
}

.search :deep(.el-icon) {
  color: var(--rn-text-3);
}

.new-btn {
  flex: none;
  width: 34px;
  height: 34px;
  box-shadow: 0 6px 16px rgba(91, 124, 250, 0.32);
}

.list-meta {
  display: flex;
  align-items: baseline;
  gap: 6px;
  padding: 14px 6px 8px;
}

.pane-title {
  font-size: 12.5px;
  font-weight: 600;
  letter-spacing: 0.4px;
  color: var(--rn-text-2);
}

.list-meta em {
  font-style: normal;
  font-size: 11.5px;
  color: var(--rn-text-3);
}

.note-list {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 0 2px 4px;
  min-height: 0;
}

.note-card {
  position: relative;
  padding: 10px 12px 9px;
  border: 1px solid transparent;
  border-radius: 12px;
  cursor: pointer;
  transition:
    background-color 0.16s ease,
    border-color 0.16s ease,
    box-shadow 0.16s ease,
    transform 0.16s ease;
}

.note-card:hover {
  background: var(--rn-panel-soft);
}

.note-card.active {
  background: var(--rn-panel);
  border-color: var(--rn-line);
  box-shadow: var(--rn-shadow-sm);
}

.note-card.active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 12px;
  bottom: 12px;
  width: 3px;
  border-radius: 99px;
  background: linear-gradient(180deg, var(--rn-accent), var(--rn-accent-2));
}

.card-top {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.card-top h3 {
  flex: 1;
  min-width: 0;
  margin: 0;
  font-size: 13.5px;
  font-weight: 600;
  letter-spacing: 0.1px;
}

.card-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex: none;
}

.pin {
  font-size: 12px;
  color: var(--rn-accent);
}

.excerpt {
  margin: 4px 0 8px;
  font-size: 12.3px;
  line-height: 1.6;
  color: var(--rn-text-2);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  word-break: break-word;
}

.card-foot {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: var(--rn-text-3);
  min-width: 0;
}

.badge {
  max-width: 84px;
  padding: 1px 6px;
  border-radius: 6px;
  background: var(--rn-panel-soft);
  color: var(--rn-text-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.badge.category {
  background: var(--rn-accent-soft);
  color: var(--rn-accent);
}

.card-foot time {
  margin-left: auto;
  flex: none;
  font-size: 10.5px;
}

.note-card.active .badge {
  background: var(--rn-accent-soft);
}
</style>