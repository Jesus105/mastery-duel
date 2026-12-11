export type Grade = 'again' | 'hard' | 'good' | 'easy';

export interface CardState {
  ease: number;
  interval_days: number;
  reps: number;
  lapses: number;
  due: string;
}

function addDaysISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function review(card: CardState, grade: Grade): CardState {
  let ease = Number(card.ease) || 2.5;
  let interval = Number(card.interval_days) || 1;
  let reps = Number(card.reps) || 0;
  let lapses = Number(card.lapses) || 0;

  if (grade === 'again') {
    interval = 1;
    ease -= 0.2;
    lapses += 1;
  } else if (reps <= 1) {
    interval = grade === 'hard' ? 1 : 3;
    if (grade === 'hard') ease -= 0.15;
    if (grade === 'easy') ease += 0.1;
  } else {
    if (grade === 'hard') {
      interval = Math.max(1, Math.round(interval * 1.2));
      ease -= 0.15;
    } else if (grade === 'good') {
      interval = Math.max(1, Math.round(interval * ease));
    } else if (grade === 'easy') {
      interval = Math.max(1, Math.round(interval * ease * 1.3));
      ease += 0.1;
    }
  }

  ease = Math.max(1.3, Math.min(3.0, Math.round(ease * 100) / 100));
  reps += 1;

  return {
    ease,
    interval_days: interval,
    reps,
    lapses,
    due: addDaysISO(interval),
  };
}
