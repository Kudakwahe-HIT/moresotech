export const ACTIVITIES = [
  { id: "culture", title: "Culture essentials", korean: "문화", label: "Meet the culture", description: "From Hangeul to holidays. Get to know the culture behind your next chapter.", duration: "About 3 minutes", stamp: "Culture explorer", tag: "Start with curiosity" },
  { id: "words", title: "Your first Korean words", korean: "안녕", label: "Try the language", description: "Six useful expressions. Learn a little, then see what you remember.", duration: "About 4 minutes", stamp: "First Korean words", tag: "No experience needed" },
] as const;

export type ActivityId = (typeof ACTIVITIES)[number]["id"];
export const QUESTION_COUNT = 6;
export const CONTENT_VERSION = 1;
export const MAX_XP = 200;

export const PHRASES = [
  { hangul: "안녕하세요", pronunciation: "an-nyeong-ha-se-yo", meaning: "Hello", note: "A polite greeting when you meet someone." },
  { hangul: "감사합니다", pronunciation: "gam-sa-ham-ni-da", meaning: "Thank you", note: "A polite way to express your thanks." },
  { hangul: "죄송합니다", pronunciation: "joe-song-ham-ni-da", meaning: "I am sorry", note: "A formal, polite apology." },
  { hangul: "네", pronunciation: "ne", meaning: "Yes", note: "A simple affirmative response." },
  { hangul: "아니요", pronunciation: "a-ni-yo", meaning: "No", note: "A polite negative response." },
  { hangul: "안녕히 가세요", pronunciation: "an-nyeong-hi ga-se-yo", meaning: "Goodbye (to someone leaving)", note: "Use this when the other person is leaving and you are staying." },
] as const;

export const SOURCES = {
  hangeul: { title: "National Institute of Korean Language · Hangeul", url: "https://www.korean.go.kr/eng_hangeul/origin/001.html" },
  culture: { title: "Seoul Metropolitan Government · Traditional culture", url: "https://english.seoul.go.kr/service/amusement/traditional-culture/1-overview-of-traditional-culture/" },
  holidays: { title: "Korea Tourism Organization · Traditional holidays", url: "https://english.visitkorea.or.kr/svc/contents/contentsView.do?menuSn=1001&vcontsId=1566965" },
  study: { title: "Study in Korea · Korean language and TOPIK", url: "https://www.studyinkorea.go.kr/en/plan/examAndKoreanStudy.do" },
  phrases: { title: "National Institute of Korean Language · Basic expressions", url: "https://www.korean.go.kr/attachFile/edu/forein03.pdf" },
} as const;
