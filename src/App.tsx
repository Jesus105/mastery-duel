import { useEffect, useState, FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import AuthGate from './components/AuthGate';
import Duel from './components/Duel';
import Sources from './components/Sources';
import Progress from './components/Progress';

type Tab = 'duel' | 'sources' | 'progress';

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(true);
  const [tab, setTab] = useState<Tab>('duel');

  const [showUpgrade, setShowUpgrade] = useState(false);
  const [upEmail, setUpEmail] = useState('');
  const [upPass, setUpPass] = useState('');
  const [upMsg, setUpMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [upLoading, setUpLoading] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setChecking(false);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });
    return () => subscription.unsubscribe();
  }, []);

  async function handleUpgrade(e: FormEvent) {
    e.preventDefault();
    setUpMsg(null);
    setUpLoading(true);
    const { error } = await supabase.auth.updateUser({ email: upEmail, password: upPass });
    setUpLoading(false);
    if (error) {
      setUpMsg({ ok: false, text: error.message });
    } else {
      setUpMsg({ ok: true, text: '✓ ¡Cuenta vinculada! Tu progreso y fuentes ya están a salvo.' });
      setShowUpgrade(false);
      setUpEmail('');
      setUpPass('');
    }
  }

  if (checking) {
    return (
      <div className="app-shell" style={{ justifyContent: 'center', alignItems: 'center' }}>
        <span style={{ color: 'var(--muted)' }}>Cargando Mastery Duel…</span>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="app-shell">
        <AuthGate />
        <footer className="footer">
          Hecho con Supabase Auth · Edge Functions · pgvector + Claude
        </footer>
      </div>
    );
  }

  const isAnon = Boolean(session.user.is_anonymous);

  return (
    <div className="app-shell">
      <header className="header">
        <div className="brand">
          <span className="brand-icon">MD</span>
          <span>Mastery Duel</span>
        </div>

        <div className="header-right">
          <span className={`badge ${isAnon ? 'badge-warn' : 'badge-accent'}`}>
            {isAnon ? '👤 Invitado' : `✓ ${session.user.email}`}
          </span>
          {isAnon && (
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => setShowUpgrade((v) => !v)}
            >
              Guardar progreso
            </button>
          )}
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => supabase.auth.signOut()}
          >
            Salir
          </button>
        </div>
      </header>

      {isAnon && showUpgrade && (
        <form className="upgrade-bar" onSubmit={handleUpgrade}>
          <strong style={{ fontSize: '0.88rem' }}>Convierte tu sesión de invitado en cuenta:</strong>
          <input
            className="input"
            style={{ flex: 1, minWidth: 180, padding: '8px 10px' }}
            type="email"
            placeholder="tu@correo.com"
            value={upEmail}
            onChange={(e) => setUpEmail(e.target.value)}
            required
          />
          <input
            className="input"
            style={{ flex: 1, minWidth: 140, padding: '8px 10px' }}
            type="password"
            placeholder="Contraseña (mín. 6)"
            value={upPass}
            onChange={(e) => setUpPass(e.target.value)}
            required
          />
          <button type="submit" className="btn btn-sm btn-primary" disabled={upLoading}>
            {upLoading ? 'Guardando…' : 'Vincular'}
          </button>
        </form>
      )}

      {upMsg && (
        <div
          className={`alert ${upMsg.ok ? 'alert-ok' : 'alert-error'}`}
          style={{ marginTop: 0, marginBottom: 14 }}
        >
          {upMsg.text}
        </div>
      )}

      <nav className="tabs">
        <button
          type="button"
          className={`tab ${tab === 'duel' ? 'active' : ''}`}
          onClick={() => setTab('duel')}
        >
          ⚔️ Duelo
        </button>
        <button
          type="button"
          className={`tab ${tab === 'sources' ? 'active' : ''}`}
          onClick={() => setTab('sources')}
        >
          📚 Fuentes
        </button>
        <button
          type="button"
          className={`tab ${tab === 'progress' ? 'active' : ''}`}
          onClick={() => setTab('progress')}
        >
          📈 Progreso
        </button>
      </nav>

      <main>
        {tab === 'duel' && <Duel />}
        {tab === 'sources' && <Sources />}
        {tab === 'progress' && <Progress />}
      </main>

      <footer className="footer">
        Hecho con Supabase Auth · Edge Functions · pgvector + Claude
      </footer>
    </div>
  );
}
