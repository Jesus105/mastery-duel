import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Course, Pillar } from '../types';
import { AttemptRow, computeScores, renderBar } from '../lib/scoring';

interface Props {
  course: Course;
  onLearnPillar: (topic: string) => void;
  onPracticePillar: (topic: string) => void;
  onGoToContents: () => void;
}

export default function PlanView({
  course,
  onLearnPillar,
  onPracticePillar,
  onGoToContents,
}: Props) {
  const [attempts, setAttempts] = useState<AttemptRow[]>([]);
  const [examSampleCount, setExamSampleCount] = useState(0);
  const [materialCount, setMaterialCount] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([
      supabase.from('attempts').select('*').eq('course_id', course.id).limit(300),
      supabase.from('sources').select('id,category').eq('course_id', course.id),
    ]).then(([attRes, srcRes]) => {
      if (!active) return;
      if (attRes.data) setAttempts(attRes.data as AttemptRow[]);
      if (srcRes.data) {
        const list = srcRes.data as { id: string; category: string }[];
        setExamSampleCount(list.filter((s) => s.category === 'exam_sample').length);
        setMaterialCount(list.filter((s) => s.category !== 'exam_sample').length);
      }
    });
    return () => {
      active = false;
    };
  }, [course.id]);

  const summary = computeScores(attempts);

  function levelForPillar(pillar: Pillar): number {
    const names = [pillar.name, pillar.starter_topic, ...(pillar.topics || [])].map((s) =>
      s.toLowerCase()
    );
    const matching = attempts.filter((a) => {
      const t = (a.topic || '').toLowerCase();
      return names.some((n) => t.includes(n) || n.includes(t));
    });
    if (matching.length === 0) return 0;
    const acc = matching.filter((m) => m.correct).length / matching.length;
    return Math.min(5, Math.round(acc * 5 * Math.min(1, matching.length / 4)));
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Course summary header */}
      <div className="card card-highlight">
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
          <div className="row">
            <span className="badge badge-accent">
              {course.mode === 'exam'
                ? '🎓 Universidad / Examen'
                : course.mode === 'career'
                ? '💼 Salto de Carrera'
                : '🌱 Meta Personal'}
            </span>
            <span className="badge">📅 Plan de {course.weeks || 5} semanas</span>
            <span className="badge">📂 {materialCount} contenidos</span>
            {examSampleCount > 0 && (
              <span className="badge badge-warn">🎯 {examSampleCount} examen muestra activo</span>
            )}
          </div>
          <span style={{ fontSize: '0.86rem', color: 'var(--accent)', fontWeight: 700 }}>
            Readiness: {summary.readiness}%
          </span>
        </div>

        <h2 style={{ margin: '4px 0 6px', fontSize: '1.45rem' }}>{course.title}</h2>
        <p style={{ margin: '0 0 12px', color: '#cbd5e1', fontSize: '0.94rem' }}>
          {course.summary || course.goal}
        </p>

        {course.researched_sources && course.researched_sources.length > 0 && (
          <div style={{ borderTop: '1px solid rgba(37, 48, 67, 0.7)', paddingTop: 10 }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--muted)', marginBottom: 6 }}>
              🔎 Investigado en tiempo real para armar tus ejes:
            </div>
            <div className="row" style={{ gap: 8 }}>
              {course.researched_sources.slice(0, 4).map((s, idx) => (
                <a
                  key={idx}
                  href={s.url || '#'}
                  target="_blank"
                  rel="noreferrer"
                  className="badge"
                  style={{ color: '#cbd5e1' }}
                >
                  🌐 {s.title.slice(0, 44)}
                </a>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Professor exam sample CTA */}
      {examSampleCount === 0 && (
        <div className="card card-exam">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <div>
              <strong style={{ fontSize: '0.98rem' }}>
                🎯 ¿Tienes exámenes muestra del profesor, guías o PDFs de referencia?
              </strong>
              <p style={{ margin: '4px 0 0', fontSize: '0.87rem', color: '#e2e8f0' }}>
                Súbelos en <strong>Contenidos</strong> para que tus preguntas trampa imiten el
                estilo exacto con el que te van a evaluar.
              </p>
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={onGoToContents}>
              Subir exámenes o guías →
            </button>
          </div>
        </div>
      )}

      {/* Pillars / Ejes grid */}
      <div>
        <h3 style={{ margin: '0 0 12px' }}>
          🗺️ Tus ejes de estudio ({course.pillars?.length || 0})
        </h3>
        <div className="pillars-grid">
          {(course.pillars || []).map((p, idx) => {
            const lvl = levelForPillar(p);
            const isHigh = String(p.priority).toLowerCase().includes('alta');
            return (
              <div key={p.id || idx} className="pillar-card">
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <span className={`badge ${isHigh ? 'badge-danger' : 'badge-accent'}`}>
                    Prioridad {p.priority || 'Alta'}
                  </span>
                  <span className="skill-bar" style={{ fontSize: '0.8rem' }}>
                    [{renderBar(lvl)}] {lvl}/5
                  </span>
                </div>

                <div style={{ fontWeight: 700, fontSize: '1.04rem' }}>
                  {idx + 1}. {p.name}
                </div>
                <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--muted)' }}>{p.why}</p>

                {p.topics && p.topics.length > 0 && (
                  <div className="pillar-mini-list">
                    {p.topics.map((t) => (
                      <button
                        key={t}
                        type="button"
                        className="chip"
                        style={{ padding: '4px 9px', fontSize: '0.76rem' }}
                        onClick={() => onPracticePillar(`${p.name}: ${t}`)}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                )}

                <div className="row" style={{ marginTop: 'auto' }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm btn-duo"
                    style={{ flex: 1 }}
                    onClick={() => onLearnPillar(p.starter_topic || p.name)}
                  >
                    📖 Aprender (3m)
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ flex: 1 }}
                    onClick={() => onPracticePillar(p.starter_topic || p.name)}
                  >
                    ⚔️ Trampa
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
