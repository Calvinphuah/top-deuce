import { Application } from 'pixi.js'
import { loadDeckArt } from './decks'

/**
 * Gets the card table ready while the start screen shows. PixiJS downloads its renderer only
 * when the first table starts, which on a phone left the table empty for seconds after Deal.
 * Starting a tiny hidden app once pulls those files in early, so the real table draws at once.
 */
export async function warmUpTable() {
  // If the pictures can't load, the cards stay plain drawings, as in the table itself.
  loadDeckArt().catch(() => undefined)
  const app = new Application()
  try {
    await app.init({ width: 1, height: 1, backgroundAlpha: 0 })
    app.destroy(true)
  } catch {
    // Warming up is only a head start. If it fails, the table still loads when the game starts.
  }
}
