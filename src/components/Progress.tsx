import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { computeScores, renderBar, AttemptRow } from '../lib/scoring';
import { review, Grade } from '../lib/sm2';
import { Course } from '../types';

interface CardRow {
  id: number;
  course_id: string | null;
  topic: string;
  prompt: string;
  answer: string;
  ease: number;
  interval_days: number;
  reps: number;
  lapses: number;
  due: string;
}

interface Props {
  course: Course | null;
}

function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export default function Progress({ course }: Props) {
  const [scope, setScope] = useState<'course' | 'all'>('course');
  const [attempts, setAttempts] = useState<AttemptRow[]>([]);
  const [dueCards, setDueCards] = useState<CardRow[]>([]);
  const [allCardsCount, setAllCardsCount] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [loading, setLoading] = useState(true);

  async function loadData() {
    setLoading(true);
    let attQ = supabase
      .from('attempts')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(500);
    let cardQ = supabase.from('cards').select('*').order('due', { ascending: true });

    if (scope === 'course' && course?.id) {
      attQ = attQ.eq('course_id', course.id);
      cardQ = cardQ.eq('course_id', course.id);
    }

    const [{ data: att }, { data: cards }] = await Promise.all([attQ, cardQ]);

    if (att) setAttempts(att as AttemptRow[]);
    if (cards) {
      const list = cards as CardRow[];
      setAllCardsCount(list.length);
      const today = todayISO();
      setDueCards(list.filter((c) => c.due <= today));
    }
    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, [course?.id, scope]);

  async function gradeCard(card: CardRow, grade: Grade) {
    const next = review(card, grade);
    await supabase
      .from('cards')
      .update({
        ease: next.ease,
        interval_days: next.interval_days,
        reps: next.reps,
        lapses: next.lapses,
        due: next.due,
      })
      .eq('id', card.id);
    setShowAnswer(false);
    setDueCards((prev) => prev.filter((c) => c.id !== card.id));
  }

  const summary = computeScores(attempts);
  const activeCard = dueCards[0];

  if (loading) {
    return <div className="card">Cargando tu progreso y tarjetas de repaso…</div>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {course && (
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span style={{ fontSize: '0.88rem', color: 'var(--muted)' }}>
            Mostrando progreso de:{' '}
            <strong style={{ color: 'var(--text)' }}>
              {scope === 'course' ? course.title : 'Todos mis cursos'}
            </strong>
          </span>
          <div className="row">
            <button
              type="button"
              className={`btn btn-sm ${scope === 'course' ? 'btn-primary' : ''}`}
              onClick={() => setScope('course')}
            >
              Este curso
            </button>
            <button
              type="button"
              className={`btn btn-sm ${scope === 'all' ? 'btn-primary' : ''}`}
              onClick={() => setScope('all')}
            >
              Todos los cursos
            </button>
          </div>
        </div>
      )}

      <div className="stats-strip" style={{ marginBottom: 0 }}>
        <div className="stat-card">
          <div className="stat-label">Readiness Index</div>
          <div className="stat-value">{summary.readiness}%</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Calibración</div>
          <div className="stat-value">{summary.calibration}%</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Racha</div>
          <div className="stat-value">{summary.streak}d</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Intentos</div>
          <div className="stat-value">{summary.total}</div>
        </div>
      </div>

      <div className="card">
        <h3 style={{ margin: '0 0 10px' }}>🗺️ Skill Map (0–5)</h3>
        {summary.topics.length === 0 ? (
          <p style={{ margin: 0, color: 'var(--muted)', fontSize: '0.9rem' }}>
            Responde tu primera pregunta trampa para ver cómo sube tu dominio por tema.
          </p>
        ) : (
          <div>
            {summary.topics.map((t) => (
              <div key={t.topic} className="skill-row">
                <div>
                  <div style={{ fontWeight: 600 }}>{t.topic}</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                    {t.n} {t.n === 1 ? 'intento' : 'intentos'} · {Math.round(t.acc * 100)}% aciertos
                  </div>
                </div>
                <div className="row">
                  <span className="skill-bar">[{renderBar(t.level)}]</span>
                  <strong>{t.level}/5</strong>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card">
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
          <h3 style={{ margin: 0 }}>🧠 Repaso inteligente (SM-2)</h3>
          <span className="badge">
            {dueCards.length} pendientes hoy · {allCardsCount} en total
          </span>
        </div>

        {!activeCard ? (
          <p style={{ margin: 0, color: 'var(--muted)', fontSize: '0.9rem' }}>
            {allCardsCount === 0
              ? 'Cada vez que caigas en una trampa, crearemos aquí una tarjeta de repaso automática.'
              : '¡Al día! No tienes tarjetas pendientes hoy.'}
          </p>
        ) : (
          <div
            style={{
              background: '#0d121a',
              border: '1px solid var(--border)',
              borderRadius: 12,
              padding: 16,
            }}
          >
            <span className="badge badge-accent" style={{ marginBottom: 8 }}>
              {activeCard.topic}
            </span>
            <p style={{ fontSize: '1rem', fontWeight: 600, margin: '8px 0 14px' }}>
              {activeCard.prompt}
            </p>

            {!showAnswer ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setShowAnswer(true)}
              >
                Mostrar respuesta
              </button>
            ) : (
              <div>
                <div
                  style={{
                    background: 'var(--accent-dim)',
                    border: '1px solid rgba(62, 207, 142, 0.35)',
                    borderRadius: 10,
                    padding: 12,
                    marginBottom: 14,
                    fontSize: '0.94rem',
                  }}
                >
                  {activeCard.answer}
                </div>
                <div className="row">
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    onClick={() => gradeCard(activeCard, 'again')}
                  >
                    Otra vez (1d)
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => gradeCard(activeCard, 'hard')}
                  >
                    Difícil
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => gradeCard(activeCard, 'good')}
                  >
                    Bien
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => gradeCard(activeCard, 'easy')}
                  >
                    Fácil
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
