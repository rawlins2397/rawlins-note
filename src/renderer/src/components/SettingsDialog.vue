<script setup lang="ts">
import { computed } from 'vue'
import { ElMessage } from 'element-plus'
import { FolderOpened, SwitchButton } from '@element-plus/icons-vue'
import type { AppConfig, ThemeMode } from '@shared/types'
import { useNotesStore } from '@/stores/notes'
import { useSettingsStore } from '@/stores/settings'
import { formatBytes, prettyHotkey } from '@/utils/format'
import HotkeyInput from './HotkeyInput.vue'

const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{ (event: 'update:modelValue', value: boolean): void }>()

const settings = useSettingsStore()
const notes = useNotesStore()

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value)
})

const themeOptions: Array<{ value: ThemeMode; label: string; hint: string }> = [
  { value: 'light', label: '浅色', hint: '明亮清爽' },
  { value: 'dark', label: '深色', hint: '夜间护眼' },
  { value: 'system', label: '跟随系统', hint: '随 Windows 切换' }
]

async function patchConfig(patch: Partial<AppConfig>): Promise<void> {
  try {
    await settings.patch(patch)
  } catch (error) {
    ElMessage.error((error as Error).message)
  }
}

async function toggleAutoLaunch(value: boolean): Promise<void> {
  await patchConfig({ autoLaunch: value })
  ElMessage.success(value ? '已开启开机自启，将在托盘静默运行' : '已关闭开机自启')
}

async function applyHotkey(value: string): Promise<void> {
  try {
    const result = await settings.patch({ hotkey: value })
    if (!result.hotkeyRegistered) {
      ElMessage.error('这个组合被系统或其他软件占用了，已保留原来的快捷键')
      return
    }
    ElMessage.success(`唤醒快捷键已设为 ${prettyHotkey(result.config.hotkey)}`)
  } catch (error) {
    ElMessage.error((error as Error).message)
  }
}

async function resetHotkey(): Promise<void> {
  await applyHotkey('CommandOrControl+Alt+N')
}

async function changeStorage(): Promise<void> {
  try {
    const info = await settings.choose()
    if (!info) return
    await notes.load()
    ElMessage.success('存储目录已切换，便签已重新载入')
  } catch (error) {
    ElMessage.error(`切换失败：${(error as Error).message}`)
  }
}

async function changeTheme(theme: ThemeMode): Promise<void> {
  await settings.setTheme(theme)
}

function quitApp(): void {
  window.api.window.quit()
}
</script>

<template>
  <el-dialog v-model="visible" width="660px" align-center :show-close="true" class="settings-dialog">
    <template #header>
      <div class="dialog-title">
        <span>设置</span>
        <em>v{{ settings.version || '1.0.0' }}</em>
      </div>
    </template>

    <el-tabs class="settings-tabs">
      <el-tab-pane label="常规">
        <div class="panel">
          <div class="setting-row">
            <div class="setting-text">
              <h4>开机自动启动</h4>
              <p>登录 Windows 后在后台静默运行，随时用快捷键唤醒</p>
            </div>
            <el-switch
              :model-value="settings.config.autoLaunch"
              @update:model-value="toggleAutoLaunch"
            />
          </div>

          <div class="setting-row">
            <div class="setting-text">
              <h4>启动时隐藏窗口</h4>
              <p>随系统启动时只驻留托盘，不弹出界面打扰你</p>
            </div>
            <el-switch
              :model-value="settings.config.startHidden"
              @update:model-value="(value: string | number | boolean) => patchConfig({ startHidden: Boolean(value) })"
            />
          </div>

          <div class="setting-row">
            <div class="setting-text">
              <h4>窗口失焦自动隐藏</h4>
              <p>切到其他窗口时自动收起，适合随手记录后立刻回去工作</p>
            </div>
            <el-switch
              :model-value="settings.config.hideOnBlur"
              @update:model-value="(value: string | number | boolean) => patchConfig({ hideOnBlur: Boolean(value) })"
            />
          </div>
        </div>
      </el-tab-pane>

      <el-tab-pane label="快捷键">
        <div class="panel">
          <div class="setting-text">
            <h4>全局唤醒快捷键</h4>
            <p>在任何界面按下组合键，即可唤出 / 收起便签窗口</p>
          </div>
          <div class="hotkey-row">
            <HotkeyInput :model-value="settings.config.hotkey" @update:model-value="applyHotkey" />
            <el-button text @click="resetHotkey">恢复默认</el-button>
          </div>

          <el-divider />

          <div class="setting-text">
            <h4>应用内快捷键</h4>
            <p>窗口获得焦点时可用以下组合键</p>
          </div>
          <ul class="shortcut-list">
            <li><kbd>Ctrl</kbd><span>+</span><kbd>N</kbd><em>新建便签</em></li>
            <li><kbd>Ctrl</kbd><span>+</span><kbd>S</kbd><em>立即保存当前便签</em></li>
            <li><kbd>Ctrl</kbd><span>+</span><kbd>F</kbd><em>聚焦搜索框</em></li>
          </ul>
        </div>
      </el-tab-pane>

      <el-tab-pane label="存储">
        <div class="panel">
          <div class="setting-text">
            <h4>数据存储位置</h4>
            <p>便签以 Markdown 文本保存，任何编辑器都能直接打开、备份和迁移</p>
          </div>
          <el-input :model-value="settings.storage.dir ?? '尚未设置'" readonly class="path-input">
            <template #prefix>
              <el-icon><FolderOpened /></el-icon>
            </template>
          </el-input>
          <div class="storage-actions">
            <el-button type="primary" plain @click="changeStorage">更改目录</el-button>
            <el-button plain @click="settings.openStorageFolder()">打开文件夹</el-button>
          </div>

          <div class="stats">
            <div class="stat">
              <em>{{ settings.storage.noteCount }}</em>
              <span>便签</span>
            </div>
            <div class="stat">
              <em>{{ settings.storage.categoryCount }}</em>
              <span>分类</span>
            </div>
            <div class="stat">
              <em>{{ formatBytes(settings.storage.sizeBytes) }}</em>
              <span>占用空间</span>
            </div>
          </div>

          <div class="storage-hint">
            <p>目录结构：</p>
            <pre>notes/            每条便签一个 .md 文件
categories.json   分类与颜色
.trash/           最近删除的便签（可手动找回）</pre>
          </div>
        </div>
      </el-tab-pane>

      <el-tab-pane label="外观">
        <div class="panel">
          <div class="setting-text">
            <h4>主题外观</h4>
            <p>深色模式适合夜间使用，也可以跟随系统自动切换</p>
          </div>
          <el-radio-group :model-value="settings.config.theme" class="theme-group" @update:model-value="changeTheme">
            <el-radio v-for="option in themeOptions" :key="option.value" :value="option.value" border>
              <span class="theme-label">{{ option.label }}</span>
              <small>{{ option.hint }}</small>
            </el-radio>
          </el-radio-group>
        </div>
      </el-tab-pane>

      <el-tab-pane label="关于">
        <div class="panel about">
          <div class="about-head">
            <div class="about-logo">R</div>
            <div>
              <h3>Rawlins 便签</h3>
              <p>轻巧、安静、随手可用的桌面便签</p>
            </div>
          </div>
          <ul class="about-list">
            <li><span>版本</span><em>v{{ settings.version }}</em></li>
            <li><span>技术栈</span><em>Electron · Vue 3 · Element Plus · TypeScript</em></li>
            <li><span>数据格式</span><em>Markdown + JSON 纯文本</em></li>
            <li><span>唤醒快捷键</span><em>{{ prettyHotkey(settings.config.hotkey) }}</em></li>
          </ul>
          <el-button :icon="SwitchButton" plain @click="quitApp">退出应用</el-button>
        </div>
      </el-tab-pane>
    </el-tabs>
  </el-dialog>
</template>

<style scoped>
.dialog-title {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.dialog-title em {
  font-style: normal;
  font-size: 11.5px;
  color: var(--rn-text-3);
}

.settings-tabs :deep(.el-tabs__header) {
  margin-bottom: 4px;
}

.settings-tabs :deep(.el-tabs__nav-wrap) {
  padding: 0 4px;
}

.panel {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 8px 4px 4px;
  min-height: 322px;
}

.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding: 12px 14px;
  border: 1px solid var(--rn-line-soft);
  border-radius: var(--rn-radius-md);
  background: var(--rn-panel-soft);
}

.setting-text h4 {
  margin: 0 0 4px;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--rn-text);
}

.setting-text p {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--rn-text-3);
}

.hotkey-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.hotkey-row :deep(.el-input) {
  max-width: 320px;
}

.shortcut-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.shortcut-list li {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12.5px;
  color: var(--rn-text-3);
}

.shortcut-list em {
  margin-left: 8px;
  font-style: normal;
  color: var(--rn-text-2);
}

.shortcut-list kbd {
  min-width: 24px;
  padding: 2px 7px;
  border: 1px solid var(--rn-line);
  border-bottom-width: 2px;
  border-radius: 6px;
  background: var(--rn-panel-soft);
  font-family: 'Cascadia Code', Consolas, monospace;
  font-size: 11px;
  color: var(--rn-text-2);
  text-align: center;
}

.path-input :deep(.el-input__wrapper) {
  background: var(--rn-panel-soft);
  box-shadow: none;
}

.path-input :deep(.el-input__inner) {
  font-family: 'Cascadia Code', Consolas, monospace;
  font-size: 12px;
  color: var(--rn-text-2);
}

.storage-actions {
  display: flex;
  gap: 8px;
}

.stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}

.stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 12px 14px;
  border: 1px solid var(--rn-line-soft);
  border-radius: var(--rn-radius-md);
  background: var(--rn-panel-soft);
}

.stat em {
  font-style: normal;
  font-size: 18px;
  font-weight: 650;
  color: var(--rn-text);
}

.stat span {
  font-size: 11.5px;
  color: var(--rn-text-3);
}

.storage-hint {
  padding: 12px 14px;
  border-radius: var(--rn-radius-md);
  background: var(--rn-accent-soft);
}

.storage-hint p {
  margin: 0 0 6px;
  font-size: 12px;
  color: var(--rn-accent);
}

.storage-hint pre {
  margin: 0;
  font-family: 'Cascadia Code', Consolas, monospace;
  font-size: 11.5px;
  line-height: 1.7;
  color: var(--rn-text-2);
  white-space: pre-wrap;
}

.theme-group {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}

.theme-group :deep(.el-radio) {
  height: auto;
  margin: 0;
  padding: 14px 16px;
  border-radius: var(--rn-radius-md);
  background: var(--rn-panel-soft);
  align-items: flex-start;
}

.theme-group :deep(.el-radio__label) {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding-left: 8px;
}

.theme-label {
  font-size: 13.5px;
  font-weight: 600;
}

.theme-group small {
  font-size: 11.5px;
  color: var(--rn-text-3);
}

.about {
  gap: 18px;
}

.about-head {
  display: flex;
  align-items: center;
  gap: 14px;
}

.about-logo {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 14px;
  background: linear-gradient(135deg, var(--rn-accent), var(--rn-accent-2));
  color: #fff;
  font-size: 22px;
  font-weight: 700;
  box-shadow: 0 8px 20px rgba(91, 124, 250, 0.3);
}

.about-head h3 {
  margin: 0 0 2px;
  font-size: 15px;
}

.about-head p {
  margin: 0;
  font-size: 12.5px;
  color: var(--rn-text-3);
}

.about-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.about-list li {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  font-size: 12.5px;
  color: var(--rn-text-3);
}

.about-list em {
  font-style: normal;
  color: var(--rn-text-2);
  text-align: right;
}
</style>