import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import type { AppConfig, ConfigPatchResult, StorageInfo, ThemeMode } from '@shared/types'

const FALLBACK: AppConfig = {
  storageDir: null,
  autoLaunch: true,
  startHidden: true,
  hideOnBlur: false,
  hotkey: 'CommandOrControl+Alt+N',
  theme: 'light'
}

export const useSettingsStore = defineStore('settings', () => {
  const api = window.api

  const config = ref<AppConfig>({ ...FALLBACK })
  const storage = ref<StorageInfo>({
    dir: null,
    noteCount: 0,
    categoryCount: 0,
    sizeBytes: 0,
    configured: false
  })
  const version = ref('')
  const ready = ref(false)
  const systemDark = ref(window.matchMedia('(prefers-color-scheme: dark)').matches)

  const isDark = computed(
    () => config.value.theme === 'dark' || (config.value.theme === 'system' && systemDark.value)
  )
  const hasStorage = computed(() => Boolean(config.value.storageDir))

  function applyTheme(): void {
    document.documentElement.classList.toggle('dark', isDark.value)
  }

  watch(isDark, applyTheme, { immediate: true })

  async function init(): Promise<void> {
    config.value = await api.config.get()
    version.value = await api.version()
    storage.value = await api.storage.info()

    const media = window.matchMedia('(prefers-color-scheme: dark)')
    media.addEventListener('change', (event) => {
      systemDark.value = event.matches
    })

    applyTheme()
    ready.value = true
  }

  async function refreshStorage(): Promise<void> {
    storage.value = await api.storage.info()
  }

  async function patch(patchValue: Partial<AppConfig>): Promise<ConfigPatchResult> {
    const result = await api.config.patch(patchValue)
    config.value = result.config
    applyTheme()
    return result
  }

  async function setTheme(theme: ThemeMode): Promise<void> {
    await patch({ theme })
  }

  async function setup(dir: string): Promise<StorageInfo> {
    storage.value = await api.storage.setup(dir)
    config.value = await api.config.get()
    return storage.value
  }

  async function choose(): Promise<StorageInfo | null> {
    const info = await api.storage.choose()
    if (info) {
      storage.value = info
      config.value = await api.config.get()
    }
    return info
  }

  async function openStorageFolder(): Promise<void> {
    await api.storage.open()
  }

  return {
    config,
    storage,
    version,
    ready,
    isDark,
    hasStorage,
    init,
    refreshStorage,
    patch,
    setTheme,
    setup,
    choose,
    openStorageFolder
  }
})