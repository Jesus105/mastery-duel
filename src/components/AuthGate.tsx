import { useState, FormEvent } from 'react';
import { supabase } from '../lib/supabase';

export default function AuthGate() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleGuest() {
    setError(null);
    setLoading('guest');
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
    <div className="auth-wrap">
      <div className="hero">
        <span className="badge badge-accent">⚡ Supabase Auth · Edge Functions · pgvector + Claude</span>
        <h1>Mastery Duel</h1>
        <p>
          <strong>¿Sabes lo que crees que sabes?</strong> Tu tutor IA te lanza preguntas trampa
          sobre TUS fuentes. Apuesta tu confianza antes de responder y descubre dónde te engaña tu
          intuición.
        </p>

        <div className="bullet-grid">
          <div className="bullet-item">
            <strong>🪤 Preguntas trampa reales</strong>
            <br />
            Estilo profesor, entrevista técnica o práctica real con escalera de 5 pistas.
          </div>
          <div className="bullet-item">
            <strong>📚 RAG tipo NotebookLM</strong>
            <br />
            Sube tu PDF o scrapea URLs con Firecrawl y guárdalo en pgvector.
          </div>
          <div className="bullet-item">
            <strong>📈 Skill Map + SM-2</strong>
            <br />
            Mide tu calibración, Readiness Index y convierte tus fallos en repaso espaciado.
          </div>
        </div>

        <button
          className="btn btn-primary"
          style={{ width: '100%', padding: '14px 18px', fontSize: '1.02rem' }}
          onClick={handleGuest}
          disabled={loading !== null}
        >
          {loading === 'guest' ? 'Creando sesión de invitado…' : '⚔️ Entrar como invitado (1 clic)'}
        </button>
      </div>

      <div className="card">
        <h3 style={{ margin: '0 0 6px' }}>O inicia sesión / crea tu cuenta</h3>
        <p style={{ margin: '0 0 14px', fontSize: '0.88rem', color: 'var(--muted)' }}>
          Conserva tus fuentes vectoriales, tu Skill Map y tus tarjetas de repaso SM-2 en cualquier
          dispositivo.
        </p>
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
            <button className="btn" type="submit" disabled={loading !== null}>
              {loading === 'login' ? 'Entrando…' : 'Entrar'}
            </button>
            <button
              className="btn"
              type="button"
              onClick={handleSignup}
              disabled={loading !== null}
            >
              {loading === 'signup' ? 'Creando cuenta…' : 'Crear cuenta'}
            </button>
          </div>
        </form>
        {error && <div className="alert alert-error">{error}</div>}
      </div>
    </div>
  );
}
