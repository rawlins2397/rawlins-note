<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { ArrowLeft, ArrowRight, Check, FolderOpened } from '@element-plus/icons-vue'
import { useNotesStore } from '@/stores/notes'
import { useSettingsStore } from '@/stores/settings'
import { prettyHotkey } from '@/utils/format'
import HotkeyInput from './HotkeyInput.vue'

const emit = defineEmits<{ (event: 'done'): void }>()

const settings = useSettingsStore()
const notes = useNotesStore()

const step = ref(0)
const storagePath = ref('')
const defaultPath = ref('')
const autoLaunch = ref(true)
const startHidden = ref(true)
const hotkey = ref('CommandOrControl+Alt+N')
const submitting = ref(false)

const steps = ['存储位置', '启动方式', '完成']

onMounted(async () => {
  defaultPath.value = await window.api.storage.defaultPath()
  storagePath.value = defaultPath.value
  autoLaunch.value = settings.config.autoLaunch
  startHidden.value = settings.config.startHidden
  hotkey.value = settings.config.hotkey
})

async function pickFolder(): Promise<void> {
  const picked = await window.api.storage.pickDirectory(storagePath.value || defaultPath.value)
  if (picked) storagePath.value = picked
}

function useDefault(): void {
  storagePath.value = defaultPath.value
}

function next(): void {
  if (step.value === 0 && !storagePath.value.trim()) {
    ElMessage.warning('先选择一个存储便签的文件夹吧')
    return
  }
  step.value = Math.min(step.value + 1, 2)
}

function prev(): void {
  step.value = Math.max(step.value - 1, 0)
}

async function finish(): Promise<void> {
  if (submitting.value) return
  submitting.value = true
  try {
    await settings.setup(storagePath.value.trim() || defaultPath.value)
    const result = await settings.patch({
      autoLaunch: autoLaunch.value,
      startHidden: startHidden.value,
      hotkey: hotkey.value
    })
    if (!result.hotkeyRegistered) {
      ElMessage.warning('快捷键被占用，已回退为默认组合，可在设置中调整')
    }
    await notes.load()
    emit('done')
    ElMessage.success('一切就绪，开始记录吧')
  } catch (error) {
    ElMessage.error(`初始化失败：${(error as Error).message}`)
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="setup-wrap">
    <div class="setup-card">
      <aside class="setup-aside">
        <div class="aside-brand">
          <div class="aside-logo">R</div>
          <div>
            <h1>Rawlins 便签</h1>
            <p>轻巧优雅的桌面便签</p>
          </div>
        </div>

        <ul class="feature-list">
          <li>
            <span class="feature-icon">⌘</span>
            <div>
              <strong>一键唤醒</strong>
              <p>全局快捷键随时唤出，记完即走</p>
            </div>
          </li>
          <li>
            <span class="feature-icon">✎</span>
            <div>
              <strong>纯文本存储</strong>
              <p>每条便签一个 Markdown 文件，随时迁移</p>
            </div>
          </li>
          <li>
            <span class="feature-icon">◔</span>
            <div>
              <strong>安静驻留</strong>
              <p>开机后台运行，不打扰你的工作节奏</p>
            </div>
          </li>
        </ul>

        <p class="aside-foot">首次使用需要几步简单设置</p>
      </aside>

      <main class="setup-main">
        <el-steps :active="step" :align-center="false" class="setup-steps">
          <el-step v-for="title in steps" :key="title" :title="title" />
        </el-steps>

        <div class="setup-body">
          <section v-if="step === 0" class="step-pane">
            <h2>选择便签存放的位置</h2>
            <p class="step-desc">所有便签都会以文本文件写进这个文件夹，你也可以随时在设置里更换。</p>

            <el-input :model-value="storagePath" readonly size="large" class="path-box">
              <template #prefix>
                <el-icon><FolderOpened /></el-icon>
              </template>
            </el-input>

            <div class="step-actions">
              <el-button type="primary" plain @click="pickFolder">选择文件夹</el-button>
              <el-button text @click="useDefault">使用默认位置</el-button>
            </div>

            <p class="step-hint">默认位置：{{ defaultPath }}</p>
          </section>

          <section v-else-if="step === 1" class="step-pane">
            <h2>选择启动与唤醒方式</h2>
            <p class="step-desc">推荐打开开机自启并在后台静默运行，需要时用快捷键唤出。</p>

            <div class="switch-row">
              <div class="switch-text">
                <strong>开机自动启动</strong>
                <p>随 Windows 登录启动，无需手动打开</p>
              </div>
              <el-switch v-model="autoLaunch" />
            </div>

            <div class="switch-row">
              <div class="switch-text">
                <strong>启动时隐藏窗口</strong>
                <p>启动后只驻留系统托盘，不弹窗打扰</p>
              </div>
              <el-switch v-model="startHidden" />
            </div>

            <div class="hotkey-block">
              <div class="switch-text">
                <strong>全局唤醒快捷键</strong>
                <p>点击输入框后直接按下组合键即可修改</p>
              </div>
              <HotkeyInput v-model="hotkey" />
              <p class="step-hint">当前：{{ prettyHotkey(hotkey) }}</p>
            </div>
          </section>

          <section v-else class="step-pane done-pane">
            <div class="done-mark">
              <el-icon><Check /></el-icon>
            </div>
            <h2>准备就绪</h2>
            <p class="step-desc">下面是你的便签配置，之后都能在设置里修改。</p>

            <ul class="summary">
              <li><span>存储位置</span><em>{{ storagePath }}</em></li>
              <li><span>开机自启</span><em>{{ autoLaunch ? '已开启' : '未开启' }}</em></li>
              <li><span>启动后隐藏</span><em>{{ startHidden ? '是（托盘静默）' : '否（直接显示窗口）' }}</em></li>
              <li><span>唤醒快捷键</span><em>{{ prettyHotkey(hotkey) }}</em></li>
            </ul>
          </section>
        </div>

        <footer class="setup-footer">
          <el-button v-if="step > 0" text :icon="ArrowLeft" @click="prev">上一步</el-button>
          <span class="footer-spacer" />
          <el-button v-if="step < 2" type="primary" :loading="submitting" @click="next">
            继续
            <el-icon class="el-icon--right"><ArrowRight /></el-icon>
          </el-button>
          <el-button v-else type="primary" :loading="submitting" @click="finish">开始使用</el-button>
        </footer>
      </main>
    </div>
  </div>
</template>

<style scoped>
.setup-wrap {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  padding: 0 26px 30px;
  min-height: 0;
}

.setup-card {
  display: flex;
  width: min(880px, 100%);
  min-height: 480px;
  border-radius: 24px;
  background: var(--rn-panel);
  border: 1px solid var(--rn-line-soft);
  box-shadow: var(--rn-shadow-lg);
  overflow: hidden;
}

.setup-aside {
  display: flex;
  flex-direction: column;
  gap: 26px;
  width: 300px;
  flex: none;
  padding: 30px 26px;
  background: linear-gradient(160deg, #5b7cfa 0%, #7b6bf0 55%, #9a6cf0 100%);
  color: #fff;
}

.aside-brand {
  display: flex;
  align-items: center;
  gap: 12px;
}

.aside-logo {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 13px;
  background: rgba(255, 255, 255, 0.22);
  border: 1px solid rgba(255, 255, 255, 0.4);
  font-size: 20px;
  font-weight: 700;
}

.aside-brand h1 {
  margin: 0;
  font-size: 17px;
  letter-spacing: 0.3px;
}

.aside-brand p {
  margin: 2px 0 0;
  font-size: 12px;
  opacity: 0.72;
}

.feature-list {
  display: flex;
  flex-direction: column;
  gap: 18px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.feature-list li {
  display: flex;
  gap: 12px;
}

.feature-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  flex: none;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.18);
  font-size: 15px;
}

.feature-list strong {
  font-size: 13px;
  font-weight: 600;
}

.feature-list p {
  margin: 3px 0 0;
  font-size: 11.5px;
  line-height: 1.6;
  opacity: 0.75;
}

.aside-foot {
  margin: auto 0 0;
  font-size: 11.5px;
  opacity: 0.65;
}

.setup-main {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  padding: 24px 28px 18px;
}

.setup-steps {
  flex: none;
}

.setup-steps :deep(.el-step__title) {
  font-size: 12px;
}

.setup-steps :deep(.el-step__head.is-process) {
  color: var(--rn-accent);
  border-color: var(--rn-accent);
}

.setup-body {
  flex: 1;
  display: flex;
  min-height: 0;
  padding: 18px 2px 0;
}

.step-pane {
  display: flex;
  flex-direction: column;
  gap: 14px;
  width: 100%;
}

.step-pane h2 {
  margin: 0;
  font-size: 18px;
  font-weight: 650;
  letter-spacing: 0.2px;
}

.step-desc {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--rn-text-3);
}

.path-box :deep(.el-input__wrapper) {
  background: var(--rn-panel-soft);
  box-shadow: none;
  padding: 4px 12px;
}

.path-box :deep(.el-input__inner) {
  font-family: 'Cascadia Code', Consolas, monospace;
  font-size: 12.5px;
  color: var(--rn-text-2);
}

.step-actions {
  display: flex;
  gap: 8px;
}

.step-hint {
  margin: 0;
  font-size: 11.5px;
  color: var(--rn-text-3);
  word-break: break-all;
}

.switch-row,
.hotkey-block {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 13px 16px;
  border: 1px solid var(--rn-line-soft);
  border-radius: var(--rn-radius-md);
  background: var(--rn-panel-soft);
}

.hotkey-block {
  flex-wrap: wrap;
  align-items: flex-start;
}

.hotkey-block :deep(.el-input) {
  width: 210px;
  margin-left: auto;
}

.switch-text strong {
  font-size: 13px;
  font-weight: 600;
}

.switch-text p {
  margin: 3px 0 0;
  font-size: 11.5px;
  color: var(--rn-text-3);
}

.done-pane {
  align-items: flex-start;
}

.done-mark {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 46px;
  height: 46px;
  border-radius: 50%;
  background: var(--rn-accent-soft);
  color: var(--rn-accent);
  font-size: 22px;
}

.summary {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  margin: 4px 0 0;
  padding: 14px 16px;
  list-style: none;
  border-radius: var(--rn-radius-md);
  background: var(--rn-panel-soft);
  border: 1px solid var(--rn-line-soft);
}

.summary li {
  display: flex;
  justify-content: space-between;
  gap: 18px;
  font-size: 12.5px;
  color: var(--rn-text-3);
}

.summary em {
  font-style: normal;
  color: var(--rn-text-2);
  text-align: right;
  word-break: break-all;
}

.setup-footer {
  display: flex;
  align-items: center;
  padding-top: 14px;
  border-top: 1px solid var(--rn-line-soft);
  flex: none;
}

.footer-spacer {
  flex: 1;
}
</style>