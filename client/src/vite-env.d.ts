/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "1" builds the game to run inside the browser, with no server. */
  readonly VITE_OFFLINE?: string
}
