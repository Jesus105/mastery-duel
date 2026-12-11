import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Course } from '../types';

interface LessonStep {
  badge: string;
  heading: string;
  body: string;
  example: string;
  tip: string;
}

interface LessonCheck {
  prompt: string;
  options: string[];
  correct_index: number;
  feedback: string;
}

interface LessonData {
  title: string;
  xp: number;
  steps: LessonStep[];
  checks: LessonCheck[];
  citations?: string[];
  used_sources?: number;
}

interface Props {
  course: Course | null;
  initialTopic?: string;
  onGoToDuel: (topic: string) => void;
}

export default function LessonView({ course, initialTopic, onGoToDuel }: Props) {
  const [topic, setTopic] = useState(
    initialTopic || course?.pillars?.[0]?.starter_topic || course?.pillars?.[0]?.name || ''
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lesson, setLesson] = useState<LessonData | null>(null);
  const [cursor, setCursor] = useState(0); // 0..steps.length-1 = learn, steps.length..total-1 = checks, total = done
  const [chosen, setChosen] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);

  useEffect(() => {
    const nextTopic =
      initialTopic || course?.pillars?.[0]?.starter_topic || course?.pillars?.[0]?.name || '';
    setTopic(nextTopic);
    setLesson(null);
    setCursor(0);
    setChosen(null);
    setCorrectCount(0);
  }, [course?.id, initialTopic]);

  async function startLesson(overrideTopic?: string) {
    const t = (overrideTopic ?? topic).trim();
    if (!t) {
      setError('Elige un eje o escribe un tema para empezar tu micro-lección.');
      return;
    }
    if (overrideTopic) setTopic(overrideTopic);
    setError(null);
    setLoading(true);
    setLesson(null);
    setCursor(0);
    setChosen(null);
    setCorrectCount(0);

    const { data, error: err } = await supabase.functions.invoke('tutor', {
      body: {
        action: 'lesson',
        topic: t,
        mode: course?.mode || 'career',
        course_id: course?.id || null,
        course_title: course?.title || '',
      },
    });

    setLoading(false);
    if (err || data?.error) {
      setError(data?.error || err?.message || 'No se pudo generar la lección.');
      return;
    }
    if (!Array.isArray(data?.steps) || data.steps.length === 0) {
      setError('Respuesta incompleta de la lección. Intenta de nuevo.');
      return;
    }
    setLesson(data as LessonData);
  }

  async function handleCheckOption(check: LessonCheck, idx: number) {
    if (chosen !== null) return;
    setChosen(idx);
    const ok = idx === check.correct_index;
    if (ok) setCorrectCount((c) => c + 1);
    await supabase.from('attempts').insert({
      course_id: course?.id || null,
      topic: topic.trim(),
      mode: course?.mode || 'career',
      question: `[Lección] ${check.prompt}`,
      correct: ok,
      confidence: 70,
      hints_used: 0,
    });
  }

  const chips =
    course?.pillars?.map((p) => p.starter_topic || p.name) || [
      'SQL window functions',
      'Insuficiencia cardiaca',
      'Italiano: passato prossimo',
    ];

  const stepsLen = lesson?.steps?.length || 0;
  const checksLen = lesson?.checks?.length || 0;
  const totalSlides = stepsLen + checksLen;
  const progressPct =
    totalSlides === 0 ? 0 : Math.min(100, Math.round((cursor / totalSlides) * 100));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card">
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
          <div>
            <strong style={{ fontSize: '1.05rem' }}>📖 Aprende paso a paso (estilo Duolingo)</strong>
            <div style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>
              Micro-lecciones de 3 minutos con ejemplos concretos y mini-retos inmediatos.
            </div>
          </div>
          <span className="badge badge-accent">+30 XP por lección</span>
        </div>

        <input
          className="input"
          placeholder="¿Qué tema quieres aprender hoy?"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
        />

        <div className="chips">
          {chips.map((c) => (
            <button
              key={c}
              type="button"
              className={`chip ${topic === c ? 'active' : ''}`}
              onClick={() => setTopic(c)}
            >
              {c}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="btn btn-primary btn-duo"
          style={{ width: '100%' }}
          onClick={() => startLesson()}
          disabled={loading}
        >
          {loading ? 'Preparando tu lección interactiva…' : '🚀 Empezar micro-lección (3 min)'}
        </button>

        {error && <div className="alert alert-error">{error}</div>}
      </div>

      {lesson && (
        <div className="card card-highlight">
          {/* Duolingo-style segmented progress bar */}
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
            <strong style={{ fontSize: '0.96rem' }}>{lesson.title}</strong>
            <span className="badge badge-accent">
              {cursor >= totalSlides ? '¡Completada!' : `Paso ${cursor + 1} de ${totalSlides}`}
            </span>
          </div>
          <div className="duo-progress-track">
            <div className="duo-progress-fill" style={{ width: `${Math.max(8, progressPct)}%` }} />
          </div>

          {/* Learning step */}
          {cursor < stepsLen && (
            <div className="lesson-slide">
              <span className="badge badge-warn">{lesson.steps[cursor].badge || 'Concepto clave'}</span>
              <h3 style={{ margin: '10px 0 8px', fontSize: '1.3rem' }}>
                {lesson.steps[cursor].heading}
              </h3>
              <p style={{ margin: '0 0 14px', fontSize: '1rem', color: '#e2e8f0' }}>
                {lesson.steps[cursor].body}
              </p>

              <div className="lesson-example">
                <div style={{ fontSize: '0.75rem', color: 'var(--accent)', fontWeight: 700, marginBottom: 4 }}>
                  EJEMPLO CONCRETO
                </div>
                <div style={{ whiteSpace: 'pre-wrap' }}>{lesson.steps[cursor].example}</div>
              </div>

              <div className="lesson-tip">
                💡 <strong>Regla rápida:</strong> {lesson.steps[cursor].tip}
              </div>

              <div className="row" style={{ justifyContent: 'space-between', marginTop: 18 }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={cursor === 0}
                  onClick={() => setCursor((c) => Math.max(0, c - 1))}
                >
                  ← Anterior
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-duo"
                  onClick={() => setCursor((c) => c + 1)}
                >
                  {cursor === stepsLen - 1 ? 'Ir al mini-reto →' : 'Continuar →'}
                </button>
              </div>
            </div>
          )}

          {/* Mini-check */}
          {cursor >= stepsLen && cursor < totalSlides && (() => {
            const check = lesson.checks[cursor - stepsLen];
            const isOk = chosen === check.correct_index;
            return (
              <div className="lesson-slide">
                <span className="badge badge-accent">
                  ⚡ Mini-reto {cursor - stepsLen + 1} de {checksLen}
                </span>
                <h3 style={{ margin: '10px 0 14px', fontSize: '1.15rem' }}>{check.prompt}</h3>

                <div className="options-list">
                  {check.options.map((opt, idx) => {
                    let cls = 'option-btn';
                    if (chosen !== null) {
                      if (idx === check.correct_index) cls += ' opt-correct';
                      else if (idx === chosen) cls += ' opt-wrong';
                    }
                    return (
                      <button
                        key={idx}
                        type="button"
                        className={cls}
                        disabled={chosen !== null}
                        onClick={() => handleCheckOption(check, idx)}
                      >
                        <span className="option-letter">{String.fromCharCode(65 + idx)}</span>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>

                {chosen !== null && (
                  <div className={`result-panel ${isOk ? 'ok' : 'fail'}`}>
                    <strong>{isOk ? '✅ ¡Exacto! +15 XP' : '💡 Buen intento — mira la clave:'}</strong>
                    <p style={{ margin: '6px 0 12px', fontSize: '0.92rem' }}>{check.feedback}</p>
                    <button
                      type="button"
                      className="btn btn-primary btn-duo"
                      onClick={() => {
                        setChosen(null);
                        setCursor((c) => c + 1);
                      }}
                    >
                      {cursor + 1 >= totalSlides ? 'Terminar lección 🎉' : 'Siguiente reto →'}
                    </button>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Celebration */}
          {cursor >= totalSlides && (
            <div className="lesson-complete">
              <div style={{ fontSize: '2.4rem', marginBottom: 6 }}>🎉</div>
              <h3 style={{ margin: '0 0 6px', fontSize: '1.4rem' }}>
                ¡Lección completada! +{lesson.xp || 30} XP
              </h3>
              <p style={{ margin: '0 0 16px', color: '#cbd5e1' }}>
                Acertaste {correctCount}/{checksLen} mini-retos en <strong>{topic}</strong>. Ahora
                pon a prueba si de verdad no caes en una pregunta trampa.
              </p>
              <div className="row" style={{ justifyContent: 'center' }}>
                <button
                  type="button"
                  className="btn btn-primary btn-duo"
                  onClick={() => onGoToDuel(topic)}
                >
                  ⚔️ Probarme con pregunta trampa →
                </button>
                <button type="button" className="btn" onClick={() => startLesson()}>
                  Nueva lección
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
