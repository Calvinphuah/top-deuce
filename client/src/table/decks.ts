import { useEffect, useState } from 'react'
import { Assets, type Texture } from 'pixi.js'
import type { Rank } from '@big-two/shared'

/** The pictures one deck needs: its three court figures and its back. */
export interface DeckArt {
  jack: Texture
  queen: Texture
  king: Texture
  back: Texture
}

const PARTS = ['jack', 'queen', 'king', 'back'] as const
const COURT: Partial<Record<Rank, 'jack' | 'queen' | 'king'>> = {
  11: 'jack',
  12: 'queen',
  13: 'king',
}

const url = (part: (typeof PARTS)[number]) => `/decks/classic/${part}.png`

/** The picture for a jack, queen or king. Number cards have none. */
export const courtArt = (art: DeckArt | null, rank: Rank): Texture | null => {
  const part = COURT[rank]
  return art && part ? art[part] : null
}

/** Loads the deck's pictures. Pixi keeps them, so a second call returns the same ones at once. */
export async function loadDeckArt(): Promise<DeckArt> {
  const textures: Record<string, Texture> = await Assets.load<Texture>(PARTS.map(url))
  return {
    jack: textures[url('jack')]!,
    queen: textures[url('queen')]!,
    king: textures[url('king')]!,
    back: textures[url('back')]!,
  }
}

/** The deck's pictures. Null until they are ready; cards are plain drawings until then. */
export function useDeckArt(): DeckArt | null {
  const [art, setArt] = useState<DeckArt | null>(null)

  useEffect(() => {
    let current = true
    loadDeckArt()
      .then((loaded) => {
        if (current) setArt(loaded)
      })
      // If the pictures can't load, the cards stay as plain drawings and the game still works.
      .catch(() => undefined)
    return () => {
      current = false
    }
  }, [])

  return art
}
