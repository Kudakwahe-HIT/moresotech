import "server-only";
import { createHash } from "node:crypto";
import { CONTENT_VERSION, PHRASES, SOURCES, type ActivityId } from "./content";
import { scoreXp, type AttemptView, type Feedback, type PublicQuestion } from "./rules";

type Question = { prompt: string; hangul?: string; options: string[]; correct: number; explanation: string; source: { title: string; url: string }; korean?: boolean };

const CULTURE: Question[] = [
  { prompt: "What is the Korean writing system called?", options: ["Hangeul (Hangul)", "Hiragana", "Pinyin", "Cyrillic"], correct: 0, explanation: "Hangeul is the Korean alphabet. Recognising its letters is a useful first step towards reading Korean.", source: SOURCES.hangeul },
  { prompt: "What is hanbok?", options: ["A traditional Korean garment", "A musical instrument", "A writing brush", "A type of tea"], correct: 0, explanation: "Hanbok is traditional Korean clothing, often worn for celebrations and important occasions.", source: SOURCES.culture },
  { prompt: "Which Korean food is made by fermenting vegetables?", options: ["Kimchi", "Tteok", "Bulgogi", "Japchae"], correct: 0, explanation: "Kimchi is made with seasoned, fermented vegetables. There are many varieties, beyond the familiar cabbage version.", source: SOURCES.culture },
  { prompt: "Which holiday celebrates the Korean Lunar New Year?", options: ["Seollal", "Chuseok", "Hangeul Day", "Children’s Day"], correct: 0, explanation: "Seollal marks the start of the lunar year. Families often gather, share food and exchange New Year greetings.", source: SOURCES.holidays },
  { prompt: "Which king is associated with the creation of Hangeul?", options: ["King Sejong", "King Taejo", "King Gojong", "King Jeongjo"], correct: 0, explanation: "King Sejong introduced the alphabet to make written communication more accessible. It was created in 1443 and promulgated in 1446.", source: SOURCES.hangeul },
  { prompt: "What does TOPIK assess?", options: ["Korean language proficiency", "University rankings", "Scholarship eligibility", "Passport validity"], correct: 0, explanation: "TOPIK assesses Korean language proficiency. Each university or programme sets its own language requirements; this discovery challenge is not a TOPIK qualification.", source: SOURCES.study },
];

const WORDS: Question[] = [
  { prompt: "You are meeting someone. Which expression means “Hello”?", options: [PHRASES[0].hangul, PHRASES[1].hangul, PHRASES[2].hangul, PHRASES[5].hangul], correct: 0, explanation: "안녕하세요 (an-nyeong-ha-se-yo) is a polite everyday greeting.", korean: true, source: SOURCES.phrases },
  { prompt: "Someone has helped you. Which expression means “Thank you”?", options: [PHRASES[1].hangul, PHRASES[0].hangul, PHRASES[4].hangul, PHRASES[2].hangul], correct: 0, explanation: "감사합니다 (gam-sa-ham-ni-da) expresses thanks politely.", korean: true, source: SOURCES.phrases },
  { prompt: "What does this expression mean?", hangul: PHRASES[2].hangul, options: ["I am sorry", "Hello", "Yes", "Thank you"], correct: 0, explanation: "죄송합니다 (joe-song-ham-ni-da) is a polite, formal apology.", source: SOURCES.phrases },
  { prompt: "Which is a simple way to say “Yes”?", options: [PHRASES[3].hangul, PHRASES[4].hangul, PHRASES[1].hangul, PHRASES[5].hangul], correct: 0, explanation: "네 (ne) is an affirmative response. The meaning of a response can also depend on the question and context.", korean: true, source: SOURCES.phrases },
  { prompt: "What does this response mean?", hangul: PHRASES[4].hangul, options: ["No", "Yes", "Hello", "Goodbye"], correct: 0, explanation: "아니요 (a-ni-yo) is a polite negative response.", source: SOURCES.phrases },
  { prompt: "You are staying, and the other person is leaving. Which goodbye fits?", options: ["안녕히 가세요", "안녕히 계세요", "안녕하세요", "감사합니다"], correct: 0, explanation: "Say 안녕히 가세요 to the person who is leaving. If you are the one leaving, 안녕히 계세요 is the goodbye to someone staying.", korean: true, source: SOURCES.phrases },
];

export function questionsFor(activity: ActivityId, version = CONTENT_VERSION) {
  if (version !== CONTENT_VERSION) throw new Error("This challenge has been updated. Please start a new one.");
  return activity === "culture" ? CULTURE : WORDS;
}

export function gradeAnswers(activity: ActivityId, answers: string[], version = CONTENT_VERSION) {
  const questions = questionsFor(activity, version);
  return answers.reduce((score, answer, index) => score + (answer === String(questions[index]?.correct) ? 1 : 0), 0);
}

function optionOrder(activity: ActivityId, attemptId: string, index: number) {
  const question = questionsFor(activity)[index];
  const options = question.options.map((text, optionIndex) => ({ id: String(optionIndex), text, korean: question.korean }));
  options.sort((a, b) => createHash("sha256").update(`${attemptId}:${index}:${a.id}`).digest("hex").localeCompare(createHash("sha256").update(`${attemptId}:${index}:${b.id}`).digest("hex")));
  return options;
}

export function canonicalChoice(activity: ActivityId, attemptId: string, index: number, choiceId: string) {
  return optionOrder(activity, attemptId, index)[Number(choiceId)]?.id;
}

export function questionView(activity: ActivityId, attemptId: string, index: number): PublicQuestion {
  const question = questionsFor(activity)[index];
  return { index, difficulty: index < 2 ? "Finding your feet" : index < 4 ? "A little deeper" : "One step further", prompt: question.prompt, hangul: question.hangul, options: optionOrder(activity, attemptId, index).map((option, position) => ({ ...option, id: String(position) })) };
}

export function feedbackFor(activity: ActivityId, attemptId: string, answers: string[]): Feedback | null {
  if (!answers.length) return null;
  const index = answers.length - 1;
  const question = questionsFor(activity)[index];
  const order = optionOrder(activity, attemptId, index);
  return { index, correct: answers[index] === String(question.correct), chosenId: String(order.findIndex((option) => option.id === answers[index])), correctId: String(order.findIndex((option) => option.id === String(question.correct))), correctText: question.options[question.correct], explanation: question.explanation, source: question.source };
}

export function attemptView(row: { id: string; activityId: string; version: number; answers: string[] }): AttemptView {
  const activity = row.activityId as ActivityId;
  const total = questionsFor(activity, row.version).length;
  const score = gradeAnswers(activity, row.answers, row.version);
  return { id: row.id, activityId: activity, version: row.version, answered: row.answers.length, total, question: row.answers.length < total ? questionView(activity, row.id, row.answers.length) : null, feedback: feedbackFor(activity, row.id, row.answers), result: row.answers.length === total ? { score, xp: scoreXp(score) } : null };
}
