import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { IoHardwareChipOutline, IoCopyOutline, IoTrendingUp } from '../components/icons'
import { useAuth } from '../context/AuthContext'
import { api } from '../lib/api'
import type { AppMode } from '../lib/api'
import '../styles/copy.css'

const OPTIONS = [
  { mode: 'binary_options', Icon: IoTrendingUp, title: 'Opções Binárias', cta: 'Operar manual',
    lines: ['Operas tu mesmo, com gráfico ao vivo.', 'Rise/Fall, Touch e Accumulators na tua conta Deriv.'] },
  { mode: 'trade_bot', Icon: IoHardwareChipOutline, title: 'Trade Bot', cta: 'Operar com robôs',
    lines: ['Ligas a tua conta Deriv e escolhes um robô.', 'O robô opera por ti, com os teus parâmetros.'] },
  { mode: 'copy_trader', Icon: IoCopyOutline, title: 'Copy Trade', cta: 'Copiar traders',
    lines: ['As operações do trader escolhido são copiadas na tua conta.', 'Precisas de um PAT da Deriv com permissão Trade.'] },
] as const

export default function ModePage() {
  const navigate = useNavigate()
  const { isLocalAuthenticated, localUser } = useAuth()
  const [busy, setBusy] = useState<AppMode | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Ao voltar da Deriv com o botão "atrás", reactiva os botões
  useEffect(() => {
    const reset = () => setBusy(null)
    window.addEventListener('pageshow', reset)
    return () => window.removeEventListener('pageshow', reset)
  }, [])

  if (!isLocalAuthenticated) return <Navigate to="/" replace />

  const choose = async (mode: AppMode) => {
    setError(null)
    setBusy(mode)
    try {
      await api.setMode(mode).catch(() => null) // guardar a preferência não impede a entrada
      if (mode === 'binary_options') localStorage.setItem('afterDerivLogin', '/negociar')
      else localStorage.removeItem('afterDerivLogin')

      if (mode === 'copy_trader') return navigate('/copy-trade')
      if (localStorage.getItem('token')) {
        return navigate(mode === 'binary_options' ? '/negociar' : '/dashboard')
      }
      // Sem sessão Deriv: vai directamente para a autorização
      const { authUrl } = await api.startLogin()
      if (!authUrl) throw new Error('sem authUrl')
      window.location.href = authUrl
    } catch {
      setError('Não foi possível ligar à Deriv. Tenta novamente.')
      setBusy(null)
    }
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
          {OPTIONS.map(({ mode, Icon, title, cta, lines }) => (
            <button key={mode} className="card cp-mode-card" disabled={busy !== null} onClick={() => choose(mode)}>
              <span className="cp-mode-ico"><Icon size={22} /></span>
              <h2>{title}</h2>
              <ul>{lines.map((l) => <li key={l}>{l}</li>)}</ul>
              <span className="cp-mode-cta">{busy === mode ? 'A abrir…' : cta}</span>
            </button>
          ))}
        </div>
        {error && <p className="cp-form-err" style={{ textAlign: 'center' }}>{error}</p>}
      </div>
    </div>
  )
}
