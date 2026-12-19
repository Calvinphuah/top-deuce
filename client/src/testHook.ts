import { useEffect } from 'react'
import type { CardId, PlayerView } from '@big-two/shared'

/**
 * Cypress can't click inside the canvas, so in dev the app exposes a few "app actions"
 * on window. Never included in production builds.
 */
export interface BigTwoTestApi {
  view: () => PlayerView | null
  handOrder: () => CardId[]
  select: (ids: CardId[]) => void
  newGame: (seed: number) => void
}

declare global {
  interface Window {
    __bigTwo?: BigTwoTestApi
  }
}

export function useTestHook(api: BigTwoTestApi) {
  useEffect(() => {
    if (!import.meta.env.DEV) return
    window.__bigTwo = api
    return () => {
      delete window.__bigTwo
    }
  })
}
