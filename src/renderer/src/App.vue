<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import AppTitleBar from './components/AppTitleBar.vue'
import SideBar from './components/SideBar.vue'
import NoteList from './components/NoteList.vue'
import NoteEditor from './components/NoteEditor.vue'
import SettingsDialog from './components/SettingsDialog.vue'
import SetupWizard from './components/SetupWizard.vue'
import { useNotesStore } from './stores/notes'
import { useSettingsStore } from './stores/settings'

const settings = useSettingsStore()
const notes = useNotesStore()

const settingsVisible = ref(false)
const ready = ref(false)
const listRef = ref<{ focusSearch: () => void } | null>(null)

const needsSetup = computed(() => ready.value && !settings.hasStorage)

let disposers: Array<() => void> = []

onMounted(async () => {
  try {
    await settings.init()
    if (settings.hasStorage) await notes.load()
    ready.value = true
  } catch (error) {
    ready.value = true
    ElMessage.error(`初始化失败：${(error as Error).message}`)
  }

  disposers = [
    window.api.onQuickCreate(() => void quickCreate()),
    window.api.onOpenSettings(() => {
      settingsVisible.value = true
    }),
    window.api.onOpenRequest(() => void notes.flush())
  ]

  window.addEventListener('keydown', onKeydown)
  window.addEventListener('blur', onWindowBlur)
})

onBeforeUnmount(() => {
  disposers.forEach((dispose) => dispose())
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('blur', onWindowBlur)
})

async function quickCreate(): Promise<void> {
  try {
    settingsVisible.value = false
    await notes.create()
    void nextTick(() => {
      document.querySelector<HTMLInputElement>('.title-input input')?.focus()
    })
  } catch (error) {
    ElMessage.error((error as Error).message)
  }
}

async function onSetupDone(): Promise<void> {
  await settings.refreshStorage()
  await notes.load()
}

function onKeydown(event: KeyboardEvent): void {
  if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return
  const key = event.key.toLowerCase()

  if (key === 'n') {
    event.preventDefault()
    void quickCreate()
    return
  }
  if (key === 's') {
    event.preventDefault()
    void notes.flush().then(() => ElMessage.success('当前便签已保存'))
    return
  }
  if (key === 'f') {
    event.preventDefault()
    listRef.value?.focusSearch()
  }
}

function onWindowBlur(): void {
  void notes.flush()
}
</script>

<template>
  <div class="rn-app">
    <AppTitleBar @settings="settingsVisible = true" />

    <div v-if="!ready" class="boot">
      <div class="boot-logo">R</div>
      <p>正在打开便签本…</p>
    </div>

    <SetupWizard v-else-if="needsSetup" @done="onSetupDone" />

    <div v-else class="rn-body">
      <SideBar @settings="settingsVisible = true" />
      <NoteList ref="listRef" />
      <NoteEditor />
    </div>

    <SettingsDialog v-model="settingsVisible" />
  </div>
</template>

<style scoped>
.boot {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: var(--rn-text-3);
  font-size: 12.5px;
}

.boot-logo {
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
  box-shadow: 0 10px 24px rgba(91, 124, 250, 0.3);
  animation: bootPulse 1.6s ease-in-out infinite;
}

@keyframes bootPulse {
  0%,
  100% {
    transform: scale(1);
    opacity: 1;
  }
  50% {
    transform: scale(0.94);
    opacity: 0.85;
  }
}
</style>