import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { IoHardwareChipOutline, IoCopyOutline, IoTrendingUp } from 'react-icons/io5'
import { useAuth } from '../context/AuthContext'
import { api, HttpError } from '../lib/api'
import type { AppMode } from '../lib/api'
import '../styles/copy.css'

// Destino do Trade Bot: o fluxo que já existia (OAuth Deriv → dashboard de robôs).
const tradeBotPath = () => (localStorage.getItem('token') ? '/dashboard' : '/connect-deriv')

// Opções Binárias: a página Operar Manual (/negociar). Também precisa de sessão
// Deriv; sem ela passa pelo OAuth e o CallbackPage volta a /negociar.
const binaryPath = () => (localStorage.getItem('token') ? '/negociar' : '/connect-deriv')

const pathFor = (mode: AppMode) => {
  try {
    if (mode === 'binary_options') localStorage.setItem('afterDerivLogin', '/negociar')
    else localStorage.removeItem('afterDerivLogin')
  } catch { /* sem localStorage: segue para o dashboard */ }
  if (mode === 'copy_trader') return '/copy-trade'
  return mode === 'binary_options' ? binaryPath() : tradeBotPath()
}

export default function ModePage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { isLocalAuthenticated, localUser, logoutLocal } = useAuth()

  const switching = params.get('trocar') === '1'
  const [checking, setChecking] = useState(!switching)
  const [busy, setBusy] = useState<AppMode | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Sem sessão local não há nada para escolher.
  useEffect(() => {
    if (!isLocalAuthenticated) navigate('/', { replace: true })
  }, [isLocalAuthenticated, navigate])

  // Já escolheu antes (e não pediu para trocar)? Segue direto para a área dele.
  useEffect(() => {
    if (switching || !isLocalAuthenticated) return
    let active = true
    api.getLocalMe()
      .then(({ user }) => {
        if (!active) return
        const mode = (user as { mode?: AppMode | null }).mode
        if (mode === 'copy_trader' || mode === 'trade_bot' || mode === 'binary_options') {
          navigate(pathFor(mode), { replace: true })
        } else {
          setChecking(false)
        }
      })
      .catch((e) => {
        if (!active) return
        if (e instanceof HttpError && e.status === 401) {
          logoutLocal()
          navigate('/', { replace: true })
          return
        }
        setChecking(false) // rede em baixo: mostra a escolha na mesma
      })
    return () => { active = false }
  }, [switching, isLocalAuthenticated, navigate, logoutLocal])

  const choose = async (mode: AppMode) => {
    setError(null)
    setBusy(mode)
    try {
      await api.setMode(mode)
      navigate(pathFor(mode), { replace: true })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível guardar a escolha. Tenta outra vez.')
      setBusy(null)
    }
  }

  if (checking) {
    return (
      <div style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: 32, height: 32, border: '2px solid var(--blue-hi)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
      </div>
    )
  }

  const firstName = localUser?.fullName?.trim().split(/\s+/)[0]

  return (
    <div className="cp-mode-page">
      <div className="cp-mode-in fade-in">
        <div className="cp-mode-hero">
          <span className="brand-text brand-text--md">NEXORA FOREX</span>
          <h1>{firstName ? `${firstName}, como queres operar?` : 'Como queres operar?'}</h1>
          <p className="cp-muted">Podes mudar de área quando quiseres.</p>
        </div>

        <div className="cp-mode-grid">
          <button className="card cp-mode-card" disabled={busy !== null} onClick={() => choose('trade_bot')}>
            <span className="cp-mode-ico"><IoHardwareChipOutline size={22} /></span>
            <h2>Trade Bot</h2>
            <ul>
              <li>Ligas a tua conta Deriv e escolhes um robô.</li>
              <li>O robô opera por ti, com os teus parâmetros.</li>
            </ul>
            <span className="cp-mode-cta">{busy === 'trade_bot' ? 'A abrir…' : 'Operar com robôs'}</span>
          </button>

          <button className="card cp-mode-card" disabled={busy !== null} onClick={() => choose('copy_trader')}>
            <span className="cp-mode-ico"><IoCopyOutline size={22} /></span>
            <h2>Copy Trade</h2>
            <ul>
              <li>Escolhes um trader da lista e as operações dele são copiadas na tua conta.</li>
              <li>Precisas de um PAT da Deriv com permissão Trade.</li>
            </ul>
            <span className="cp-mode-cta">{busy === 'copy_trader' ? 'A abrir…' : 'Copiar traders'}</span>
          </button>

          <button className="card cp-mode-card" disabled={busy !== null} onClick={() => choose('binary_options')}>
            <span className="cp-mode-ico"><IoTrendingUp size={22} /></span>
            <h2>Opções Binárias</h2>
            <ul>
              <li>Operas tu mesmo, com gráfico ao vivo.</li>
              <li>Rise/Fall, Touch e Accumulators na tua conta Deriv.</li>
            </ul>
            <span className="cp-mode-cta">{busy === 'binary_options' ? 'A abrir…' : 'Operar manual'}</span>
          </button>
        </div>

        {error && <p className="cp-form-err" style={{ textAlign: 'center' }}>{error}</p>}
      </div>
    </div>
  )
}
