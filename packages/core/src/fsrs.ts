import { createEmptyCard, fsrs, generatorParameters, Rating, type Card, type Grade } from "ts-fsrs";

export type ReviewGrade = "again" | "hard" | "good" | "easy";

const GRADE: Record<ReviewGrade, Grade> = {
  again: Rating.Again,
  hard: Rating.Hard,
  good: Rating.Good,
  easy: Rating.Easy,
};

export type { Card };

export function createScheduler(requestRetention = 0.9) {
  const f = fsrs(generatorParameters({ request_retention: requestRetention, enable_fuzz: true }));

  return {
    newCard(now: Date = new Date()): Card {
      return createEmptyCard(now);
    },
    /** Apply a review and return the updated card. */
    review(card: Card, grade: ReviewGrade, now: Date = new Date()): Card {
      return f.next(card, now, GRADE[grade]).card;
    },
    /** Next due date for each grade, for labelling the four grade buttons. */
    preview(card: Card, now: Date = new Date()): Record<ReviewGrade, Date> {
      const r = f.repeat(card, now);
      return {
        again: r[Rating.Again].card.due,
        hard: r[Rating.Hard].card.due,
        good: r[Rating.Good].card.due,
        easy: r[Rating.Easy].card.due,
      };
    },
  };
}

/** Short human label for an interval: "1 min", "2 days", "3 mo". */
export function formatInterval(from: Date, to: Date): string {
  const mins = Math.max(1, Math.round((to.getTime() - from.getTime()) / 60000));
  if (mins < 60) return `${mins} min`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} ${days === 1 ? "day" : "days"}`;
  const months = Math.round(days / 30);
  if (months < 12) return `${months} mo`;
  return `${(days / 365).toFixed(1)} y`;
}

/** Garden stage shown on the home screen, from FSRS state and stability. */
export type GardenStage = "seed" | "sprout" | "leaf" | "bloom";
export function gardenStage(card: Card): GardenStage {
  if (card.reps === 0) return "seed";
  if (card.stability < 7) return "sprout";
  if (card.stability < 21) return "leaf";
  return "bloom";
}
