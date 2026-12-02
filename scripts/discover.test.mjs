import assert from "node:assert/strict";
import { test } from "node:test";
import { loader } from "./discover-test-loader.mjs";

const load = loader();
const { scoreXp, buildPassport, validAnswerPosition } = load("@/lib/discover/rules");
const { attemptView, questionsFor, canonicalChoice, questionView, gradeAnswers } = load("@/lib/discover/questions");
const completed = (id, activityId, score) => ({ id, activityId, score, completedAt: "2026-12-02T10:00:00Z" });

test("completion, correct-answer and perfect-score XP are bounded", () => {
  assert.deepEqual(Array.from({ length: 7 }, (_, index) => scoreXp(index)), [20, 30, 40, 50, 60, 70, 100]);
  for (const invalid of [-1, 7, 0.5, NaN, Infinity]) assert.throws(() => scoreXp(invalid));
});

test("an empty passport makes no achievement or completion claim", () => {
  const passport = buildPassport([]);
  assert.equal(passport.xp, 0);
  assert.equal(passport.level, "Curious explorer");
  assert.deepEqual(passport.achievements, []);
  assert.equal(passport.completions, 0);
});

test("account linking preserves both account and guest personal bests", () => {
  const passport = buildPassport([completed("account", "culture", 6), completed("guest", "culture", 1), completed("guest-words", "words", 4)]);
  assert.equal(passport.xp, 160);
  assert.equal(passport.activities[0].best, 6);
  assert.equal(passport.completions, 3);
  assert.ok(passport.achievements.includes("explorer"));
});

test("replayed completions are idempotent and repeated practice cannot farm XP", () => {
  const first = completed("one", "culture", 6);
  const passport = buildPassport([first, first, ...Array.from({ length: 4 }, (_, index) => completed(`replay-${index}`, "culture", 0))]);
  assert.equal(passport.xp, 100);
  assert.equal(passport.completions, 5);
  assert.ok(passport.achievements.includes("practice"));
  assert.ok(!passport.achievements.includes("words"));
});

test("all four level boundaries and the final XP cap are reachable", () => {
  assert.equal(buildPassport([completed("a", "culture", 4)]).level, "Korea enthusiast");
  assert.equal(buildPassport([completed("a", "culture", 6), completed("b", "words", 1)]).level, "Culture explorer");
  const max = buildPassport([completed("a", "culture", 6), completed("b", "words", 6)]);
  assert.equal(max.xp, 200);
  assert.equal(max.nextLevel, null);
  assert.equal(max.levelProgress, 100);
  assert.equal(max.achievements.length, 4);
});

test("unknown activities and invalid scores cannot manufacture passport rewards", () => {
  assert.equal(buildPassport([completed("a", "unknown", 6), completed("b", "words", 999), completed("c", "culture", -1)]).xp, 0);
});

test("answer progression rejects skips, old versions and invalid indexes", () => {
  assert.equal(validAnswerPosition(1, 0, 0), true);
  for (const args of [[1, 0, 2], [1, 2, 1], [2, 0, 0], [1, 6, 6], [1, 0, -1], [1, 1, 1.5]]) assert.equal(validAnswerPosition(...args), false);
});

test("new attempts expose choices without answer keys or explanations", () => {
  for (const activityId of ["culture", "words"]) {
    const view = attemptView({ id: "example-attempt", activityId, version: 1, answers: [] });
    assert.equal(view.feedback, null);
    assert.equal(view.result, null);
    assert.equal(Object.hasOwn(view.question, "correct"), false);
    assert.equal(Object.hasOwn(view.question, "explanation"), false);
    assert.equal(view.question.options.length, 4);
    assert.equal(questionsFor(activityId).length, 6);
  }
});

test("choice order stays stable on retry and public choice IDs do not reveal a fixed key", () => {
  const correctPositions = new Set();
  for (let index = 0; index < 6; index++) {
    const view = questionView("culture", "example-attempt", index);
    assert.deepEqual(view, questionView("culture", "example-attempt", index));
    for (const option of view.options) if (canonicalChoice("culture", "example-attempt", index, option.id) === "0") correctPositions.add(option.id);
  }
  assert.ok(correctPositions.size > 1);
});

test("feedback appears after a saved answer and final scores come from answer keys", () => {
  const partial = attemptView({ id: "a", activityId: "culture", version: 1, answers: ["1"] });
  assert.equal(partial.feedback.correct, false);
  assert.equal(partial.question.index, 1);
  assert.equal(partial.result, null);
  const result = attemptView({ id: "a", activityId: "culture", version: 1, answers: Array(6).fill("0") });
  assert.deepEqual(result.result, { score: 6, xp: 100 });
  assert.equal(result.question, null);
  assert.equal(gradeAnswers("words", Array(6).fill("1")), 0);
});

test("auth return accepts only known internal destinations and requires confirmed account linking", async () => {
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, "sessionStorage");
  const originalFetch = globalThis.fetch;
  const values = new Map();
  Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: (key) => values.delete(key) } });
  const navigation = loader()("@/lib/discover/navigation");
  try {
    assert.equal(await navigation.afterAuthDestination(), "/");
    navigation.rememberDiscoverReturn("https://foreign.example");
    assert.equal(await navigation.afterAuthDestination(), "/");
    navigation.rememberDiscoverReturn("/discover-korea#passport");
    globalThis.fetch = async () => ({ ok: true, json: async () => ({ signedIn: true, accountLinked: true }) });
    assert.equal(await navigation.afterAuthDestination(), "/discover-korea#passport");
    assert.equal(values.size, 0);
    navigation.rememberDiscoverReturn("/dashboard/scholarships");
    globalThis.fetch = async () => ({ ok: true, json: async () => ({ signedIn: false, accountLinked: false }) });
    assert.equal(await navigation.afterAuthDestination(), "/discover-korea#passport");
    assert.equal(values.size, 1);
    globalThis.fetch = async () => ({ ok: false });
    assert.equal(await navigation.afterAuthDestination(), "/discover-korea#passport");
    assert.equal(values.size, 1);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalStorage) Object.defineProperty(globalThis, "sessionStorage", originalStorage); else delete globalThis.sessionStorage;
  }
});
