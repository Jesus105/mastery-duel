import { useEffect, useState, FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { supabase } from './lib/supabase';
import { Course, OnboardingPreset } from './types';
import AuthGate from './components/AuthGate';
import Onboarding from './components/Onboarding';
import PlanView from './components/PlanView';
import LessonView from './components/LessonView';
import Duel from './components/Duel';
import Sources from './components/Sources';
import Progress from './components/Progress';

type Tab = 'plan' | 'learn' | 'duel' | 'sources' | 'progress';

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(true);

  const [courses, setCourses] = useState<Course[]>([]);
  const [loadingCourses, setLoadingCourses] = useState(false);
  const [activeCourseId, setActiveCourseId] = useState<string | null>(null);
  const [creatingCourse, setCreatingCourse] = useState(false);
  const [pendingPreset, setPendingPreset] = useState<OnboardingPreset | null>(null);

  const [tab, setTab] = useState<Tab>('plan');
  const [duelTopic, setDuelTopic] = useState<string | undefined>(undefined);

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

  async function loadCourses() {
    setLoadingCourses(true);
    const { data } = await supabase
      .from('courses')
      .select('*')
      .order('created_at', { ascending: false });
    const list = (data as Course[]) || [];
    setCourses(list);
    if (list.length > 0 && !activeCourseId) {
      setActiveCourseId(list[0].id);
    }
    setLoadingCourses(false);
  }

  useEffect(() => {
    if (session) {
      loadCourses();
    } else {
      setCourses([]);
      setActiveCourseId(null);
      setCreatingCourse(false);
    }
  }, [session?.user?.id]);

  async function handleUpgrade(e: FormEvent) {
    e.preventDefault();
    setUpMsg(null);
    setUpLoading(true);
    const { error } = await supabase.auth.updateUser({ email: upEmail, password: upPass });
    setUpLoading(false);
    if (error) {
      setUpMsg({ ok: false, text: error.message });
    } else {
      setUpMsg({ ok: true, text: '✓ ¡Cuenta vinculada! Todos tus cursos y contenidos están guardados.' });
      setShowUpgrade(false);
      setUpEmail('');
      setUpPass('');
    }
  }

  function handleCourseCreated(course: Course) {
    setCourses((prev) => [course, ...prev]);
    setActiveCourseId(course.id);
    setCreatingCourse(false);
    setPendingPreset(null);
    setTab('plan');
  }

  function handleLearnPillar(topic: string) {
    setDuelTopic(topic);
    setTab('learn');
  }

  function handlePracticePillar(topic: string) {
    setDuelTopic(topic);
    setTab('duel');
  }

  const activeCourse = courses.find((c) => c.id === activeCourseId) || courses[0] || null;
  const showOnboarding = !loadingCourses && (creatingCourse || courses.length === 0);

  if (checking) {
    return (
      <div className="app-shell" style={{ justifyContent: 'center', alignItems: 'center' }}>
        <span style={{ color: 'var(--muted)' }}>Cargando Aprende lo que sea…</span>
        <Analytics />
        <SpeedInsights />
      </div>
    );
  }

  if (!session) {
    return (
      <>
        <AuthGate
          onSelectPresetBeforeAuth={(preset) => {
            setPendingPreset(preset);
            setCreatingCourse(true);
          }}
        />
        <Analytics />
        <SpeedInsights />
      </>
    );
  }

  const isAnon = Boolean(session.user.is_anonymous);

  return (
    <div className="app-shell">
      <header className="nav" style={{ marginBottom: 12 }}>
        <div className="brand">
          <span className="brand-icon">AL</span>
          <span>Aprende lo que sea</span>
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
          style={{ marginTop: 0, marginBottom: 12 }}
        >
          {upMsg.text}
        </div>
      )}

      {/* MULTI-COURSE BAR */}
      <div className="course-bar">
        {courses.map((c) => {
          const icon = c.mode === 'exam' ? '🎓' : c.mode === 'career' ? '💼' : '🌱';
          return (
            <button
              key={c.id}
              type="button"
              className={`course-pill ${!showOnboarding && activeCourse?.id === c.id ? 'active' : ''}`}
              onClick={() => {
                setActiveCourseId(c.id);
                setCreatingCourse(false);
                setDuelTopic(undefined);
              }}
            >
              <span>{icon}</span>
              <span>{c.title}</span>
            </button>
          );
        })}
        <button
          type="button"
          className={`course-pill course-pill-add ${showOnboarding ? 'active' : ''}`}
          onClick={() => {
            setPendingPreset(null);
            setCreatingCourse(true);
          }}
        >
          + Nuevo curso
        </button>
      </div>

      {loadingCourses ? (
        <div className="card">Cargando tus cursos…</div>
      ) : showOnboarding ? (
        <Onboarding
          initialPreset={pendingPreset}
          canCancel={courses.length > 0}
          onCancel={() => setCreatingCourse(false)}
          onCreated={handleCourseCreated}
        />
      ) : (
        <>
          <nav className="tabs">
            <button
              type="button"
              className={`tab ${tab === 'plan' ? 'active' : ''}`}
              onClick={() => setTab('plan')}
            >
              🗺️ Plan y Ejes
            </button>
            <button
              type="button"
              className={`tab ${tab === 'learn' ? 'active' : ''}`}
              onClick={() => setTab('learn')}
            >
              📖 Aprender
            </button>
            <button
              type="button"
              className={`tab ${tab === 'duel' ? 'active' : ''}`}
              onClick={() => setTab('duel')}
            >
              ⚔️ Preguntas Trampa
            </button>
            <button
              type="button"
              className={`tab ${tab === 'sources' ? 'active' : ''}`}
              onClick={() => setTab('sources')}
            >
              📂 Contenidos y Exámenes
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
            {tab === 'plan' && activeCourse && (
              <PlanView
                course={activeCourse}
                onLearnPillar={handleLearnPillar}
                onPracticePillar={handlePracticePillar}
                onGoToContents={() => setTab('sources')}
              />
            )}
            {tab === 'learn' && (
              <LessonView
                course={activeCourse}
                initialTopic={duelTopic}
                onGoToDuel={handlePracticePillar}
              />
            )}
            {tab === 'duel' && <Duel course={activeCourse} initialTopic={duelTopic} />}
            {tab === 'sources' && <Sources course={activeCourse} />}
            {tab === 'progress' && <Progress course={activeCourse} />}
          </main>
        </>
      )}

      <footer className="footer">
        Aprende lo que sea · Supabase Auth · Edge Functions · pgvector · Firecrawl · Claude Sonnet 5.5 ·
        Vercel
      </footer>
      <Analytics />
      <SpeedInsights />
    </div>
  );
}
