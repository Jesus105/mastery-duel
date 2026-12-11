import { useState } from 'react';
import { supabase } from '../lib/supabase';

type Mode = 'exam' | 'career' | 'hobby';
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
}

const MODES: { id: Mode; icon: string; label: string; desc: string }[] = [
  { id: 'exam', icon: '🩺', label: 'Examen', desc: 'Viñetas y trampas estilo profesor' },
  { id: 'career', icon: '💼', label: 'Carrera', desc: 'Entrevista técnica y debugging' },
  { id: 'hobby', icon: '🎨', label: 'Hobby', desc: 'Uso práctico del mundo real' },
];

const CHIPS = [
  'SQL window functions',
  'Insuficiencia cardiaca',
  'Italiano: passato prossimo',
  'React hooks',
];

export default function Duel() {
  const [mode, setMode] = useState<Mode>('career');
  const [topic, setTopic] = useState('SQL window functions');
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

  async function generateQuestion() {
    if (!topic.trim()) {
      setError('Escribe un tema o selecciona uno de los ejemplos.');
      return;
    }
    setError(null);
    setLoading(true);
    setQ(null);
    setSelected(null);
    setHintsShown(0);
    setConfidence(50);
    setConfidenceSet(false);

    const { data, error: err } = await supabase.functions.invoke('tutor', {
      body: { topic: topic.trim(), mode, difficulty },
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
      topic: topic.trim(),
      mode,
      question: q.question,
      correct,
      confidence,
      hints_used: hintsShown,
    });

    if (!correct && q.card?.prompt && q.card?.answer) {
      await supabase.from('cards').insert({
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
        <div className="mode-grid">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`mode-card ${mode === m.id ? 'selected' : ''}`}
              onClick={() => setMode(m.id)}
            >
              <div className="mode-title">
                {m.icon} {m.label}
              </div>
              <div className="mode-desc">{m.desc}</div>
            </button>
          ))}
        </div>

        <input
          className="input"
          placeholder="¿Qué tema quieres poner a prueba hoy? (ej. SQL window functions)"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !loading) generateQuestion();
          }}
        />

        <div className="chips">
          {CHIPS.map((c) => (
            <button key={c} type="button" className="chip" onClick={() => setTopic(c)}>
              {c}
            </button>
          ))}
        </div>

        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div className="row">
            <span style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>Dificultad:</span>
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

          <button
            type="button"
            className="btn btn-primary"
            onClick={generateQuestion}
            disabled={loading}
          >
            {loading ? 'Tu tutor está leyendo tus fuentes…' : '⚔️ Lánzame una pregunta trampa'}
          </button>
        </div>

        {error && <div className="alert alert-error">{error}</div>}
      </div>

      {q && (
        <div className="card">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <div className="row">
              <span className="badge badge-accent">Bloom: {q.bloom || 'analyze'}</span>
              {q.used_sources && q.used_sources > 0 ? (
                <span className="badge badge-warn">
                  📎 basada en {q.used_sources} {q.used_sources === 1 ? 'fragmento' : 'fragmentos'}
                </span>
              ) : (
                <span className="badge">Sin fuentes subidas (conocimiento general)</span>
              )}
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setHintsShown((h) => Math.min((q.hints?.length || 5), h + 1))}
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
                🎯 ¿Qué tan seguro estás?{' '}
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
                {isCorrect ? '✅ ¡Correcto!' : '❌ Respuesta incorrecta'}
              </div>

              {!isCorrect && confidence >= 70 && (
                <div className="trap-callout">
                  <strong>🪤 Caíste en la trampa con {confidence}% de confianza.</strong> Se creó
                  automáticamente una tarjeta SM-2 para reforzar este concepto.
                </div>
              )}

              {!isCorrect && confidence < 70 && (
                <div style={{ fontSize: '0.88rem', color: 'var(--warn)', marginBottom: 8 }}>
                  Buen instinto al no sobre-apostar ({confidence}%). Guardamos una tarjeta SM-2 para
                  que lo domines.
                </div>
              )}

              {isCorrect && confidence < 40 && (
                <div className="alert alert-ok" style={{ marginTop: 0, marginBottom: 10 }}>
                  ✨ Sabías más de lo que creías ({confidence}% de confianza). ¡Sube esa seguridad!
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
                  📎 <strong>Fuentes citadas:</strong> {q.citations.join(' · ')}
                </p>
              )}

              <div className="row" style={{ marginTop: 14, justifyContent: 'space-between' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                  {saving ? 'Guardando intento en Supabase…' : '✓ Guardado en Postgres'}
                </span>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={generateQuestion}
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
