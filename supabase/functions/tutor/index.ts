import { cors, json } from "../_shared/cors.ts";
import { embed } from "../_shared/embed.ts";
import { userClient } from "../_shared/client.ts";

const SYSTEM = `Eres un tutor adaptativo 1:1 experto en evaluación rigurosa y ciencia del aprendizaje.
Tu tarea es escribir UNA sola pregunta de opción múltiple tipo "trampa" (calibrada para exponer conceptos erróneos reales, nunca trivia memorística).

Reglas por modo:
- exam: estilo examen difícil de profesor (viñetas clínicas/académicas, enunciados negativos o matices sutiles, trampas clásicas de cátedra).
- career: entrevista técnica realista (escenario de producción, debugging, arquitectura, trade-offs, casos límite).
- hobby: situación práctica del mundo real (conversación natural, errores típicos de falsos amigos o uso cotidiano).

Reglas pedagógicas obligatorias:
1. Nivel Bloom mínimo: apply o analyze (o evaluate).
2. Exactamente 4 opciones; el distractor más tentador debe encarnar un error conceptual frecuente y plausible.
3. Si recibes fragmentos etiquetados como [EXAMEN MUESTRA DEL PROFESOR], imita con precisión el estilo de redacción, nivel de dificultad y tipo de trampas del profesor.
4. Si recibes CONTENIDOS del usuario, fundamenta la pregunta en ellos y cita los títulos exactos en "citations". Si no hay contenidos, usa conocimiento sólido del tema y deja "citations": [].
5. Construye "hints" como una escalera de exactamente 5 pistas progresivas. NUNCA reveles la respuesta correcta en las pistas 1 a 4:
   - Pista 1: activar conocimiento previo o señalar la pista clave del enunciado.
   - Pista 2: empujón conceptual sobre el principio subyacente.
   - Pista 3: pista estructural que ayuda a descartar un distractor tentador.
   - Pista 4: paso intermedio casi resuelto (sin nombrar la opción final).
   - Pista 5: recorrido completo paso a paso (walkthrough) que lleva a la solución.
6. Responde en español natural, introduciendo términos técnicos canónicos en forma bilingüe la primera vez que aparezcan.
7. Devuelve ÚNICAMENTE un objeto JSON válido (sin markdown ni texto extra) con este esquema exacto:
{
  "question": "string",
  "options": ["string", "string", "string", "string"],
  "correct_index": 0,
  "bloom": "apply | analyze | evaluate",
  "trap": "por qué la opción más tentadora es una trampa",
  "hints": ["pista 1", "pista 2", "pista 3", "pista 4", "pista 5"],
  "explanation": "explicación clara y concisa de la respuesta correcta",
  "citations": ["título exacto del contenido usado"],
  "card": {
    "prompt": "pregunta concisa de recuperación activa para tarjeta SM-2",
    "answer": "respuesta concreta para la tarjeta SM-2"
  }
}`;

const LESSON_SYSTEM = `Eres un tutor interactivo estilo Duolingo para adultos/universitarios/profesionales.
Diseña UNA micro-lección interactiva de 3 minutos sobre el tema pedido, en español claro y directo (sin muros de texto).
Si recibes CONTENIDOS DEL ESTUDIANTE, basa la explicación y ejemplos en ellos y cita sus títulos.

Devuelve ÚNICAMENTE un JSON válido con este esquema exacto:
{
  "title": "Título atractivo de la micro-lección",
  "xp": 30,
  "steps": [
    {
      "badge": "Concepto clave | Ejemplo real | Regla de oro",
      "heading": "Título corto del paso",
      "body": "Explicación clara y directa en máximo 3 frases.",
      "example": "Ejemplo concreto, mini-caso o snippet corto (1-3 líneas)",
      "tip": "Consejo memorable de 1 frase"
    }
  ],
  "checks": [
    {
      "prompt": "Mini-reto práctico rápido para comprobar comprensión",
      "options": ["opción A", "opción B", "opción C"],
      "correct_index": 0,
      "feedback": "Explicación inmediata de 1-2 frases"
    }
  ],
  "citations": ["título de contenido usado si aplica"]
}
Genera exactamente 3 steps y 2 checks.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: cors });
  }

  try {
    const body = await req.json();
    const action = body.action === "lesson" ? "lesson" : "question";
    const topic = typeof body.topic === "string" ? body.topic.trim() : "";
    const mode = body.mode || "career";
    const difficulty = body.difficulty || "normal";
    const courseId = typeof body.course_id === "string" && body.course_id ? body.course_id : null;
    const courseTitle = typeof body.course_title === "string" ? body.course_title.trim() : "";

    if (!topic) {
      return json({ error: "Escribe un tema o elige un eje para practicar." }, 400);
    }

    const queryText = courseTitle ? `${courseTitle} — ${topic}` : topic;
    const emb = await embed(queryText);
    const supabase = userClient(req);
    const { data: ctx } = await supabase.rpc("match_chunks", {
      query_embedding: emb,
      match_count: 6,
      p_course_id: courseId,
    });

    const filtered = Array.isArray(ctx)
      ? ctx.filter((row: { similarity?: number }) => (row.similarity ?? 0) > 0.2)
      : [];

    const hasExamSample = filtered.some(
      (row: { source_category?: string }) => row.source_category === "exam_sample"
    );

    const context = filtered
      .map(
        (row: { source_title: string; source_category?: string; content: string }) => {
          const tag =
            row.source_category === "exam_sample"
              ? "EXAMEN MUESTRA DEL PROFESOR"
              : row.source_category === "syllabus"
              ? "TEMARIO INVESTIGADO"
              : "MATERIAL DE REFERENCIA";
          return `[${tag}: ${row.source_title}]\n${row.content}`;
        }
      )
      .join("\n\n---\n\n");

    const userMsg = `Curso: ${courseTitle || "Práctica libre"}
Modo: ${mode}
Eje / Tema: ${topic}
Dificultad: ${difficulty}

CONTENIDOS DEL ESTUDIANTE:
${context || "(sin contenidos cargados: usa conocimiento sólido del área y deja citations vacío)"}`;

    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) {
      return json({ error: "Falta configurar ANTHROPIC_API_KEY en los secrets de Supabase." }, 500);
    }

    const model = Deno.env.get("ANTHROPIC_MODEL") ?? "claude-sonnet-5-5";
    const activeSystem = action === "lesson" ? LESSON_SYSTEM : SYSTEM;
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
      max_tokens: 2500,
      thinking: { type: "between_tools" },
      system: activeSystem,
      messages: [{ role: "user", content: userMsg }],
    });

    if (r.status === 400) {
      r = await callAnthropic({
        model,
        max_tokens: 2500,
        output_config: { effort: "low" },
        system: activeSystem,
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
      return json({ error: "El modelo no devolvió un JSON válido." }, 502);
    }

    const q = JSON.parse(text.slice(start, end + 1));
    return json({
      ...q,
      used_sources: filtered.length,
      used_exam_sample: hasExamSample,
    });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
