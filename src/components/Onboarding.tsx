import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Course, Mode, ONBOARDING_PRESETS, OnboardingPreset } from '../types';

interface Props {
  initialPreset?: OnboardingPreset | null;
  canCancel?: boolean;
  onCancel?: () => void;
  onCreated: (course: Course) => void;
}

const MODE_OPTIONS: { id: Mode; icon: string; title: string; desc: string }[] = [
  {
    id: 'exam',
    icon: '🎓',
    title: 'Universidad / Examen',
    desc: 'Investigamos tu plan de estudios y entrenamos con exámenes muestra del profe.',
  },
  {
    id: 'career',
    icon: '💼',
    title: 'Salto de Carrera',
    desc: 'Consultamos roadmap.sh y vacantes reales para atacar solo tus brechas.',
  },
  {
    id: 'hobby',
    icon: '🌱',
    title: 'Idioma / Meta Personal',
    desc: 'Ejes prácticos y directos para avanzar a tu ritmo sin relleno.',
  },
];

export default function Onboarding({ initialPreset, canCancel, onCancel, onCreated }: Props) {
  const [mode, setMode] = useState<Mode>(initialPreset?.mode || 'career');
  const [goal, setGoal] = useState(initialPreset?.goal || '');
  const [profileContext, setProfileContext] = useState(initialPreset?.profileContext || '');
  const [referenceUrl, setReferenceUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [stageMsg, setStageMsg] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialPreset) {
      setMode(initialPreset.mode);
      setGoal(initialPreset.goal);
      setProfileContext(initialPreset.profileContext);
    }
  }, [initialPreset]);

  function applyPreset(p: OnboardingPreset) {
    setMode(p.mode);
    setGoal(p.goal);
    setProfileContext(p.profileContext);
    setError(null);
  }

  async function handleCreate() {
    if (!goal.trim()) {
      setError('Cuéntanos qué estudias o qué quieres dominar (o elige una plantilla rápida).');
      return;
    }
    setError(null);
    setLoading(true);
    setStageMsg(
      mode === 'exam'
        ? '🔎 Investigando el plan de estudios oficial y materias clave…'
        : mode === 'career'
        ? '🔎 Consultando roadmap.sh y vacantes reales para detectar tus brechas…'
        : '🔎 Diseñando tus ejes prácticos de estudio…'
    );

    const timer = setTimeout(() => {
      setStageMsg('🧠 Armando tus ejes de estudio personalizados y guardando tu curso…');
    }, 5500);

    const { data, error: err } = await supabase.functions.invoke('onboard', {
      body: {
        mode,
        goal: goal.trim(),
        profile_context: profileContext.trim(),
        reference_url: referenceUrl.trim() || undefined,
      },
    });

    clearTimeout(timer);
    setLoading(false);

    if (err || data?.error) {
      setError(data?.error || err?.message || 'No se pudo generar tu curso. Intenta de nuevo.');
      return;
    }
    if (data?.course) {
      onCreated(data.course as Course);
    }
  }

  return (
    <div className="card card-highlight" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div>
          <span className="badge badge-accent">✨ Nuevo tutor 1:1</span>
          <h2 style={{ margin: '8px 0 4px', fontSize: '1.45rem' }}>
            ¿Qué quieres dominar ahora?
          </h2>
          <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--muted)' }}>
            Puedes tener varios cursos activos a la vez. Investigamos el temario o las vacantes
            reales y te armamos ejes de estudio concretos.
          </p>
        </div>
        {canCancel && onCancel && (
          <button type="button" className="btn btn-sm" onClick={onCancel} disabled={loading}>
            Cancelar
          </button>
        )}
      </div>

      {/* Quick presets */}
      <div>
        <div style={{ fontSize: '0.8rem', color: 'var(--muted)', marginBottom: 8 }}>
          Ejemplos listos para probar en 1 clic:
        </div>
        <div className="chips" style={{ margin: 0 }}>
          {ONBOARDING_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`chip ${goal === p.goal ? 'active' : ''}`}
              onClick={() => applyPreset(p)}
              disabled={loading}
            >
              {p.icon} {p.title}
            </button>
          ))}
        </div>
      </div>

      {/* Mode cards */}
      <div className="mode-grid" style={{ marginBottom: 0 }}>
        {MODE_OPTIONS.map((m) => (
          <button
            key={m.id}
            type="button"
            className={`mode-card ${mode === m.id ? 'selected' : ''}`}
            onClick={() => setMode(m.id)}
            disabled={loading}
          >
            <div className="mode-title">
              {m.icon} {m.title}
            </div>
            <div className="mode-desc">{m.desc}</div>
          </button>
        ))}
      </div>

      {/* Form */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div>
          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>
            1. ¿Qué estudias o cuál es tu objetivo?
          </label>
          <input
            className="input"
            placeholder={
              mode === 'exam'
                ? 'Ej: Estudio Medicina en la FacMed, 1er semestre'
                : mode === 'career'
                ? 'Ej: Soy Data Analyst y quiero ser AI Engineer'
                : 'Ej: Quiero aprender italiano para viajar en 5 semanas'
            }
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            disabled={loading}
          />
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>
            2. ¿Qué ya dominas o qué contexto tiene tu reto? (opcional)
          </label>
          <textarea
            className="textarea"
            style={{ minHeight: 76 }}
            placeholder={
              mode === 'career'
                ? 'Ej: Domino SQL y dashboards; me falta experiencia con LLMs, dbt, Airflow y automatizaciones'
                : mode === 'exam'
                ? 'Ej: Mis parciales son en 4 semanas y el profe pone casos clínicos con trampas'
                : 'Ej: Tengo 20 minutos al día y quiero hablar en situaciones reales'
            }
            value={profileContext}
            onChange={(e) => setProfileContext(e.target.value)}
            disabled={loading}
          />
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>
            3. Enlace a tu plan de estudios, roadmap o vacante (opcional)
          </label>
          <input
            className="input"
            placeholder="https://... (si lo dejas vacío, lo investigamos automáticamente)"
            value={referenceUrl}
            onChange={(e) => setReferenceUrl(e.target.value)}
            disabled={loading}
          />
        </div>
      </div>

      {loading && (
        <div className="alert alert-ok" style={{ marginTop: 0 }}>
          {stageMsg}
        </div>
      )}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button
          type="button"
          className="btn btn-primary btn-lg"
          onClick={handleCreate}
          disabled={loading}
        >
          {loading ? 'Investigando y construyendo tu plan…' : '✨ Investigar y armar mi tutor 1:1 →'}
        </button>
      </div>
    </div>
  );
}
