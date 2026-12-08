<script setup lang="ts">
import { Close, Minus, Setting } from '@element-plus/icons-vue'

defineEmits<{ (event: 'settings'): void }>()

function minimize(): void {
  window.api.window.minimize()
}

function hide(): void {
  window.api.window.hide()
}
</script>

<template>
  <header class="titlebar">
    <div class="brand">
      <svg class="logo" viewBox="0 0 36 36" aria-hidden="true">
        <defs>
          <linearGradient id="rnLogoGradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#5b7cfa" />
            <stop offset="100%" stop-color="#8a6bf6" />
          </linearGradient>
        </defs>
        <rect x="1" y="1" width="34" height="34" rx="10" fill="url(#rnLogoGradient)" />
        <path d="M10 11.5h16M10 18h12M10 24.5h8" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" opacity="0.95" />
        <circle cx="27" cy="26" r="3.2" fill="#ffffff" opacity="0.9" />
      </svg>
      <div class="brand-text">
        <span class="brand-name">Rawlins 便签</span>
        <span class="brand-slogan">随手记下，随时想起</span>
      </div>
    </div>

    <div class="titlebar-actions">
      <el-tooltip content="设置" placement="bottom" :show-after="450">
        <button class="win-btn" type="button" @click="$emit('settings')">
          <el-icon><Setting /></el-icon>
        </button>
      </el-tooltip>
      <span class="win-divider" />
      <el-tooltip content="最小化" placement="bottom" :show-after="450">
        <button class="win-btn" type="button" @click="minimize">
          <el-icon><Minus /></el-icon>
        </button>
      </el-tooltip>
      <el-tooltip content="隐藏到托盘" placement="bottom" :show-after="450">
        <button class="win-btn danger" type="button" @click="hide">
          <el-icon><Close /></el-icon>
        </button>
      </el-tooltip>
    </div>
  </header>
</template>

<style scoped>
.titlebar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 58px;
  padding: 0 12px 0 18px;
  -webkit-app-region: drag;
  flex: none;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.logo {
  width: 30px;
  height: 30px;
  border-radius: 10px;
  box-shadow: 0 4px 12px rgba(91, 124, 250, 0.28);
  flex: none;
}

.brand-text {
  display: flex;
  flex-direction: column;
  line-height: 1.25;
  min-width: 0;
}

.brand-name {
  font-size: 14.5px;
  font-weight: 600;
  letter-spacing: 0.3px;
}

.brand-slogan {
  font-size: 11.5px;
  color: var(--rn-text-3);
  letter-spacing: 0.2px;
}

.titlebar-actions {
  display: flex;
  align-items: center;
  gap: 2px;
  -webkit-app-region: no-drag;
}

.win-divider {
  width: 1px;
  height: 16px;
  margin: 0 6px;
  background: var(--rn-line);
}

.win-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 9px;
  background: transparent;
  color: var(--rn-text-2);
  cursor: pointer;
  transition:
    background-color 0.16s ease,
    color 0.16s ease;
}

.win-btn:hover {
  background: var(--rn-panel-soft);
  color: var(--rn-text);
}

.win-btn.danger:hover {
  background: rgba(240, 90, 110, 0.12);
  color: #e2485f;
}

.win-btn :deep(.el-icon) {
  font-size: 15px;
}
</style>