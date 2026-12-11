import { useEffect, useState, ChangeEvent } from 'react';
import * as pdfjs from 'pdfjs-dist';
import { supabase } from '../lib/supabase';
import { Course } from '../types';

pdfjs.GlobalWorkerOptions.workerSrc =
  'https://unpkg.com/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';

interface SourceRow {
  id: string;
  course_id: string | null;
  title: string;
  kind: string;
  category: string | null;
  url: string | null;
  chunk_count: number;
  created_at: string;
}

interface Props {
  course: Course | null;
}

async function extractPdfText(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: buf }).promise;
  const maxPages = Math.min(doc.numPages, 60);
  const parts: string[] = [];
  for (let p = 1; p <= maxPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const pageStr = content.items
      .map((it: any) => (typeof it.str === 'string' ? it.str : ''))
      .join(' ');
    parts.push(pageStr);
  }
  return parts.join('\n').trim();
}

export default function Sources({ course }: Props) {
  const [sources, setSources] = useState<SourceRow[]>([]);
  const [examTitle, setExamTitle] = useState('');
  const [examText, setExamText] = useState('');

  const [url, setUrl] = useState('');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteText, setNoteText] = useState('');

  const [busy, setBusy] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadSources() {
    let query = supabase
      .from('sources')
      .select('*')
      .order('created_at', { ascending: false });
    if (course?.id) {
      query = query.eq('course_id', course.id);
    }
    const { data } = await query;
    if (data) setSources(data as SourceRow[]);
  }

  useEffect(() => {
    loadSources();
  }, [course?.id]);

  async function ingestPdf(e: ChangeEvent<HTMLInputElement>, category: 'exam_sample' | 'material') {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setStatus(null);
    setBusy(category === 'exam_sample' ? 'exam-pdf' : 'mat-pdf');

    try {
      const text = await extractPdfText(file);
      const { data, error: err } = await supabase.functions.invoke('ingest', {
        body: {
          kind: 'pdf',
          category,
          course_id: course?.id || null,
          title: file.name,
          text,
        },
      });
      if (err || data?.error) {
        setError(data?.error || err?.message || 'Error al procesar el PDF.');
      } else {
        setStatus(
          category === 'exam_sample'
            ? `🎯 Examen muestra "${data.title}" cargado (${data.chunks} bloques). ¡El tutor ya imitará este estilo!`
            : `✓ Material "${data.title}" guardado en tus contenidos (${data.chunks} bloques).`
        );
        loadSources();
      }
    } catch (ex) {
      setError(`No se pudo leer el PDF: ${String(ex)}`);
    } finally {
      setBusy(null);
      e.target.value = '';
    }
  }

  async function ingestExamText() {
    if (examText.trim().length < 50) {
      setError('Pega al menos 50 caracteres de preguntas o guía del examen del profesor.');
      return;
    }
    setError(null);
    setStatus(null);
    setBusy('exam-text');
    const { data, error: err } = await supabase.functions.invoke('ingest', {
      body: {
        kind: 'text',
        category: 'exam_sample',
        course_id: course?.id || null,
        title: examTitle.trim() || 'Examen muestra del profesor',
        text: examText.trim(),
      },
    });
    setBusy(null);
    if (err || data?.error) {
      setError(data?.error || err?.message || 'Error al guardar el examen muestra.');
      return;
    }
    setExamTitle('');
    setExamText('');
    setStatus(`🎯 "${data.title}" guardado. Las preguntas trampa ahora reflejarán este nivel y formato.`);
    loadSources();
  }

  async function ingestUrl() {
    if (!url.trim()) return;
    setError(null);
    setStatus(null);
    setBusy('url');
    const { data, error: err } = await supabase.functions.invoke('ingest', {
      body: {
        kind: 'url',
        category: 'material',
        course_id: course?.id || null,
        url: url.trim(),
      },
    });
    setBusy(null);
    if (err || data?.error) {
      setError(data?.error || err?.message || 'Error al leer el enlace.');
      return;
    }
    setUrl('');
    setStatus(`✓ "${data.title}" leído y agregado a los contenidos del curso (${data.chunks} bloques).`);
    loadSources();
  }

  async function ingestNotes() {
    if (noteText.trim().length < 50) {
      setError('Pega al menos 50 caracteres de apuntes o referencia.');
      return;
    }
    setError(null);
    setStatus(null);
    setBusy('notes');
    const { data, error: err } = await supabase.functions.invoke('ingest', {
      body: {
        kind: 'text',
        category: 'material',
        course_id: course?.id || null,
        title: noteTitle.trim() || 'Apuntes de clase',
        text: noteText.trim(),
      },
    });
    setBusy(null);
    if (err || data?.error) {
      setError(data?.error || err?.message || 'Error al guardar apuntes.');
      return;
    }
    setNoteTitle('');
    setNoteText('');
    setStatus(`✓ "${data.title}" agregado a tus contenidos (${data.chunks} bloques).`);
    loadSources();
  }

  async function deleteSource(id: string) {
    await supabase.from('sources').delete().eq('id', id);
    loadSources();
  }

  const examSamples = sources.filter((s) => s.category === 'exam_sample');
  const materials = sources.filter((s) => s.category !== 'exam_sample');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {status && <div className="alert alert-ok" style={{ marginTop: 0 }}>{status}</div>}
      {error && <div className="alert alert-error" style={{ marginTop: 0 }}>{error}</div>}

      {/* SECTION 1: PROFESSOR SAMPLE EXAMS */}
      <div className="card card-exam">
        <span className="badge badge-warn">🎯 Tu objetivo a lograr</span>
        <h3 style={{ margin: '8px 0 4px' }}>Exámenes muestra del profesor o pruebas reales</h3>
        <p style={{ margin: '0 0 14px', fontSize: '0.89rem', color: '#e2e8f0' }}>
          ¿Tienes parciales pasados, una guía del profe o ejemplos de entrevistas técnicas? Súbelos
          aquí: el tutor estudiará su estilo, trampas favoritas y nivel de exigencia.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.83rem', fontWeight: 600, marginBottom: 6 }}>
              Subir examen muestra en PDF
            </label>
            <input
              type="file"
              accept="application/pdf"
              onChange={(e) => ingestPdf(e, 'exam_sample')}
              disabled={busy !== null}
              className="input"
              style={{ padding: 9 }}
            />
            {busy === 'exam-pdf' && (
              <div style={{ fontSize: '0.83rem', color: 'var(--warn)', marginTop: 6 }}>
                Analizando el examen muestra del profesor…
              </div>
            )}
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.83rem', fontWeight: 600, marginBottom: 6 }}>
              O pega preguntas ejemplo / guía de estilo del profesor
            </label>
            <input
              className="input"
              style={{ marginBottom: 8 }}
              placeholder="Ej: Parcial 1 Anatomía — Prof. Ramírez (2025)"
              value={examTitle}
              onChange={(e) => setExamTitle(e.target.value)}
            />
            <textarea
              className="textarea"
              placeholder="Pega aquí preguntas de exámenes pasados, casos clínicos típicos o criterios del profe..."
              value={examText}
              onChange={(e) => setExamText(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-primary btn-sm"
              style={{ marginTop: 8 }}
              onClick={ingestExamText}
              disabled={busy !== null}
            >
              {busy === 'exam-text' ? 'Guardando estilo de examen…' : '🎯 Guardar examen muestra'}
            </button>
          </div>
        </div>
      </div>

      {/* SECTION 2: BOOKS, GUIDES & URLS */}
      <div className="card">
        <h3 style={{ margin: '0 0 4px' }}>📖 Libros, guías, PDFs y enlaces del curso</h3>
        <p style={{ margin: '0 0 14px', fontSize: '0.89rem', color: 'var(--muted)' }}>
          Agrega el libro de referencia, tus apuntes o páginas de estudio (documentación oficial,
          roadmap.sh, artículos). Tu tutor citará este material en cada explicación.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.83rem', fontWeight: 600, marginBottom: 6 }}>
              1. Agregar enlace web (documentación, plan de estudios o artículo)
            </label>
            <div className="row">
              <input
                className="input"
                style={{ flex: 1, minWidth: 220 }}
                placeholder="https://roadmap.sh/ai-engineer o enlace de tu materia"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={ingestUrl}
                disabled={busy !== null || !url.trim()}
              >
                {busy === 'url' ? 'Leyendo enlace…' : '🌐 Leer enlace'}
              </button>
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.83rem', fontWeight: 600, marginBottom: 6 }}>
              2. Subir PDF de libro, presentación o guía (hasta 60 págs)
            </label>
            <input
              type="file"
              accept="application/pdf"
              onChange={(e) => ingestPdf(e, 'material')}
              disabled={busy !== null}
              className="input"
              style={{ padding: 9 }}
            />
            {busy === 'mat-pdf' && (
              <div style={{ fontSize: '0.83rem', color: 'var(--accent)', marginTop: 6 }}>
                Leyendo PDF y guardando en los contenidos del curso…
              </div>
            )}
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.83rem', fontWeight: 600, marginBottom: 6 }}>
              3. Pegar apuntes o extractos de referencia
            </label>
            <input
              className="input"
              style={{ marginBottom: 8 }}
              placeholder="Título (ej: Resumen Cap. 4 — Bioquímica)"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
            />
            <textarea
              className="textarea"
              placeholder="Pega tus apuntes o el temario aquí..."
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-sm"
              style={{ marginTop: 8 }}
              onClick={ingestNotes}
              disabled={busy !== null}
            >
              {busy === 'notes' ? 'Guardando…' : '💾 Guardar apuntes'}
            </button>
          </div>
        </div>
      </div>

      {/* SECTION 3: LIST */}
      <div className="card">
        <h3 style={{ margin: '0 0 12px' }}>
          Contenidos activos en este curso ({sources.length})
        </h3>
        {sources.length === 0 ? (
          <p style={{ margin: 0, color: 'var(--muted)', fontSize: '0.9rem' }}>
            Todavía no hay archivos en este curso. Agrega un examen muestra o material arriba para
            personalizar aún más tu tutor.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[...examSamples, ...materials].map((s) => (
              <div
                key={s.id}
                className="row"
                style={{
                  justifyContent: 'space-between',
                  padding: '10px 12px',
                  background: '#0d121a',
                  border:
                    s.category === 'exam_sample'
                      ? '1px solid rgba(251, 191, 36, 0.4)'
                      : '1px solid var(--border)',
                  borderRadius: 10,
                }}
              >
                <div>
                  <div className="row" style={{ gap: 6, marginBottom: 2 }}>
                    <span
                      className={`badge ${
                        s.category === 'exam_sample' ? 'badge-warn' : 'badge-accent'
                      }`}
                      style={{ padding: '2px 8px', fontSize: '0.72rem' }}
                    >
                      {s.category === 'exam_sample'
                        ? '🎯 Examen muestra'
                        : s.category === 'syllabus'
                        ? '🗺️ Temario investigado'
                        : '📖 Material'}
                    </span>
                    <strong style={{ fontSize: '0.93rem' }}>{s.title}</strong>
                  </div>
                  <div style={{ fontSize: '0.79rem', color: 'var(--muted)' }}>
                    {s.chunk_count} bloques listos para tu tutor
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  onClick={() => deleteSource(s.id)}
                >
                  Eliminar
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
