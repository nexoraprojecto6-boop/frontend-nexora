// Tradução da plataforma (Google Translate), escolhida pelas bandeiras. Original: português.
const KEY = 'nexora_lang'
const LANG: Record<string, string> = { ao: 'pt', br: 'pt', pt: 'pt', us: 'en', es: 'es' }
const TRADING = /^\/(dashboard|negociar|operar-manual)/

export function savedFlag(): string {
  try { return localStorage.getItem(KEY) || 'ao' } catch { return 'ao' }
}

function setCookie(lang: string) {
  const value = lang === 'pt' ? 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 GMT' : `googtrans=/pt/${lang}`
  document.cookie = `${value}; path=/`
  document.cookie = `${value}; path=/; domain=.${location.hostname.replace(/^www\./, '')}`
}

export function chooseFlag(code: string) {
  try { localStorage.setItem(KEY, code) } catch { /* sem armazenamento */ }
  setCookie(LANG[code] ?? 'pt')
  location.reload()
}

// Números nunca são traduzidos (senão o React deixa de os atualizar no ecrã).
// Nas páginas de trading, os botões também não.
function protect(el: Element) {
  const own = Array.from(el.childNodes).some(
    (n) => n.nodeType === 3 && !!n.textContent?.trim() && (/\d/.test(n.textContent) || !/\p{L}/u.test(n.textContent)))
  if (own || (el.tagName === 'BUTTON' && TRADING.test(location.pathname))) el.setAttribute('translate', 'no')
  for (const child of Array.from(el.children)) protect(child)
}

export function startTranslation() {
  const lang = LANG[savedFlag()] ?? 'pt'
  if (lang === 'pt') return
  setCookie(lang)
  document.documentElement.lang = 'pt'

  // Evita o erro conhecido do React quando o tradutor move nós de texto.
  const remove = Node.prototype.removeChild
  Node.prototype.removeChild = function <T extends Node>(this: Node, child: T): T {
    return child.parentNode === this ? (remove.call(this, child) as T) : child
  }
  const insert = Node.prototype.insertBefore
  Node.prototype.insertBefore = function <T extends Node>(this: Node, node: T, ref: Node | null): T {
    return insert.call(this, node, ref && ref.parentNode !== this ? null : ref) as T
  }

  new MutationObserver((list) => {
    for (const m of list) m.addedNodes.forEach((n) => {
      const el = n.nodeType === 1 ? (n as Element) : n.parentElement
      if (el && el.tagName !== 'FONT') protect(el)
    })
  }).observe(document.getElementById('root')!, { childList: true, subtree: true })

  const w = window as any
  w.nexoraTranslate = () => new w.google.translate.TranslateElement({ pageLanguage: 'pt', autoDisplay: false }, 'gt')
  const box = document.createElement('div')
  box.id = 'gt'
  box.hidden = true
  const script = document.createElement('script')
  script.src = 'https://translate.google.com/translate_a/element.js?cb=nexoraTranslate'
  document.body.append(box, script)
}
