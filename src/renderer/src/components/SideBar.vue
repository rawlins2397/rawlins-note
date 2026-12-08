<script setup lang="ts">
import { computed, reactive } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  Collection,
  FolderOpened,
  MoreFilled,
  Plus,
  Setting,
  Star,
  StarFilled
} from '@element-plus/icons-vue'
import { NOTE_COLORS } from '@shared/types'
import type { Category, NoteColor } from '@shared/types'
import { useNotesStore } from '@/stores/notes'
import { useSettingsStore } from '@/stores/settings'
import CategoryDialog from './CategoryDialog.vue'

defineEmits<{ (event: 'settings'): void }>()

const store = useNotesStore()
const settings = useSettingsStore()

const dialog = reactive<{
  visible: boolean
  mode: 'create' | 'edit'
  target: Category | null
}>({ visible: false, mode: 'create', target: null })

const storageName = computed(() => {
  const dir = settings.storage.dir
  if (!dir) return '未设置存储位置'
  const parts = dir.split(/[\\/]/).filter(Boolean)
  return parts[parts.length - 1] ?? dir
})

function dotColor(color: NoteColor): string {
  return NOTE_COLORS.find((item) => item.value === color)?.hex ?? 'var(--rn-dot-default)'
}

function isActive(kind: 'all' | 'pinned' | 'category' | 'tag', value?: string): boolean {
  return store.filter.kind === kind && (value === undefined || store.filter.value === value)
}

function pickTag(tag: string): void {
  if (store.filter.kind === 'tag' && store.filter.value === tag) {
    store.setFilter({ kind: 'all' })
  } else {
    store.setFilter({ kind: 'tag', value: tag })
  }
}

function openCreate(): void {
  dialog.mode = 'create'
  dialog.target = null
  dialog.visible = true
}

function openEdit(category: Category): void {
  dialog.mode = 'edit'
  dialog.target = category
  dialog.visible = true
}

async function onSubmitCategory(payload: { name: string; color: NoteColor }): Promise<void> {
  try {
    if (dialog.mode === 'create') {
      await store.addCategory(payload)
      ElMessage.success('分类已创建')
      return
    }
    const target = dialog.target
    if (!target) return
    if (payload.name !== target.name) await store.renameCategory(target.id, payload.name)
    if (payload.color !== target.color) await store.recolorCategory(target.id, payload.color)
    ElMessage.success('分类已更新')
  } catch (error) {
    ElMessage.error((error as Error).message)
  }
}

async function removeCategory(category: Category): Promise<void> {
  try {
    await ElMessageBox.confirm(
      `删除分类「${category.name}」后，该分类下的便签会变为未分类，便签本身不会被删除。`,
      '删除分类',
      { type: 'warning', confirmButtonText: '删除', cancelButtonText: '再想想', confirmButtonClass: 'el-button--danger' }
    )
    await store.deleteCategory(category.id)
    ElMessage.success('分类已删除')
  } catch {
    // 用户取消
  }
}

function onCommand(command: string, category: Category): void {
  if (command === 'edit') openEdit(category)
  if (command === 'delete') void removeCategory(category)
}
</script>

<template>
  <aside class="sidebar rn-panel">
    <nav class="nav">
      <button
        type="button"
        class="nav-item"
        :class="{ active: isActive('all') }"
        @click="store.setFilter({ kind: 'all' })"
      >
        <el-icon><Collection /></el-icon>
        <span>全部便签</span>
        <em>{{ store.counts.all }}</em>
      </button>
      <button
        type="button"
        class="nav-item"
        :class="{ active: isActive('pinned') }"
        @click="store.setFilter({ kind: 'pinned' })"
      >
        <el-icon><Star /></el-icon>
        <span>置顶便签</span>
        <em>{{ store.counts.pinned }}</em>
      </button>
    </nav>

    <div class="section">
      <header class="section-head">
        <span class="section-title">分类</span>
        <el-tooltip content="新建分类" placement="top" :show-after="400">
          <button class="icon-btn" type="button" @click="openCreate">
            <el-icon><Plus /></el-icon>
          </button>
        </el-tooltip>
      </header>

      <ul class="category-list rn-scroll">
        <li
          v-for="category in store.categories"
          :key="category.id"
          class="category-item"
          :class="{ active: isActive('category', category.name) }"
          @click="store.setFilter({ kind: 'category', value: category.name })"
        >
          <span class="dot" :style="{ background: dotColor(category.color) }" />
          <span class="name rn-ellipsis">{{ category.name }}</span>
          <em class="count">{{ store.categoryCounts[category.name] ?? 0 }}</em>
          <el-dropdown trigger="click" placement="bottom-end" @command="(cmd: string) => onCommand(cmd, category)">
            <button class="more" type="button" @click.stop>
              <el-icon><MoreFilled /></el-icon>
            </button>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="edit">重命名 / 换色</el-dropdown-item>
                <el-dropdown-item command="delete">删除分类</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </li>
        <li v-if="!store.categories.length" class="empty-line">还没有分类，点右上角 + 新建</li>
      </ul>
    </div>

    <div class="section tags-section">
      <header class="section-head">
        <span class="section-title">标签</span>
        <span class="section-hint" v-if="store.tagStats.length">{{ store.tagStats.length }} 个</span>
      </header>
      <div class="tag-cloud rn-scroll">
        <button
          v-for="tag in store.tagStats"
          :key="tag.name"
          type="button"
          class="tag-chip"
          :class="{ active: isActive('tag', tag.name) }"
          @click="pickTag(tag.name)"
        >
          <span class="hash">#</span>{{ tag.name }}<em>{{ tag.count }}</em>
        </button>
        <p v-if="!store.tagStats.length" class="empty-line">在便签里加标签，这里会自动汇总</p>
      </div>
    </div>

    <footer class="sidebar-foot">
      <el-tooltip :content="settings.storage.dir ?? '尚未设置存储目录'" placement="top">
        <button class="storage" type="button" @click="settings.openStorageFolder()">
          <el-icon><FolderOpened /></el-icon>
          <span class="rn-ellipsis">{{ storageName }}</span>
          <el-icon v-if="settings.config.storageDir" class="storage-star"><StarFilled /></el-icon>
        </button>
      </el-tooltip>
      <button class="settings-btn" type="button" @click="$emit('settings')">
        <el-icon><Setting /></el-icon>
        设置
      </button>
    </footer>

    <CategoryDialog
      v-model="dialog.visible"
      :mode="dialog.mode"
      :initial-name="dialog.target?.name"
      :initial-color="dialog.target?.color"
      @submit="onSubmitCategory"
    />
  </aside>
</template>

<style scoped>
.sidebar {
  display: flex;
  flex-direction: column;
  width: 216px;
  flex: none;
  padding: 14px 12px 12px;
  gap: 6px;
  overflow: hidden;
}

.nav {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  height: 38px;
  padding: 0 10px;
  border: none;
  border-radius: 11px;
  background: transparent;
  color: var(--rn-text-2);
  font-size: 13.5px;
  cursor: pointer;
  transition:
    background-color 0.16s ease,
    color 0.16s ease;
}

.nav-item:hover {
  background: var(--rn-panel-soft);
  color: var(--rn-text);
}

.nav-item.active {
  background: var(--rn-accent-soft);
  color: var(--rn-accent);
  font-weight: 600;
}

.nav-item em {
  margin-left: auto;
  font-style: normal;
  font-size: 11.5px;
  color: var(--rn-text-3);
}

.nav-item.active em {
  color: var(--rn-accent);
}

.nav-item :deep(.el-icon) {
  font-size: 15px;
}

.section {
  display: flex;
  flex-direction: column;
  min-height: 0;
  margin-top: 8px;
}

.tags-section {
  flex: 1;
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 8px 6px;
}

.section-title {
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 1px;
  color: var(--rn-text-3);
}

.section-hint {
  font-size: 11px;
  color: var(--rn-text-3);
}

.icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: var(--rn-text-3);
  cursor: pointer;
  transition:
    background-color 0.16s ease,
    color 0.16s ease;
}

.icon-btn:hover {
  background: var(--rn-accent-soft);
  color: var(--rn-accent);
}

.category-list {
  list-style: none;
  margin: 0;
  padding: 0;
  max-height: 208px;
}

.category-item {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 34px;
  padding: 0 6px 0 10px;
  border-radius: 10px;
  color: var(--rn-text-2);
  font-size: 13px;
  cursor: pointer;
  transition:
    background-color 0.16s ease,
    color 0.16s ease;
}

.category-item:hover {
  background: var(--rn-panel-soft);
  color: var(--rn-text);
}

.category-item.active {
  background: var(--rn-accent-soft);
  color: var(--rn-accent);
  font-weight: 600;
}

.category-item .dot {
  width: 7px;
  height: 7px;
  flex: none;
}

.category-item .name {
  flex: 1;
  min-width: 0;
}

.category-item .count {
  font-style: normal;
  font-size: 11.5px;
  color: var(--rn-text-3);
}

.category-item .more {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--rn-text-3);
  cursor: pointer;
  opacity: 0;
  transition:
    opacity 0.16s ease,
    background-color 0.16s ease;
}

.category-item:hover .more {
  opacity: 1;
}

.category-item .more:hover {
  background: var(--rn-panel);
  color: var(--rn-text);
}

.tag-cloud {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 2px 6px 6px;
  overflow-y: auto;
  min-height: 0;
}

.tag-chip {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  height: 26px;
  padding: 0 9px;
  border: 1px solid var(--rn-line);
  border-radius: 99px;
  background: transparent;
  color: var(--rn-text-2);
  font-size: 12px;
  cursor: pointer;
  transition:
    border-color 0.16s ease,
    background-color 0.16s ease,
    color 0.16s ease;
}

.tag-chip:hover {
  border-color: var(--rn-accent-line);
  color: var(--rn-accent);
}

.tag-chip.active {
  border-color: transparent;
  background: var(--rn-accent-soft);
  color: var(--rn-accent);
  font-weight: 600;
}

.tag-chip .hash {
  color: var(--rn-text-3);
}

.tag-chip em {
  margin-left: 3px;
  font-style: normal;
  font-size: 10.5px;
  color: var(--rn-text-3);
}

.tag-chip.active em,
.tag-chip.active .hash {
  color: var(--rn-accent);
}

.empty-line {
  margin: 4px 8px;
  font-size: 12px;
  color: var(--rn-text-3);
  line-height: 1.6;
}

.sidebar-foot {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: auto;
  padding-top: 8px;
  border-top: 1px solid var(--rn-line-soft);
}

.storage {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1;
  min-width: 0;
  height: 30px;
  padding: 0 8px;
  border: none;
  border-radius: 9px;
  background: transparent;
  color: var(--rn-text-3);
  font-size: 12px;
  cursor: pointer;
  transition:
    background-color 0.16s ease,
    color 0.16s ease;
}

.storage:hover {
  background: var(--rn-panel-soft);
  color: var(--rn-text-2);
}

.storage-star {
  font-size: 10px;
  color: var(--rn-accent);
}

.settings-btn {
  display: flex;
  align-items: center;
  gap: 5px;
  height: 30px;
  padding: 0 9px;
  border: none;
  border-radius: 9px;
  background: transparent;
  color: var(--rn-text-3);
  font-size: 12px;
  cursor: pointer;
  transition:
    background-color 0.16s ease,
    color 0.16s ease;
}

.settings-btn:hover {
  background: var(--rn-panel-soft);
  color: var(--rn-text);
}
</style>