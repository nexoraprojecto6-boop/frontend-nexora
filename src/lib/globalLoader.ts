// Loader global: fica visível até o backend responder (API e WebSocket)
import { API_BASE_URL } from './env'

let bars = 0
let blocks = 0

const style = document.createElement('style')
style.textContent = `
#gl-bar{position:fixed;left:0;right:0;top:env(safe-area-inset-top,0px);height:3px;z-index:99999;display:none;pointer-events:none;
 background:linear-gradient(90deg,transparent,#d9b871,transparent);background-size:50% 100%;background-repeat:no-repeat;animation:gl-slide 1s linear infinite}
#gl-block{position:fixed;inset:0;z-index:99998;display:none;place-items:center;background:rgba(4,8,15,.55);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
#gl-block i{width:44px;height:44px;border-radius:50%;border:3px solid rgba(217,184,113,.2);border-top-color:#d9b871;animation:gl-spin .8s linear infinite}
@keyframes gl-slide{from{background-position:-100% 0}to{background-position:200% 0}}
@keyframes gl-spin{to{transform:rotate(360deg)}}`
const bar = document.createElement('div')
bar.id = 'gl-bar'
const block = document.createElement('div')
block.id = 'gl-block'
block.setAttribute('role', 'status')
block.setAttribute('aria-label', 'A processar')
block.appendChild(document.createElement('i'))
document.head.appendChild(style)
document.body.append(bar, block)

function begin(blocking: boolean): () => void {
  bars++
  if (blocking) blocks++
  paint()
  let done = false
  return () => {
    if (done) return
    done = true
    bars--
    if (blocking) blocks--
    paint()
  }
}
function paint() {
  bar.style.display = bars > 0 ? 'block' : 'none'
  block.style.display = blocks > 0 ? 'grid' : 'none'
}

// Chamadas à API (ignora verificações de fundo)
const SILENT = ['/health', '/api/online-count']
const realFetch = window.fetch.bind(window)
window.fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  const path = url.replace(API_BASE_URL, '')
  if (!url.startsWith(API_BASE_URL) || path === '/' || SILENT.some((s) => path.startsWith(s))) {
    return realFetch(input, init)
  }
  const end = begin((init?.method ?? 'GET').toUpperCase() !== 'GET')
  try { return await realFetch(input, init) } finally { end() }
}

// Operações por WebSocket
const REPLY: Record<string, string> = {
  manual_buy: 'manual_buy_result', start_catalog_bot: 'bot_created', stop_bot: 'bot_stopped',
  pause_bot: 'bot_paused', resume_bot: 'bot_resumed', switch_account: 'authenticated',
}
const realSend = WebSocket.prototype.send
WebSocket.prototype.send = function (this: WebSocket, data) {
  let expected: string | undefined
  try { if (typeof data === 'string') expected = REPLY[JSON.parse(data).type] } catch { /* não é JSON */ }
  if (expected && this.readyState === WebSocket.OPEN) {
    const end = begin(true)
    const finish = () => {
      end()
      clearTimeout(timer)
      this.removeEventListener('message', onMessage)
      this.removeEventListener('close', finish)
    }
    const onMessage = (e: MessageEvent) => {
      try {
        const type = JSON.parse(e.data).type
        if (type === expected || type === 'error') finish()
      } catch { /* ignorar */ }
    }
    const timer = setTimeout(finish, 30_000)
    this.addEventListener('message', onMessage)
    this.addEventListener('close', finish)
  }
  realSend.call(this, data)
}
