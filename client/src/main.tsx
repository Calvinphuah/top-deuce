import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Fonts ship with the app, so they work offline and no request goes to Google. Latin only:
// the suit symbols come from the phone's own fonts, as before.
import '@fontsource/abril-fatface/latin-400.css'
import '@fontsource/alegreya-sans/latin-500.css'
import '@fontsource/alegreya-sans/latin-700.css'
import '@fontsource/alegreya-sans/latin-800.css'
import '@fontsource/alegreya-sans/latin-900.css'
import { App } from './App'
import './App.css'
import { preloadSounds } from './sounds'
import { warmUpTable } from './table/warmUp'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Head starts, so the first Deal and the first sounds don't wait on downloads.
preloadSounds()
void warmUpTable()
