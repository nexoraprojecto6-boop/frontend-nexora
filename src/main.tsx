import { createRoot } from 'react-dom/client'
import './lib/globalLoader'
import './styles/index.css'
import App from './App'
import './styles/theme.css' // depois do App, para ter prioridade
import { startBackendKeepAlive } from './lib/wake'
import { startTranslation } from './lib/translate'

const fonts = document.createElement('link')
fonts.rel = 'stylesheet'
fonts.href = 'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100..125,500..700&family=IBM+Plex+Mono:wght@500;600&family=IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Sans+Condensed:wght@600;700&display=swap'
document.head.appendChild(fonts)

startBackendKeepAlive()
startTranslation()

// Sem StrictMode: o duplo arranque abria dois WebSockets.
createRoot(document.getElementById('root')!).render(<App />)
