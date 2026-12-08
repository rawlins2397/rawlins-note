/// <reference types="vite/client" />

import type { RawlinsApi } from '@shared/types'

declare global {
  interface Window {
    api: RawlinsApi
  }
}

declare module '*.vue' {
  import type { DefineComponent } from 'vue'

  const component: DefineComponent<Record<string, unknown>, Record<string, unknown>, unknown>
  export default component
}

export {}