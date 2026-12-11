import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Course, Mode } from '../types';

type Difficulty = 'normal' | 'dificil';

interface TutorQuestion {
  question: string;
  options: string[];
  correct_index: number;
  bloom: string;
  trap: string;
  hints: string[];
  explanation: string;
  citations: string[];
  card?: { prompt: string; answer: string };
  used_sources?: number;
  used_exam_sample?: boolean;
}

interface Props {
  course: Course | null;
  initialTopic?: string;
}

const DEFAULT_CHIPS = [
  'SQL window functions',
  'Insuficiencia cardiaca',
  'Italiano: passato prossimo',
  'dbt modelos incrementales',
];

export default function Duel({ course, initialTopic }: Props) {
  const [mode, setMode] = useState<Mode>(course?.mode || 'career');
  const [topic, setTopic] = useState(
    initialTopic || course?.pillars?.[0]?.starter_topic || course?.pillars?.[0]?.name || 'SQL window functions'
  );
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [q, setQ] = useState<TutorQuestion | null>(null);
  const [confidence, setConfidence] = useState(50);
  const [confidenceSet, setConfidenceSet] = useState(false);
  const [hintsShown, setHintsShown] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const [sessionStats, setSessionStats] = useState<{ ok: number; total: number; errSum: number }>({
    ok: 0,
    total: 0,
    errSum: 0,
  });

  useEffect(() => {
    if (course) setMode(course.mode);
    if (initialTopic) {
      setTopic(initialTopic);
    } else if (course?.pillars?.[0]) {
      setTopic(course.pillars[0].starter_topic || course.pillars[0].name);
    }
    setQ(null);
    setSelected(null);
    setHintsShown(0);
    setConfidenceSet(false);
  }, [course?.id, initialTopic]);

  async function generateQuestion(overrideTopic?: string) {
    const activeTopic = (overrideTopic ?? topic).trim();
    if (!activeTopic) {
      setError('Escribe un tema o selecciona uno de tus ejes de estudio.');
      return;
    }
    if (overrideTopic) setTopic(overrideTopic);
    setError(null);
    setLoading(true);
    setQ(null);
    setSelected(null);
    setHintsShown(0);
    setConfidence(50);
    setConfidenceSet(false);

    const { data, error: err } = await supabase.functions.invoke('tutor', {
      body: {
        topic: activeTopic,
        mode,
        difficulty,
        course_id: course?.id || null,
        course_title: course?.title || '',
      },
    });

    setLoading(false);
    if (err || data?.error) {
      setError(data?.error || err?.message || 'Error al generar la pregunta.');
      return;
    }
    if (!data?.question || !Array.isArray(data?.options)) {
      setError('Respuesta inesperada del tutor. Intenta de nuevo.');
      return;
    }
    setQ(data as TutorQuestion);
  }

  async function handleAnswer(idx: number) {
    if (!q || selected !== null || !confidenceSet) return;
    setSelected(idx);
    const correct = idx === q.correct_index;

    const absErr = Math.abs(confidence / 100 - (correct ? 1 : 0));
    setSessionStats((prev) => ({
      ok: prev.ok + (correct ? 1 : 0),
      total: prev.total + 1,
      errSum: prev.errSum + absErr,
    }));

    setSaving(true);
    await supabase.from('attempts').insert({
      course_id: course?.id || null,
      topic: topic.trim(),
      mode,
      question: q.question,
      correct,
      confidence,
      hints_used: hintsShown,
    });

    if (!correct && q.card?.prompt && q.card?.answer) {
      await supabase.from('cards').insert({
        course_id: course?.id || null,
        topic: topic.trim(),
        prompt: q.card.prompt,
        answer: q.card.answer,
      });
    }
    setSaving(false);
  }

  const sessionCal =
    sessionStats.total === 0
      ? null
      : Math.max(0, Math.min(100, Math.round(100 - (sessionStats.errSum / sessionStats.total) * 100)));

  const answered = selected !== null;
  const isCorrect = answered && q ? selected === q.correct_index : false;

  const chips =
    course?.pillars && course.pillars.length > 0
      ? course.pillars.map((p) => p.starter_topic || p.name)
      : DEFAULT_CHIPS;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {sessionStats.total > 0 && (
        <div className="stats-strip" style={{ marginBottom: 0 }}>
          <div className="stat-card">
            <div className="stat-label">Aciertos de sesión</div>
            <div className="stat-value">
              {sessionStats.ok}/{sessionStats.total}
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Calibración de sesión</div>
            <div className="stat-value">{sessionCal}%</div>
          </div>
        </div>
      )}

      <div className="card">
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
          <div>
            <strong style={{ fontSize: '1.02rem' }}>
              ⚔️ Entrenamiento con preguntas trampa
            </strong>
            <div style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>
              {course
                ? `Curso activo: ${course.title} · elige un eje o escribe cualquier tema`
                : 'Elige un tema para poner a prueba tu criterio real'}
            </div>
          </div>
          <div className="row">
            <button
              type="button"
              className={`btn btn-sm ${difficulty === 'normal' ? 'btn-primary' : ''}`}
              onClick={() => setDifficulty('normal')}
            >
              Normal
            </button>
            <button
              type="button"
              className={`btn btn-sm ${difficulty === 'dificil' ? 'btn-primary' : ''}`}
              onClick={() => setDifficulty('dificil')}
            >
              Difícil 🔥
            </button>
          </div>
        </div>

        <input
          className="input"
          placeholder="Escribe el tema o eje a practicar..."
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !loading) generateQuestion();
          }}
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
          className="btn btn-primary"
          style={{ width: '100%' }}
          onClick={() => generateQuestion()}
          disabled={loading}
        >
          {loading
            ? 'Tu tutor está revisando tus contenidos y diseñando la trampa…'
            : '⚔️ Lánzame una pregunta trampa'}
        </button>

        {error && <div className="alert alert-error">{error}</div>}
      </div>

      {q && (
        <div className="card">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <div className="row">
              <span className="badge badge-accent">Nivel: {q.bloom || 'analyze'}</span>
              {q.used_exam_sample && (
                <span className="badge badge-warn">🎯 Calibrado a examen muestra del profe</span>
              )}
              {q.used_sources && q.used_sources > 0 ? (
                <span className="badge">
                  📂 Basada en {q.used_sources}{' '}
                  {q.used_sources === 1 ? 'contenido tuyo' : 'contenidos tuyos'}
                </span>
              ) : (
                <span className="badge">Conocimiento base del temario</span>
              )}
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setHintsShown((h) => Math.min(q.hints?.length || 5, h + 1))}
              disabled={answered || hintsShown >= (q.hints?.length || 5)}
            >
              💡 Pedir pista ({hintsShown}/{q.hints?.length || 5})
            </button>
          </div>

          <div className="question-text">{q.question}</div>

          {hintsShown > 0 && q.hints && (
            <div className="hints-box" style={{ marginBottom: 14 }}>
              {q.hints.slice(0, hintsShown).map((h, i) => (
                <div key={i} className="hint-item">
                  <strong>Pista {i + 1}/5:</strong> {h}
                </div>
              ))}
            </div>
          )}

          <div className={`slider-box ${confidenceSet ? 'ready' : ''}`}>
            <div className="slider-header">
              <span>
                🎯 ¿Qué tan seguro estás de tu respuesta?{' '}
                {!confidenceSet && (
                  <span style={{ color: 'var(--warn)', fontWeight: 500, fontSize: '0.82rem' }}>
                    (mueve el slider para desbloquear opciones)
                  </span>
                )}
              </span>
              <span style={{ color: 'var(--accent)', fontSize: '1.05rem' }}>{confidence}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={confidence}
              disabled={answered}
              onChange={(e) => {
                setConfidence(Number(e.target.value));
                setConfidenceSet(true);
              }}
              className="slider"
            />
          </div>

          <div className="options-list">
            {q.options.map((opt, i) => {
              let cls = 'option-btn';
              if (answered) {
                if (i === q.correct_index) cls += ' opt-correct';
                else if (i === selected) cls += ' opt-wrong';
              }
              return (
                <button
                  key={i}
                  type="button"
                  className={cls}
                  disabled={!confidenceSet || answered}
                  onClick={() => handleAnswer(i)}
                >
                  <span className="option-letter">{String.fromCharCode(65 + i)}</span>
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>

          {answered && (
            <div className={`result-panel ${isCorrect ? 'ok' : 'fail'}`}>
              <div style={{ fontSize: '1.08rem', fontWeight: 700, marginBottom: 6 }}>
                {isCorrect ? '✅ ¡Correcto!' : '❌ Caíste en la trampa'}
              </div>

              {!isCorrect && confidence >= 70 && (
                <div className="trap-callout">
                  <strong>🪤 Alerta de sobreconfianza ({confidence}%):</strong> creías dominarlo,
                  pero esta es justo la trampa que cuesta puntos. Creamos una tarjeta de repaso
                  automática.
                </div>
              )}

              {!isCorrect && confidence < 70 && (
                <div style={{ fontSize: '0.88rem', color: 'var(--warn)', marginBottom: 8 }}>
                  Buen criterio al no apostar de más ({confidence}%). Guardamos una tarjeta de
                  repaso para cerrarlo.
                </div>
              )}

              {isCorrect && confidence < 40 && (
                <div className="alert alert-ok" style={{ marginTop: 0, marginBottom: 10 }}>
                  ✨ Sabías más de lo que creías ({confidence}% de confianza). ¡Confía más en tu
                  razonamiento!
                </div>
              )}

              <p style={{ margin: '8px 0', fontSize: '0.93rem' }}>
                <strong>La trampa:</strong> {q.trap}
              </p>
              <p style={{ margin: '8px 0', fontSize: '0.93rem' }}>
                <strong>Explicación:</strong> {q.explanation}
              </p>

              {q.citations && q.citations.length > 0 && (
                <p style={{ margin: '8px 0 0', fontSize: '0.84rem', color: 'var(--accent)' }}>
                  📎 <strong>Basado en tus contenidos:</strong> {q.citations.join(' · ')}
                </p>
              )}

              <div className="row" style={{ marginTop: 14, justifyContent: 'space-between' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                  {saving ? 'Actualizando tu progreso…' : '✓ Progreso y Skill Map actualizados'}
                </span>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => generateQuestion()}
                  disabled={loading}
                >
                  Siguiente pregunta →
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
