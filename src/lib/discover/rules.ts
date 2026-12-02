import { ACTIVITIES, CONTENT_VERSION, QUESTION_COUNT, type ActivityId } from "./content";

export type CompletedAttempt = { id: string; activityId: ActivityId; score: number; completedAt: string };
export type Passport = ReturnType<typeof buildPassport>;
export type PublicQuestion = { index: number; difficulty: string; prompt: string; hangul?: string; options: { id: string; text: string; korean?: boolean }[] };
export type Feedback = { index: number; correct: boolean; chosenId: string; correctId: string; correctText: string; explanation: string; source: { title: string; url: string } };
export type AttemptView = { id: string; activityId: ActivityId; version: number; answered: number; total: number; question: PublicQuestion | null; feedback: Feedback | null; result: { score: number; xp: number } | null };
export type DiscoverState = { passport: Passport; active: AttemptView[]; signedIn: boolean; accountLinked: boolean };

export const ACHIEVEMENTS = [
  { id: "first", title: "First step", description: "Complete your first challenge." },
  { id: "words", title: "A new conversation", description: "Complete the Korean words challenge." },
  { id: "perfect", title: "All six, all right", description: "Get a perfect score in either activity." },
  { id: "explorer", title: "Two sides of Korea", description: "Collect both activity stamps." },
  { id: "practice", title: "Keep coming back", description: "Complete five challenges, including replays." },
] as const;

export const LEVELS = [
  { name: "Curious explorer", xp: 0 },
  { name: "Korea enthusiast", xp: 60 },
  { name: "Culture explorer", xp: 130 },
  { name: "Discovery complete", xp: 200 },
] as const;

export function isActivityId(value: unknown): value is ActivityId {
  return ACTIVITIES.some((activity) => activity.id === value);
}

export function scoreXp(correct: number) {
  if (!Number.isInteger(correct) || correct < 0 || correct > QUESTION_COUNT) throw new Error("Invalid score");
  return 20 + correct * 10 + (correct === QUESTION_COUNT ? 20 : 0);
}

export function buildPassport(attempts: CompletedAttempt[]) {
  const unique = [...new Map(attempts.filter((attempt) => isActivityId(attempt.activityId) && Number.isInteger(attempt.score) && attempt.score >= 0 && attempt.score <= QUESTION_COUNT).map((attempt) => [attempt.id, attempt])).values()];
  const activities = ACTIVITIES.map((activity) => {
    const completed = unique.filter((attempt) => attempt.activityId === activity.id);
    const best = completed.length ? Math.max(...completed.map((attempt) => attempt.score)) : null;
    return { id: activity.id, best, xp: best === null ? 0 : scoreXp(best), completions: completed.length };
  });
  return passportFromActivityStats(activities.map((activity) => ({ activityId: activity.id, best: activity.best, completions: activity.completions })));
}

/** Database aggregation keeps a passport read bounded even after years of replays. */
export function passportFromActivityStats(rows: { activityId: string; best: number | null; completions: number }[]) {
  const activities = ACTIVITIES.map((activity) => {
    const row = rows.find((item) => item.activityId === activity.id);
    const valid = row && Number.isInteger(row.completions) && row.completions > 0 && row.best !== null && Number.isInteger(row.best) && row.best >= 0 && row.best <= QUESTION_COUNT;
    return { id: activity.id, best: valid ? row.best : null, xp: valid ? scoreXp(row.best!) : 0, completions: valid ? row.completions : 0 };
  });
  const completions = activities.reduce((sum, activity) => sum + activity.completions, 0);
  const xp = activities.reduce((sum, activity) => sum + activity.xp, 0);
  const levelIndex = LEVELS.reduce((found, level, index) => xp >= level.xp ? index : found, 0);
  const level = LEVELS[levelIndex];
  const next = LEVELS[levelIndex + 1] ?? null;
  const achievements = [
    ...(completions ? ["first"] : []),
    ...(activities.find((activity) => activity.id === "words")?.completions ? ["words"] : []),
    ...(activities.some((activity) => activity.best === QUESTION_COUNT) ? ["perfect"] : []),
    ...(activities.every((activity) => activity.completions > 0) ? ["explorer"] : []),
    ...(completions >= 5 ? ["practice"] : []),
  ];
  return { xp, level: level.name, nextLevel: next?.name ?? null, nextLevelXp: next?.xp ?? null, levelProgress: next ? Math.round((xp - level.xp) / (next.xp - level.xp) * 100) : 100, completions, activities, achievements };
}

export function validAnswerPosition(version: number, answerCount: number, index: number) {
  return version === CONTENT_VERSION && Number.isInteger(index) && index >= 0 && index < QUESTION_COUNT && index === answerCount;
}
