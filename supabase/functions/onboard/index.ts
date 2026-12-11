import { cors, json } from "../_shared/cors.ts";
import { embed } from "../_shared/embed.ts";
import { userClient } from "../_shared/client.ts";

interface HarvestItem {
  title: string;
  url: string;
  snippet: string;
}

async function firecrawlSearch(query: string, limit = 4): Promise<HarvestItem[]> {
  const fcKey = Deno.env.get("FIRECRAWL_API_KEY")?.trim();
  if (!fcKey) return [];

  for (const endpoint of [
    "https://api.firecrawl.dev/v1/search",
    "https://api.firecrawl.dev/v2/search",
  ]) {
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${fcKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          query,
          limit,
        }),
      });
      if (res.ok) {
        const payload = await res.json();
        const rawList = Array.isArray(payload?.data)
          ? payload.data
          : Array.isArray(payload?.data?.web)
          ? payload.data.web
          : [];
        const items: HarvestItem[] = rawList
          .slice(0, limit)
          .map((item: Record<string, unknown>) => ({
            title: String(item.title || item.url || "Fuente"),
            url: String(item.url || ""),
            snippet: String(item.markdown || item.description || item.snippet || "").slice(0, 1200),
          }))
          .filter((i: HarvestItem) => i.title || i.snippet);
        if (items.length > 0) return items;
      }
    } catch {
      // try next endpoint
    }
  }
  return [];
}

async function firecrawlScrapeUrl(url: string): Promise<HarvestItem | null> {
  const fcKey = Deno.env.get("FIRECRAWL_API_KEY")?.trim();
  if (fcKey) {
    try {
      const res = await fetch("https://api.firecrawl.dev/v2/scrape", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${fcKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ url, formats: ["markdown"], onlyMainContent: true }),
      });
      if (res.ok) {
        const payload = await res.json();
        const md = String(payload?.data?.markdown || "").trim();
        if (md.length >= 40) {
          return {
            title: String(payload?.data?.metadata?.title || url),
            url,
            snippet: md.slice(0, 2400),
          };
        }
      }
    } catch {
      // fallback below
    }
  }
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const html = await res.text();
    const cleaned = html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return { title: url, url, snippet: cleaned.slice(0, 1800) };
  } catch {
    return null;
  }
}

const SYSTEM = `Eres un arquitecto curricular de élite que diseña planes de estudio 1:1 accionables y basados en evidencia real.
Según el objetivo del estudiante y los extractos reales investigados en la web (planes de estudio universitarios, roadmap.sh, vacantes de empleo o programas oficiales), construye un curso personalizado dividido en 4 a 6 EJES DE ESTUDIO (o materias) concretos.

Reglas por modo:
- exam (Universidad / Examen): identifica las materias o bloques clave del plan de estudios / temario real, sus pesos típicos y qué exige aprobar exámenes difíciles.
- career (Salto de Carrera): compara lo que el estudiante YA domina con lo que piden roadmap.sh y las vacantes reales para el rol destino; enfócate en sus BRECHAS reales (ej. si ya es Data Analyst y va a AI Engineer: Python avanzado/async, LLMs & Prompts/Evals, RAG & Vector DBs, Agentes/Orquestación, dbt/Airflow/Data Pipelines, MLOps) — marca prioridad "Alta" en brechas críticas y "Media" en refuerzos.
- hobby (Idioma / Hobby / Interés): diseña ejes temáticos prácticos y motivadores orientados a uso real.

Responde en español claro, directo y motivador (sin jerga técnica de IA como "RAG" o "embeddings" en textos dirigidos al alumno salvo que el curso sea de AI Engineering).
Devuelve ÚNICAMENTE un objeto JSON válido con este esquema exacto:
{
  "title": "Título corto y atractivo del curso (máx 60 chars)",
  "summary": "Resumen en 1-2 frases de la estrategia personalizada",
  "weeks": 5,
  "pillars": [
    {
      "id": "eje-1",
      "name": "Nombre del eje o materia",
      "priority": "Alta",
      "why": "Por qué importa este eje para su meta o brecha específica (1 frase)",
      "topics": ["Tema concreto 1", "Tema concreto 2", "Tema concreto 3"],
      "starter_topic": "Tema específico ideal para su primera pregunta trampa"
    }
  ],
  "reference_brief": "Síntesis estructurada de 120-200 palabras con conceptos clave, requisitos del temario/vacantes y trampas frecuentes para indexar en el tutor."
}`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: cors });
  }

  try {
    const body = await req.json();
    const mode = (body.mode || "career") as "exam" | "career" | "hobby";
    const goal = String(body.goal || "").trim();
    const profileContext = String(body.profile_context || "").trim();
    const referenceUrl = String(body.reference_url || "").trim();

    if (!goal) {
      return json({ error: "Cuéntanos qué quieres aprender o lograr." }, 400);
    }

    // Build targeted Firecrawl search queries based on mode
    const queries: string[] = [];
    if (mode === "exam") {
      queries.push(`${goal} plan de estudios materias temario oficial`);
    } else if (mode === "career") {
      queries.push(`roadmap.sh ${goal} skills`);
      queries.push(`${goal} job requirements skills LinkedIn`);
    } else {
      queries.push(`${goal} syllabus curriculum roadmap beginner to intermediate`);
    }

    const searchResults = await Promise.all(queries.map((q) => firecrawlSearch(q, 3)));
    const harvested: HarvestItem[] = searchResults.flat();

    if (referenceUrl) {
      const scraped = await firecrawlScrapeUrl(referenceUrl);
      if (scraped) harvested.unshift(scraped);
    }

    // Deduplicate by URL
    const seen = new Set<string>();
    const uniqueHarvest = harvested.filter((h) => {
      const k = h.url || h.title;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    }).slice(0, 6);

    const evidenceText = uniqueHarvest
      .map((h, i) => `[${i + 1}] ${h.title} (${h.url})\n${h.snippet}`)
      .join("\n\n---\n\n");

    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) {
      return json({ error: "Falta ANTHROPIC_API_KEY en Supabase secrets." }, 500);
    }

    const model = Deno.env.get("ANTHROPIC_MODEL") ?? "claude-sonnet-5-5";
    const userMsg = `Modo: ${mode}
Meta del estudiante: ${goal}
Contexto / nivel actual: ${profileContext || "No especificado"}

EVIDENCIA INVESTIGADA EN LA WEB:
${evidenceText || "(Sin resultados web directos; usa estándares reales conocidos del área)"}`;

    const callAnthropic = (payload: Record<string, unknown>) =>
      fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "content-type": "application/json",
        },
        body: JSON.stringify(payload),
      });

    let r = await callAnthropic({
      model,
      max_tokens: 2600,
      thinking: { type: "between_tools" },
      system: SYSTEM,
      messages: [{ role: "user", content: userMsg }],
    });

    if (r.status === 400) {
      r = await callAnthropic({
        model,
        max_tokens: 2600,
        output_config: { effort: "low" },
        system: SYSTEM,
        messages: [{ role: "user", content: userMsg }],
      });
    }

    if (!r.ok) {
      return json({ error: `Anthropic ${r.status}: ${await r.text()}` }, 502);
    }

    const data = await r.json();
    const blocks = Array.isArray(data?.content) ? data.content : [];
    const text: string = blocks
      .filter((b: { type?: string; text?: string }) => b?.type === "text" && typeof b.text === "string")
      .map((b: { text: string }) => b.text)
      .join("\n");

    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start === -1 || end === -1) {
      return json({ error: "No se pudo interpretar el plan generado." }, 502);
    }

    const plan = JSON.parse(text.slice(start, end + 1));
    const researchedSources = uniqueHarvest.map((h) => ({ title: h.title, url: h.url }));

    const supabase = userClient(req);
    const { data: course, error: cErr } = await supabase
      .from("courses")
      .insert({
        title: String(plan.title || goal).slice(0, 80),
        goal,
        mode,
        profile_context: profileContext || null,
        summary: String(plan.summary || ""),
        weeks: Number(plan.weeks) || 5,
        pillars: Array.isArray(plan.pillars) ? plan.pillars : [],
        researched_sources: researchedSources,
      })
      .select()
      .single();

    if (cErr || !course) {
      return json({ error: cErr?.message || "No se pudo guardar el curso." }, 400);
    }

    // Index the synthesized curriculum brief into pgvector for this course
    const briefContent = [
      `Plan investigado para: ${course.title}`,
      course.summary,
      plan.reference_brief || "",
      ...(Array.isArray(plan.pillars)
        ? plan.pillars.map(
            (p: { name?: string; why?: string; topics?: string[] }) =>
              `Eje: ${p.name} — ${p.why} Temas: ${(p.topics || []).join(", ")}`
          )
        : []),
    ]
      .filter(Boolean)
      .join("\n");

    if (briefContent.length >= 40) {
      const { data: src } = await supabase
        .from("sources")
        .insert({
          course_id: course.id,
          title: `Temario investigado · ${course.title}`,
          kind: "syllabus",
          category: "syllabus",
          url: researchedSources[0]?.url || null,
          chunk_count: 1,
        })
        .select()
        .single();

      if (src) {
        const emb = await embed(briefContent);
        await supabase.from("chunks").insert({
          source_id: src.id,
          content: briefContent.slice(0, 1800),
          embedding: emb,
        });
      }
    }

    return json({ course });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
