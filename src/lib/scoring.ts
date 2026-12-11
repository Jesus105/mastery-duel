export interface AttemptRow {
  id?: number;
  topic: string;
  mode: string;
  question: string;
  correct: boolean;
  confidence: number;
  hints_used: number;
  created_at: string;
}

export interface TopicSkill {
  topic: string;
  n: number;
  acc: number;
  level: number;
}

export interface ScoreSummary {
  total: number;
  topics: TopicSkill[];
  mastery: number;
  readiness: number;
  calibration: number;
  streak: number;
}

function localDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function computeScores(attempts: AttemptRow[]): ScoreSummary {
  const total = attempts.length;
  if (total === 0) {
    return {
      total: 0,
      topics: [],
      mastery: 0,
      readiness: 0,
      calibration: 0,
      streak: 0,
    };
  }

  const byTopic = new Map<string, { n: number; ok: number }>();
  for (const a of attempts) {
    const key = (a.topic || 'General').trim();
    const cur = byTopic.get(key) || { n: 0, ok: 0 };
    cur.n += 1;
    if (a.correct) cur.ok += 1;
    byTopic.set(key, cur);
  }

  const topics: TopicSkill[] = Array.from(byTopic.entries())
    .map(([topic, { n, ok }]) => {
      const acc = n === 0 ? 0 : ok / n;
      const level = n === 0 ? 0 : Math.min(5, Math.round(acc * 5 * Math.min(1, n / 4)));
      return { topic, n, acc, level };
    })
    .sort((a, b) => b.n - a.n);

  const mastery =
    topics.length === 0
      ? 0
      : (topics.reduce((s, t) => s + t.level, 0) / (topics.length * 5)) * 100;

  const sorted = [...attempts].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );
  const last3 = sorted.slice(-3);
  const last3Acc = last3.reduce((s, a) => s + (a.correct ? 1 : 0), 0) / last3.length;

  const readiness =
    total < 3
      ? Math.round(0.8 * mastery)
      : Math.round(0.55 * mastery + 0.45 * last3Acc * 100);

  const avgErr =
    attempts.reduce(
      (s, a) => s + Math.abs((Number(a.confidence) || 0) / 100 - (a.correct ? 1 : 0)),
      0
    ) / total;
  const calibration = Math.max(0, Math.min(100, Math.round(100 - avgErr * 100)));

  const daySet = new Set(attempts.map((a) => localDateKey(new Date(a.created_at))));
  let streak = 0;
  const cursor = new Date();
  while (daySet.has(localDateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return {
    total,
    topics,
    mastery: Math.round(mastery),
    readiness: Math.max(0, Math.min(100, readiness)),
    calibration,
    streak,
  };
}

export function renderBar(level: number): string {
  const filled = Math.max(0, Math.min(10, Math.round((level / 5) * 10)));
  return '█'.repeat(filled) + '░'.repeat(10 - filled);
}
