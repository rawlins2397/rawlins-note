<script setup lang="ts">
import { computed } from 'vue'
import { renderMarkdown } from '@/utils/format'

const props = defineProps<{ source: string }>()

const html = computed(() => renderMarkdown(props.source))
const display = computed(
  () => html.value || '<p class="rn-md-empty">左侧写下内容后，这里会实时预览 Markdown 效果。</p>'
)

function onPreviewClick(event: MouseEvent): void {
  const anchor = (event.target as HTMLElement | null)?.closest('a')
  if (!anchor) return
  event.preventDefault()
  const href = anchor.getAttribute('href') ?? ''
  if (/^https?:\/\//i.test(href)) void window.api.openExternal(href)
}
</script>

<template>
  <div class="rn-markdown rn-selectable" v-html="display" @click="onPreviewClick" />
</template>