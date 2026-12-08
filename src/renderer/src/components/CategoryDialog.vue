<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { NOTE_COLORS } from '@shared/types'
import type { NoteColor } from '@shared/types'

const props = defineProps<{
  modelValue: boolean
  mode: 'create' | 'edit'
  initialName?: string
  initialColor?: NoteColor
}>()

const emit = defineEmits<{
  (event: 'update:modelValue', value: boolean): void
  (event: 'submit', payload: { name: string; color: NoteColor }): void
}>()

const form = reactive<{ name: string; color: NoteColor }>({ name: '', color: 'sky' })

watch(
  () => props.modelValue,
  (open) => {
    if (!open) return
    form.name = props.initialName ?? ''
    form.color = props.initialColor ?? 'sky'
  }
)

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value)
})

function submit(): void {
  const name = form.name.trim()
  if (!name) {
    ElMessage.warning('先给分类起个名字吧')
    return
  }
  emit('submit', { name, color: form.color })
  visible.value = false
}
</script>

<template>
  <el-dialog
    v-model="visible"
    :title="mode === 'create' ? '新建分类' : '编辑分类'"
    width="420px"
    align-center
    append-to-body
  >
    <el-form label-position="top" @submit.prevent="submit">
      <el-form-item label="分类名称">
        <el-input v-model="form.name" maxlength="12" show-word-limit placeholder="例如：读书笔记" @keyup.enter="submit" />
      </el-form-item>
      <el-form-item label="分类颜色">
        <div class="color-row">
          <button
            v-for="color in NOTE_COLORS"
            :key="color.value"
            type="button"
            class="color-chip"
            :class="{ active: form.color === color.value }"
            :title="color.label"
            @click="form.color = color.value"
          >
            <span class="color-dot" :style="{ background: color.hex }" />
          </button>
        </div>
      </el-form-item>
    </el-form>

    <template #footer>
      <el-button text @click="visible = false">取消</el-button>
      <el-button type="primary" @click="submit">{{ mode === 'create' ? '创建分类' : '保存修改' }}</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.color-row {
  display: flex;
  gap: 8px;
}

.color-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border: 1px solid var(--rn-line);
  border-radius: 12px;
  background: var(--rn-panel);
  cursor: pointer;
  transition:
    border-color 0.16s ease,
    transform 0.16s ease,
    box-shadow 0.16s ease;
}

.color-chip:hover {
  transform: translateY(-1px);
}

.color-chip.active {
  border-color: var(--rn-accent);
  box-shadow: 0 0 0 3px var(--rn-accent-soft);
}

.color-dot {
  width: 18px;
  height: 18px;
  border-radius: 50%;
}
</style>