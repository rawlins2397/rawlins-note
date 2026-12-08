import MarkdownIt from 'markdown-it'
import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'

dayjs.locale('zh-cn')

const md = new MarkdownIt({
  html: false,
  linkify: true,
  breaks: true,
  typographer: true
})

/** 渲染 Markdown 为安全的 HTML（禁用原始 HTML） */
export function renderMarkdown(source: string): string {
  if (!source.trim()) return ''
  return md.render(source)
}

/** 列表摘要：去掉常见 Markdown 记号，保留可读文本 */
export function excerpt(content: string, max = 88): string {
  const text = content
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/!\[[^\]]*]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s{0,3}>\s?/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/[*_~]{1,3}([^*_~]+)[*_~]{1,3}/g, '$1')
    .replace(/\n{2,}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (text.length <= max) return text
  return `${text.slice(0, max)}…`
}

/** 今日 / 昨天 / MM-DD / YYYY-MM-DD */
export function formatRelative(input: string): string {
  const time = dayjs(input)
  if (!time.isValid()) return ''
  const now = dayjs()
  if (time.isSame(now, 'day')) return time.format('HH:mm')
  if (time.isSame(now.subtract(1, 'day'), 'day')) return '昨天'
  if (time.isSame(now, 'year')) return time.format('MM-DD')
  return time.format('YYYY-MM-DD')
}

export function formatDateTime(input: string): string {
  const time = dayjs(input)
  return time.isValid() ? time.format('YYYY-MM-DD HH:mm') : ''
}

export function formatBytes(bytes: number): string {
  if (!bytes) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  const value = bytes / 1024 ** index
  return `${value >= 10 || index === 0 ? Math.round(value) : value.toFixed(1)} ${units[index]}`
}

/** 快捷键展示文案：CommandOrControl -> Ctrl */
export function prettyHotkey(accelerator: string): string {
  return accelerator
    .replace(/CommandOrControl|CmdOrCtrl/gi, 'Ctrl')
    .replace(/Command/gi, 'Cmd')
    .replace(/Control/gi, 'Ctrl')
    .replace(/\+/g, ' + ')
}

/** 中英混排的字符统计 */
export function countWords(text: string): number {
  const cjk = text.match(/[\u4e00-\u9fa5\u3040-\u30ff]/g)?.length ?? 0
  const words = text.replace(/[\u4e00-\u9fa5\u3040-\u30ff]/g, ' ').match(/[A-Za-z0-9_'-]+/g)?.length ?? 0
  return cjk + words
}

/** 将便签标题兜底为展示文本 */
export function displayTitle(title: string): string {
  return title.trim() || '无标题便签'
}