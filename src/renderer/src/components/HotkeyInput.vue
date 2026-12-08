<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { prettyHotkey } from '@/utils/format'

const props = defineProps<{ modelValue: string }>()
const emit = defineEmits<{ (event: 'update:modelValue', value: string): void }>()

const capturing = ref(false)
const label = computed(() => (capturing.value ? '请按下新的快捷键组合…' : prettyHotkey(props.modelValue)))

const keyAliases: Record<string, string> = {
  ' ': 'Space',
  Escape: 'Esc',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  ArrowLeft: 'Left',
  ArrowRight: 'Right',
  Enter: 'Enter',
  Backspace: 'Backspace',
  Tab: 'Tab',
  Delete: 'Delete',
  Home: 'Home',
  End: 'End',
  PageUp: 'PageUp',
  PageDown: 'PageDown',
  Insert: 'Insert'
}

const modifierKeys = new Set(['Control', 'Alt', 'Shift', 'Meta'])

function normalizeKey(key: string): string | null {
  if (!key) return null
  const alias = keyAliases[key]
  if (alias) return alias
  if (/^F\d{1,2}$/.test(key)) return key
  if (key.length === 1) {
    const upper = key.toUpperCase()
    if (upper === '+') return 'Plus'
    if (upper === '-') return '-'
    if (/[A-Z0-9]/.test(upper)) return upper
  }
  return null
}

function onKeydown(event: KeyboardEvent): void {
  if (!capturing.value) return
  event.preventDefault()
  event.stopPropagation()

  if (event.key === 'Escape') {
    capturing.value = false
    return
  }
  if (modifierKeys.has(event.key)) return

  const key = normalizeKey(event.key)
  const modifiers: string[] = []
  if (event.ctrlKey) modifiers.push('Control')
  if (event.altKey) modifiers.push('Alt')
  if (event.shiftKey) modifiers.push('Shift')
  if (event.metaKey) modifiers.push('Super')

  if (!key) {
    ElMessage.warning('这个按键暂时不支持，换一个试试呢')
    return
  }
  if (!modifiers.length) {
    ElMessage.warning('请至少按下一个 Ctrl / Alt / Shift 修饰键')
    return
  }

  emit('update:modelValue', [...modifiers, key].join('+'))
  capturing.value = false
}
</script>

<template>
  <el-input
    class="hotkey-input"
    :model-value="label"
    readonly
    placeholder="点击后按下快捷键"
    @focus="capturing = true"
    @blur="capturing = false"
    @keydown="onKeydown"
  >
    <template #prefix>
      <span class="hotkey-dot" :class="{ live: capturing }" />
    </template>
  </el-input>
</template>

<style scoped>
.hotkey-input :deep(.el-input__inner) {
  font-family: 'Cascadia Code', Consolas, monospace;
  letter-spacing: 0.4px;
  cursor: pointer;
}

.hotkey-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--rn-line);
  transition: background-color 0.2s ease;
}

.hotkey-dot.live {
  background: var(--rn-accent);
  box-shadow: 0 0 0 4px var(--rn-accent-soft);
}
</style>