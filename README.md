# ⚔️ Mastery Duel — ¿Sabes lo que crees que sabes?

Tutor IA adaptativo 1:1 que te lanza **preguntas trampa** (estilo profesor, entrevista técnica o práctica real) fundamentadas en **tus propias fuentes** (PDFs, URLs scrapeadas con Firecrawl o apuntes). Antes de responder apuestas tu **confianza (0–100%)**, cuentas con una **escalera de 5 pistas progresivas** sin spoilers, y construyes tu **Skill Map (0–5)**, **Readiness Index**, **Calibración** y tarjetas de repaso espaciado **SM-2**.

Construido desde cero durante **Supabase Builder Day — Mexico City**.

## Features de Supabase usados
- **Supabase Auth**: entrada instantánea en 1 clic como invitado (`signInAnonymously`) + registro/login con email y contraseña + conversión de invitado a cuenta (`updateUser`) sin perder progreso.
- **Supabase Database + `pgvector`**: tablas `sources`, `chunks (vector(384))`, `attempts` y `cards` con índice HNSW, RLS estricto por `auth.uid()` y función RPC `match_chunks`.
- **Supabase Edge Functions**:
  - `ingest`: scrapeo de URLs con **Firecrawl** (fallback automático a `fetch`), chunking, embeddings con `Supabase.ai.Session('gte-small')` y guardado vectorial.
  - `tutor`: búsqueda semántica RAG en `pgvector` + generación estructurada de preguntas trampa con **Claude Sonnet 5.5** (`claude-sonnet-5-5`).

## Desarrollo local
```bash
npm install
npm run dev
```
Variables requeridas en `.env.local`:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Secrets en Supabase Edge Functions:
- `ANTHROPIC_API_KEY`
- `ANTHROPIC_MODEL=claude-sonnet-5-5`
- `FIRECRAWL_API_KEY` *(opcional; fallback a fetch directo)*
