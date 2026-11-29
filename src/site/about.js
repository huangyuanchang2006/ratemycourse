// Standalone Bento About page (#/about) — public, zero auth gate, zero DB wait.

const PROMISE_ICONS = Object.freeze({
  catalog: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5V5.5Z"/><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M8.5 8h7M8.5 11.5h5"/></svg>`,
  verbatim: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 8h10M7 12h10M7 16h6"/><rect x="3.5" y="3.5" width="17" height="17" rx="3"/></svg>`,
  privacy: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5 19 6.5v5.2c0 4.5-3 7.6-7 8.8-4-1.2-7-4.3-7-8.8V6.5l7-3Z"/><path d="m9.2 12 2 2 3.8-3.8"/></svg>`,
  independent: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="m14.8 9.2-2 5.6-5.6 2 2-5.6 5.6-2Z"/></svg>`,
});

const ABOUT_COPY = Object.freeze({
  en: {
    eyebrow: "ABOUT RATEMYCOURSE · WASEDA",
    heading: "Course selection, grounded in lived experience.",
    headingAccent: "lived experience",
    mission:
      "The course catalog tells you what a class covers, not what it’s like to take it. RateMyCourse pairs official Waseda syllabus facts with full, unedited experiences written by students who actually took the class.",
    missionSub:
      "Built for Waseda students exploring University-wide Open Courses and undergraduate offerings beyond their home major.",
    promiseTitle: "What we promise",
    promises: [
      {
        icon: "catalog",
        title: "Free official catalog & guide",
        body: "Browse listed Waseda courses, syllabus links, and the registration guide freely without signing in.",
      },
      {
        icon: "verbatim",
        title: "Verbatim student reviews",
        body: "Every experience is preserved in the author’s exact words — never summarized, rewritten, averaged into a single score, or machine-translated.",
      },
      {
        icon: "privacy",
        title: "Author-controlled visibility",
        body: "Contributors choose whether to stay anonymous, show their nickname or photo, and keep their profile card public or private.",
      },
      {
        icon: "independent",
        title: "Independent student project",
        body: "Built independently by Waseda students (WaseCrew) with no university intervention and no paid ranking influence.",
      },
    ],
    howEyebrow: "HOW IT WORKS",
    howTitle: "Five steps from curiosity to registration",
    steps: [
      {
        num: "01",
        title: "Find the class",
        body: "Search Waseda GEC Open Courses, SILS, CJL, and undergraduate schools by course title, code, or author-reported instructor.",
      },
      {
        num: "02 · KEY STEP",
        focus: true,
        title: "Know the reviewer",
        body: "Check the contributor’s voluntary school, year, and course-taking goal before reading — so you know whose shoes you are standing in.",
      },
      {
        num: "03",
        title: "Read the verdict",
        body: "Read all five verbatim sections alongside four side-by-side indicators (workload, group work, attendance, and would-take-again).",
      },
      {
        num: "04",
        title: "Plan your semester",
        body: "Save shortlisted classes to My semester and verify current timetable and credit rules in the official Waseda syllabus.",
      },
      {
        num: "05",
        title: "Pay it forward",
        body: "Once a term wraps up, share an honest write-up of how the course actually ran for the next cohort of students.",
      },
    ],
    ctaTitle: "Ready to chart your semester?",
    ctaBody:
      "Explore Waseda’s open courses and departmental listings, or contribute a class you have already completed.",
    ctaBrowse: "Browse courses",
    ctaWrite: "Write a review",
  },
  ja: {
    eyebrow: "ABOUT RATEMYCOURSE · 早稲田大学",
    heading: "シラバスの先にある、リアルな履修体験を。",
    headingParts: ["シラバスの先にある、", "リアルな履修体験を。"],
    headingAccent: "リアルな履修体験を。",
    mission:
      "公式シラバスでわかるのは授業の概要までで、実際に受けてみた空気感や負荷まではわかりません。RateMyCourse は早稲田大学の公式シラバス情報と、実際に履修した学生による無編集の体験談を並べて届けるコミュニティです。",
    missionSub:
      "自学部・専攻の枠を越えて、GEC 全学オープン科目や他学部提供科目を探したい早稲田生のために設計されています。",
    promiseTitle: "私たちが守ること",
    promises: [
      {
        icon: "catalog",
        title: "公式カタログと履修ガイドは無料公開",
        body: "掲載科目の基本情報・公式シラバスへのリンク・履修ガイドは、ログインなしで誰でも自由に閲覧できます。",
      },
      {
        icon: "verbatim",
        title: "原文そのままの学生レビュー",
        body: "投稿者の文章を要約・改変・自動機械翻訳することはありません。個人差のある体験を単一の平均点に丸めることもしません。",
      },
      {
        icon: "privacy",
        title: "公開範囲は投稿者自身がコントロール",
        body: "レビューごとの匿名・ニックネーム表示・写真公開、プロフィールカードの公開／非公開をいつでも自分で選べます。",
      },
      {
        icon: "independent",
        title: "独立した学生プロジェクト",
        body: "早稲田生チーム（WaseCrew）が独立して運営しており、大学当局の介入や広告・課金による順位操作は一切ありません。",
      },
    ],
    howEyebrow: "HOW IT WORKS",
    howTitle: "授業探しから科目登録までの5ステップ",
    howTitleParts: ["授業探しから科目登録までの", "5ステップ"],
    steps: [
      {
        num: "01",
        title: "授業を見つける",
        body: "科目名・科目コード・レビュー記載の教員名・開講箇所（GEC・SILS・CJL・各学部）から気になる授業を検索します。",
      },
      {
        num: "02 · 重要",
        focus: true,
        title: "書き手の背景を知る",
        body: "判定を読む前に、投稿者が任意公開した所属学部・学年・履修目的を確認し、自分の状況に近いかどうかを見極めます。",
      },
      {
        num: "03",
        title: "リアルな評価を読む",
        body: "5つの原文セクション（履修体験・向いている人・合わない人・成績評価・補足）と4つの指標を並べて確認します。",
      },
      {
        num: "04",
        title: "学期の候補を整理する",
        body: "気になる科目を「マイセメスター」に保存し、科目登録期間の前に公式シラバスと学部要項を照らし合わせます。",
      },
      {
        num: "05",
        title: "次の世代へつなぐ",
        body: "学期が終わったら、自分が登録前に知りたかったリアルな授業の様子を数分でシェアして後輩へバトンを渡します。",
      },
    ],
    ctaTitle: "今学期の授業を探してみませんか？",
    ctaBody:
      "全学オープン科目や各学部の授業を閲覧するか、すでに履修した科目の体験を投稿しましょう。",
    ctaBrowse: "授業を探す",
    ctaWrite: "レビューを書く",
  },
  zh: {
    eyebrow: "关于 RATEMYCOURSE · 早稻田大学",
    heading: "不止于官方课纲，看见真实的修课体验。",
    headingAccent: "真实的修课体验",
    mission:
      "官方课纲告诉你一门课讲什么，却很难告诉你真正上起来是什么感受。RateMyCourse 将早稻田大学官方 Syllabus 信息，与修过这门课的同学写下的完整、未经改写的真实经历并置呈现。",
    missionSub:
      "专为希望跨出本专业边界、探索早大 GEC 全校开放课与各学部课程的同学打造。",
    promiseTitle: "我们的四项承诺",
    promises: [
      {
        icon: "catalog",
        title: "免费开放官方目录与选课指南",
        body: "无需登录即可免费检索已收录课程信息、直达早大官方 Syllabus 并查阅全学部选课指南。",
      },
      {
        icon: "verbatim",
        title: "完整保留作者原文",
        body: "每份修课体验均原样保留作者的真实表达，不缩写、不润色、不平均成单一分数，也不做后台自动全量机翻。",
      },
      {
        icon: "privacy",
        title: "公开范围由作者自主决定",
        body: "每条评价可独立选择匿名或署名，个人名片与照片是否公开、是否上墙均由本人随时掌控。",
      },
      {
        icon: "independent",
        title: "独立学生社区项目",
        body: "由早大同学团队（WaseCrew）独立构建与维护，无校方干预，也不接受任何付费改榜或正文插链广告。",
      },
    ],
    howEyebrow: "HOW IT WORKS",
    howTitle: "从发现陌生好课到完成规划的 5 个步骤",
    steps: [
      {
        num: "01",
        title: "找到目标课程",
        body: "按课程名称、课程代码、评价记录的授课教师或开课单位（GEC、SILS、CJL 及各本科学部）快速检索。",
      },
      {
        num: "02 · 关键一步",
        focus: true,
        title: "先看写评价的人",
        body: "在看结论前，先了解作者自愿公开的学部、年级与选课目标，判断 TA 的视角是否贴近你的背景。",
      },
      {
        num: "03",
        title: "细读真实判断",
        body: "同时查看 4 项课程指标（负担、小组合作、出席要求、是否愿意再选）与完整的 5 段作者原文。",
      },
      {
        num: "04",
        title: "规划你的学期",
        body: "将心仪课程保存至「我的学期」，在选课轮次开启前对照官方 Syllabus 与学部要项核实学分规则。",
      },
      {
        num: "05",
        title: "把经验传给下一届",
        body: "修完课程后花几分钟写下你的真实感受，帮下一届选课的同学少走弯路。",
      },
    ],
    ctaTitle: "准备好规划这学期的选课了吗？",
    ctaBody:
      "浏览早稻田全校开放课与各学部目录，或为你已经修过的课程写下第一手体验。",
    ctaBrowse: "浏览课程",
    ctaWrite: "写评价",
  },
});

export function renderAbout(view) {
  const { main, escapeHtml } = view;
  const c = ABOUT_COPY[view.language] || ABOUT_COPY.en;
  const topSteps = c.steps.slice(0, 2);
  const bottomSteps = c.steps.slice(2, 5);

  const renderStep = (step) => `
    <article class="bento-step${step.focus ? " is-focus" : ""}">
      <span class="bento-step-num mono" aria-hidden="true">${escapeHtml(step.num)}</span>
      <h3>${escapeHtml(step.title)}</h3>
      <p>${escapeHtml(step.body)}</p>
    </article>`;

  const highlightAccent = (text, accent) => {
    const escaped = escapeHtml(text);
    if (!accent) return escaped;
    const escapedAccent = escapeHtml(accent);
    const idx = escaped.indexOf(escapedAccent);
    if (idx === -1) return escaped;
    return `${escaped.slice(0, idx)}<em>${escapedAccent}</em>${escaped.slice(idx + escapedAccent.length)}`;
  };

  const renderPhraseParts = (parts, fallback, accent) =>
    Array.isArray(parts)
      ? parts
          .map(
            (part) =>
              `<span class="keep-phrase">${highlightAccent(part, accent)}</span>`,
          )
          .join("<wbr>")
      : highlightAccent(fallback, accent);

  const headingMarkup = renderPhraseParts(c.headingParts, c.heading, c.headingAccent);
  const howTitleMarkup = renderPhraseParts(c.howTitleParts, c.howTitle);

  main.innerHTML = `<div class="about-bento">
    <section class="about-band-top" aria-labelledby="about-mission-title">
      <article class="bento-card bento-mission">
        <p class="eyebrow mono">${escapeHtml(c.eyebrow)}</p>
        <h1 id="about-mission-title">${headingMarkup}</h1>
        <p class="about-mission-lead">${escapeHtml(c.mission)}</p>
        <p class="about-mission-sub">${escapeHtml(c.missionSub)}</p>
      </article>
      <aside class="bento-card bento-promises" aria-labelledby="about-promise-title">
        <h2 id="about-promise-title">${escapeHtml(c.promiseTitle)}</h2>
        <ul class="promise-list">
          ${c.promises
            .map(
              (item) => `<li class="promise-row">
                <span class="promise-icon">${PROMISE_ICONS[item.icon] || ""}</span>
                <div>
                  <strong>${escapeHtml(item.title)}</strong>
                  <p>${escapeHtml(item.body)}</p>
                </div>
              </li>`,
            )
            .join("")}
        </ul>
      </aside>
    </section>

    <section class="about-band-how" aria-labelledby="about-how-title">
      <div class="about-section-head">
        <p class="eyebrow mono">${escapeHtml(c.howEyebrow)}</p>
        <h2 id="about-how-title">${howTitleMarkup}</h2>
      </div>
      <div class="bento-steps-top">
        ${topSteps.map(renderStep).join("")}
      </div>
      <div class="bento-steps-bottom">
        ${bottomSteps.map(renderStep).join("")}
      </div>
    </section>

    <section class="bento-card about-band-cta" aria-labelledby="about-cta-title">
      <div class="about-cta-copy">
        <h2 id="about-cta-title">${escapeHtml(c.ctaTitle)}</h2>
        <p>${escapeHtml(c.ctaBody)}</p>
      </div>
      <div class="about-cta-actions">
        <a class="button secondary pill-btn" href="./#/browse">${escapeHtml(c.ctaBrowse)}</a>
        <a class="button pill-cta" href="./#/share">${escapeHtml(c.ctaWrite)}</a>
      </div>
    </section>
  </div>`;
}
