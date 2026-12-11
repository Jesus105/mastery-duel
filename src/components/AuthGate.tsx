import { useState, FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { ONBOARDING_PRESETS, OnboardingPreset } from '../types';

interface Props {
  onSelectPresetBeforeAuth: (preset: OnboardingPreset) => void;
}

export default function AuthGate({ onSelectPresetBeforeAuth }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showAuthForm, setShowAuthForm] = useState(false);

  async function handleGuest(preset?: OnboardingPreset) {
    setError(null);
    if (preset) onSelectPresetBeforeAuth(preset);
    setLoading(preset ? preset.id : 'guest');
    const { error: err } = await supabase.auth.signInAnonymously();
    if (err) setError(err.message);
    setLoading(null);
  }

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading('login');
    const { error: err } = await supabase.auth.signInWithPassword({ email, password });
    if (err) setError(err.message);
    setLoading(null);
  }

  async function handleSignup() {
    setError(null);
    if (!email || password.length < 6) {
      setError('Ingresa un correo válido y contraseña de al menos 6 caracteres.');
      return;
    }
    setLoading('signup');
    const { error: err } = await supabase.auth.signUp({ email, password });
    if (err) setError(err.message);
    setLoading(null);
  }

  return (
    <div className="landing-shell">
      <nav className="nav">
        <div className="brand">
          <span className="brand-icon">AL</span>
          <span>Aprende lo que sea</span>
        </div>
        <div className="header-right">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              setShowAuthForm(true);
              setTimeout(() => {
                document.getElementById('account-box')?.scrollIntoView({ behavior: 'smooth' });
              }, 50);
            }}
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => handleGuest()}
            disabled={loading !== null}
          >
            {loading === 'guest' ? 'Entrando…' : 'Probar gratis →'}
          </button>
        </div>
      </nav>

      {/* HERO */}
      <section className="hero-grid">
        <div>
          <div className="hero-eyebrow">
            <span className="pulse-dot" /> Tutor adaptativo 1:1 multi-curso
          </div>
          <h1 className="hero-title">
            Domina lo que <span className="grad">de verdad te van a preguntar</span>.
          </h1>
          <p className="hero-sub">
            Lleva varios cursos a la vez — universidad, cambio de carrera o idiomas. Investigamos
            tu plan de estudios o vacantes reales, armamos tus ejes de estudio, absorbemos los
            <strong> exámenes muestra de tu profesor</strong> y tus PDFs, y te entrenamos con
            <strong> preguntas trampa + calibración de confianza</strong>.
          </p>

          <div className="hero-actions">
            <button
              type="button"
              className="btn btn-primary btn-lg btn-duo"
              onClick={() => handleGuest()}
              disabled={loading !== null}
            >
              {loading === 'guest' ? 'Creando tu espacio…' : '⚔️ Entrar como invitado (1 clic)'}
            </button>
            <button
              type="button"
              className="btn btn-lg"
              onClick={() => {
                setShowAuthForm(true);
                setTimeout(() => {
                  document.getElementById('account-box')?.scrollIntoView({ behavior: 'smooth' });
                }, 50);
              }}
            >
              Crear cuenta / Entrar
            </button>
          </div>
          {error && <div className="alert alert-error">{error}</div>}
        </div>

        {/* LIVE VISUAL PREVIEW CARD */}
        <div className="preview-card">
          <div className="preview-topbar">
            <span className="badge badge-accent">💼 Data Analyst → AI Engineer</span>
            <span className="badge badge-warn">🎯 Calibrado a vacantes</span>
          </div>

          <div className="preview-q">
            <div style={{ fontSize: '0.74rem', color: 'var(--accent)', marginBottom: 4 }}>
              PREGUNTA TRAMPA · EJE: ORQUESTACIÓN & DBT
            </div>
            En un modelo incremental de dbt con estrategia <code>merge</code>, el pipeline corre dos
            veces el mismo día sin <code>unique_key</code>. ¿Qué falla primero en producción?
          </div>

          <div className="preview-meter">
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
              <span>🎯 Apuesta tu confianza antes de responder</span>
              <strong style={{ color: 'var(--accent)' }}>85%</strong>
            </div>
            <div className="preview-bar-bg">
              <div className="preview-bar-fill" style={{ width: '85%' }} />
            </div>
            <div style={{ fontSize: '0.74rem', color: 'var(--muted)', marginTop: 6 }}>
              💡 Escalera de 5 pistas sin spoilear · 🪤 Detecta si caíste por exceso de confianza
            </div>
          </div>

          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10 }}>
            <div style={{ fontSize: '0.76rem', color: 'var(--muted)', marginBottom: 4 }}>
              TU SKILL MAP EN VIVO · READINESS 78%
            </div>
            <div className="preview-skill-row">
              <span>Python & LLMs</span>
              <span className="skill-bar">████████░░ 4/5</span>
            </div>
            <div className="preview-skill-row">
              <span>dbt & Airflow</span>
              <span className="skill-bar">██████░░░░ 3/5</span>
            </div>
            <div className="preview-skill-row">
              <span>Agentes & Evals</span>
              <span className="skill-bar">████░░░░░░ 2/5</span>
            </div>
          </div>
        </div>
      </section>

      {/* 3 REAL JOURNEYS */}
      <section>
        <div className="section-head">
          <h2>Aprende varias cosas al mismo tiempo — elige un ejemplo o crea el tuyo</h2>
          <p>
            Haz clic en cualquier ruta para entrar directo como invitado y generar tu tutor 1:1 en
            vivo.
          </p>
        </div>

        <div className="journey-grid">
          {ONBOARDING_PRESETS.map((p) => (
            <div key={p.id} className="journey-card">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <span className="badge badge-accent">{p.badge}</span>
                <span style={{ fontSize: '1.35rem' }}>{p.icon}</span>
              </div>
              <h3 style={{ margin: '2px 0 0', fontSize: '1.08rem' }}>{p.title}</h3>
              <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--muted)' }}>{p.hook}</p>
              <div className="pillar-mini-list">
                {p.previewPillars.map((item) => (
                  <span key={item} className="pillar-mini">
                    {item}
                  </span>
                ))}
              </div>
              <button
                type="button"
                className="btn btn-sm"
                style={{ marginTop: 'auto' }}
                onClick={() => handleGuest(p)}
                disabled={loading !== null}
              >
                {loading === p.id ? 'Preparando…' : 'Probar esta ruta →'}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section>
        <div className="section-head">
          <h2>Cómo funciona tu tutor 1:1</h2>
        </div>
        <div className="steps-grid">
          <div className="step-card">
            <div className="step-num">1</div>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>Cuéntanos tu meta</div>
            <div style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>
              Carrera universitaria, salto laboral o idioma. Puedes llevar varios cursos a la vez.
            </div>
          </div>
          <div className="step-card">
            <div className="step-num">2</div>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>Investigamos el mapa real</div>
            <div style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>
              Consultamos planes de estudio, roadmap.sh y vacantes para definir tus ejes exactos.
            </div>
          </div>
          <div className="step-card">
            <div className="step-num">3</div>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>Sube contenidos y exámenes</div>
            <div style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>
              Carga los exámenes muestra del profesor, guías PDF o enlaces para practicar al nivel
              real.
            </div>
          </div>
          <div className="step-card">
            <div className="step-num">4</div>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>Aprende y calibra</div>
            <div style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>
              Micro-lecciones interactivas estilo Duolingo (+30 XP), preguntas trampa, 5 pistas y
              repaso inteligente.
            </div>
          </div>
        </div>
      </section>

      {/* ACCOUNT BOX */}
      <section id="account-box" className="card" style={{ maxWidth: 680, width: '100%', margin: '0 auto' }}>
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: showAuthForm ? 12 : 0 }}>
          <div>
            <h3 style={{ margin: '0 0 2px' }}>Guarda todos tus cursos con tu cuenta</h3>
            <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--muted)' }}>
              También puedes entrar como invitado arriba y vincular tu correo después sin perder nada.
            </p>
          </div>
          {!showAuthForm && (
            <button type="button" className="btn btn-sm" onClick={() => setShowAuthForm(true)}>
              Usar correo
            </button>
          )}
        </div>

        {showAuthForm && (
          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="auth-grid">
              <input
                className="input"
                type="email"
                placeholder="tu@correo.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <input
                className="input"
                type="password"
                placeholder="Contraseña (mín. 6)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <div className="row">
              <button className="btn btn-primary" type="submit" disabled={loading !== null}>
                {loading === 'login' ? 'Entrando…' : 'Entrar'}
              </button>
              <button
                className="btn"
                type="button"
                onClick={handleSignup}
                disabled={loading !== null}
              >
                {loading === 'signup' ? 'Creando…' : 'Crear cuenta'}
              </button>
            </div>
          </form>
        )}
      </section>

      <footer className="footer">
        Construido en Supabase Builder Day CDMX · Supabase Auth · Edge Functions · pgvector ·
        Firecrawl · Claude Sonnet 5.5 · Vercel
      </footer>
    </div>
  );
}
