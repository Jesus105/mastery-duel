import { useEffect, useState, ChangeEvent } from 'react';
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { supabase } from '../lib/supabase';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

interface SourceRow {
  id: string;
  title: string;
  kind: string;
  url: string | null;
  chunk_count: number;
  created_at: string;
}

export default function Sources() {
  const [sources, setSources] = useState<SourceRow[]>([]);
  const [url, setUrl] = useState('');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteText, setNoteText] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadSources() {
    const { data } = await supabase
      .from('sources')
      .select('*')
      .order('created_at', { ascending: false });
    if (data) setSources(data as SourceRow[]);
  }

  useEffect(() => {
    loadSources();
  }, []);

  async function ingestUrl() {
    if (!url.trim()) return;
    setError(null);
    setStatus(null);
    setBusy('url');
    const { data, error: err } = await supabase.functions.invoke('ingest', {
      body: { kind: 'url', url: url.trim() },
    });
    setBusy(null);
    if (err || data?.error) {
      setError(data?.error || err?.message || 'Error al scrapear URL.');
      return;
    }
    setUrl('');
    setStatus(
      `✓ "${data.title}" indexado en pgvector (${data.chunks} fragmentos vía ${data.via || 'web'}).`
    );
    loadSources();
  }

  async function ingestPdf(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setStatus(null);
    setBusy('pdf');

    try {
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
      const text = parts.join('\n').trim();
      const { data, error: err } = await supabase.functions.invoke('ingest', {
        body: { kind: 'pdf', title: file.name, text },
      });
      if (err || data?.error) {
        setError(data?.error || err?.message || 'Error al indexar el PDF.');
      } else {
        setStatus(`✓ PDF "${data.title}" indexado en pgvector (${data.chunks} fragmentos).`);
        loadSources();
      }
    } catch (ex) {
      setError(`No se pudo leer el PDF: ${String(ex)}`);
    } finally {
      setBusy(null);
      e.target.value = '';
    }
  }

  async function ingestText() {
    if (noteText.trim().length < 50) {
      setError('Pega al menos 50 caracteres de apuntes o guía del profesor.');
      return;
    }
    setError(null);
    setStatus(null);
    setBusy('text');
    const { data, error: err } = await supabase.functions.invoke('ingest', {
      body: {
        kind: 'text',
        title: noteTitle.trim() || 'Apuntes personales',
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
    setStatus(`✓ "${data.title}" indexado en pgvector (${data.chunks} fragmentos).`);
    loadSources();
  }

  async function deleteSource(id: string) {
    await supabase.from('sources').delete().eq('id', id);
    loadSources();
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card">
        <h3 style={{ margin: '0 0 6px' }}>📚 Tu biblioteca estilo NotebookLM (pgvector)</h3>
        <p style={{ margin: '0 0 16px', fontSize: '0.9rem', color: 'var(--muted)' }}>
          El tutor fundamenta sus preguntas trampa exclusivamente en lo que subas aquí. Cada fuente
          se trocea y se embebe en <code>vector(384)</code> con Supabase Edge Functions.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.84rem', marginBottom: 6, fontWeight: 600 }}>
              1. Scrapear artículo, docs o temario por URL (Firecrawl)
            </label>
            <div className="row">
              <input
                className="input"
                style={{ flex: 1, minWidth: 220 }}
                placeholder="https://docs.getdbt.com/... o artículo de estudio"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-primary"
                onClick={ingestUrl}
                disabled={busy !== null || !url.trim()}
              >
                {busy === 'url' ? 'Scrapeando y vectorizando…' : '🔥 Scrapear con Firecrawl'}
              </button>
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.84rem', marginBottom: 6, fontWeight: 600 }}>
              2. Subir PDF (libro del profesor, guía de examen, papers — hasta 60 págs)
            </label>
            <input
              type="file"
              accept="application/pdf"
              onChange={ingestPdf}
              disabled={busy !== null}
              className="input"
              style={{ padding: 9 }}
            />
            {busy === 'pdf' && (
              <div style={{ fontSize: '0.84rem', color: 'var(--accent)', marginTop: 6 }}>
                Extrayendo texto del PDF y generando embeddings en Supabase…
              </div>
            )}
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.84rem', marginBottom: 6, fontWeight: 600 }}>
              3. Pegar apuntes o guía del profesor
            </label>
            <input
              className="input"
              style={{ marginBottom: 8 }}
              placeholder="Título (ej. Guía Parcial 2 — Prof. Ramírez)"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
            />
            <textarea
              className="textarea"
              placeholder="Pega aquí tus apuntes, temario o extractos del libro..."
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
            />
            <button
              type="button"
              className="btn"
              style={{ marginTop: 8 }}
              onClick={ingestText}
              disabled={busy !== null}
            >
              {busy === 'text' ? 'Indexando apuntes…' : '💾 Indexar apuntes en pgvector'}
            </button>
          </div>
        </div>

        {status && <div className="alert alert-ok">{status}</div>}
        {error && <div className="alert alert-error">{error}</div>}
      </div>

      <div className="card">
        <h3 style={{ margin: '0 0 12px' }}>Fuentes indexadas ({sources.length})</h3>
        {sources.length === 0 ? (
          <p style={{ margin: 0, color: 'var(--muted)', fontSize: '0.9rem' }}>
            Aún no has subido fuentes. Sin fuentes, el tutor usa conocimiento general; en cuanto
            agregues una URL o PDF, todas las preguntas citarán tu material.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {sources.map((s) => (
              <div
                key={s.id}
                className="row"
                style={{
                  justifyContent: 'space-between',
                  padding: '10px 12px',
                  background: '#11141c',
                  border: '1px solid var(--border)',
                  borderRadius: 10,
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.94rem' }}>
                    {s.kind === 'pdf' ? '📄' : s.kind === 'url' ? '🌐' : '📝'} {s.title}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                    {s.chunk_count} fragmentos vectoriales · {s.kind.toUpperCase()}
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
