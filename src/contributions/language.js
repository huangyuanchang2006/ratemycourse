const han = /\p{Script=Han}/gu;
const hiragana = /\p{Script=Hiragana}/gu;
const katakana = /\p{Script=Katakana}/gu;
const latinWord = /\p{Script=Latin}+(?:['’]\p{Script=Latin}+)*/gu;
const japanesePhrase = /です|ます|だった|かった|でした|ません|ので|けど|という|しやすい|とても/u;
const chinesePhrase = /这门|這門|这次|這次|这学期|這學期|觉得|覺得|因为|因為|但是|老师|老師|同学|同學|没有|沒有|比较|比較|上课|上課|课上|課上|課堂|讲得|講得|很[好有难難多少輕轻]|我们|我們|作业|课程|推荐|难度|选课|授课/u;
const englishWords = new Set([
  "all", "and", "are", "assignment", "assignments", "because", "but",
  "class", "course", "did", "difficult", "each", "easy", "exam", "exams",
  "exercises", "explained", "feedback", "felt", "from", "gave", "good",
  "great", "had", "have", "helpful", "homework", "interesting", "it",
  "lecture", "lectures", "liked", "my", "professor", "quiz", "quizzes",
  "reading", "readings", "really", "recommend", "some", "textbook", "the",
  "they", "this", "through", "used", "useful", "was", "weekly", "were",
  "which", "with", "workload", "would", "you", "your",
]);

export function detectReviewLanguage(experience) {
  const writing = experience.normalize("NFKC").toLowerCase()
    .replace(/(?:https?:\/\/|www\.)[^\s。！？；，、）]+/gu, " ")
    .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gu, " ");
  const languages = new Set();
  let chineseText = "";

  for (const segment of writing.split(/[.!?;。！？；\n]/u)) {
    const words = segment.match(latinWord) ?? [];
    const hanCount = segment.match(han)?.length ?? 0;
    const hiraganaCount = segment.match(hiragana)?.length ?? 0;
    const katakanaCount = segment.match(katakana)?.length ?? 0;
    const englishMatches = words.filter((word) => englishWords.has(word));
    const englishSignals = new Set(englishMatches).size;
    const hasCjk = hanCount + hiraganaCount + katakanaCount > 0;

    // Require enough evidence across the segment so a short borrowed phrase
    // cannot label longer prose. CJK segments need at least five Latin words.
    if (
      englishSignals >= (words.length < 5 ? 2 : 3) &&
      englishMatches.length * 3 >= words.length &&
      (!hasCjk || words.length >= 5)
    )
      languages.add("en");
    if (
      (hiraganaCount >= 2 &&
        (words.length < 5 || japanesePhrase.test(segment))) ||
      (katakanaCount >= 4 && words.length === 0 && hanCount === 0)
    ) {
      languages.add("ja");
    } else if (hiraganaCount === 0 && katakanaCount === 0) {
      chineseText += ` ${segment}`;
    }
  }

  // Chinese and Japanese share Han characters. Require enough writing and a
  // distinct Chinese expression before assigning a label to Han-only text.
  if ((chineseText.match(han)?.length ?? 0) >= 8 && chinesePhrase.test(chineseText))
    languages.add("zh");

  if (languages.size > 1) return "mixed";
  return languages.values().next().value ?? "unrecognized";
}
