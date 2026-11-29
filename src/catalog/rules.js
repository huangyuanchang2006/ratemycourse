// Waseda official undergraduate listing, checked 2026-10-24.
// IDs are application keys; retain PSE / JCulP / SILS / CJL for historical data.
const providerCatalog = [
  {
    id: "PSE",
    zh: "政治经济学部",
    ja: "政治経済学部",
    en: "School of Political Science and Economics",
    url: "https://www.waseda.jp/fpse/pse/",
    kind: "school",
  },
  {
    id: "LAW",
    zh: "法学部",
    ja: "法学部",
    en: "School of Law",
    url: "https://www.waseda.jp/folaw/law/",
    kind: "school",
  },
  {
    id: "CMS",
    zh: "文化构想学部",
    ja: "文化構想学部",
    en: "School of Culture, Media and Society",
    url: "https://www.waseda.jp/flas/cms/",
    kind: "school",
  },
  {
    id: "HSS",
    zh: "文学部",
    ja: "文学部",
    en: "School of Humanities and Social Sciences",
    url: "https://www.waseda.jp/flas/hss/",
    kind: "school",
  },
  {
    id: "EDU",
    zh: "教育学部",
    ja: "教育学部",
    en: "School of Education",
    url: "https://www.waseda.jp/fedu/edu/",
    kind: "school",
  },
  {
    id: "COMM",
    zh: "商学部",
    ja: "商学部",
    en: "School of Commerce",
    url: "https://www.waseda.jp/fcom/soc/",
    kind: "school",
  },
  {
    id: "FSE",
    zh: "基干理工学部",
    ja: "基幹理工学部",
    en: "School of Fundamental Science and Engineering",
    url: "https://www.fse.sci.waseda.ac.jp/",
    kind: "school",
  },
  {
    id: "CSE",
    zh: "创造理工学部",
    ja: "創造理工学部",
    en: "School of Creative Science and Engineering",
    url: "https://souzou.w.waseda.jp/",
    kind: "school",
  },
  {
    id: "ASE",
    zh: "先进理工学部",
    ja: "先進理工学部",
    en: "School of Advanced Science and Engineering",
    url: "https://www.ase.sci.waseda.ac.jp/",
    kind: "school",
  },
  {
    id: "SSS",
    zh: "社会科学部",
    ja: "社会科学部",
    en: "School of Social Sciences",
    url: "https://www.waseda.jp/fsss/sss/",
    kind: "school",
  },
  {
    id: "HUM",
    zh: "人间科学部",
    ja: "人間科学部",
    en: "School of Human Sciences",
    url: "https://www.waseda.jp/fhum/hum/",
    kind: "school",
  },
  {
    id: "SPORT",
    zh: "体育科学部",
    ja: "スポーツ科学部",
    en: "School of Sport Sciences",
    url: "https://www.waseda.jp/fsps/sps/",
    kind: "school",
  },
  {
    id: "SILS",
    zh: "国际教养学部",
    ja: "国際教養学部",
    en: "School of International Liberal Studies",
    url: "https://www.waseda.jp/fire/sils/",
    kind: "school",
  },
  {
    id: "JCulP",
    zh: "JCulP 日本文化研究项目（文化构想学部）",
    ja: "国際日本文化論プログラム",
    en: "JCulP · Global Studies in Japanese Cultures (CMS)",
    url: "https://www.waseda.jp/flas/cms/en/applicants-2/admission/jculp/",
    kind: "programme",
    school: "CMS",
  },
  {
    id: "CJL",
    zh: "CJL 日语教育研究中心",
    ja: "日本語教育研究センター",
    en: "CJL · Center for Japanese Language",
    url: "https://www.waseda.jp/inst/cjl/en/students/registration/",
    kind: "centre",
  },
  {
    id: "GEC",
    zh: "GEC 全球教育中心（全校开放课）",
    ja: "グローバルエデュケーションセンター（全学オープン科目）",
    en: "GEC · Global Education Center (Open Courses)",
    url: "https://www.waseda.jp/inst/gec/en/undergraduate/registration/",
    kind: "centre",
    submittable: false,
  },
];
// Keep `providers` restricted to the 15 DB-allowed `suggested_course_provider` values
// while `browseProviders` includes GEC open courses for catalog browsing & search.
const providers = providerCatalog
  .filter((provider) => provider.submittable !== false)
  .map((provider) => provider.id);
const browseProviders = providerCatalog.map((provider) => provider.id);
const providerInfo = (value) =>
  providerCatalog.find((provider) => provider.id === value);
const providerLabel = (value, language = "en") => {
  const item = providerInfo(value);
  if (!item) return value || "";
  const name = item[language] || item.en;
  return name.startsWith(`${item.id} `) ? name : `${item.id} · ${name}`;
};
const providerMatches = (actual, selected) =>
  actual === selected || providerInfo(actual)?.school === selected;
const providerSearchText = (value) => {
  const item = providerInfo(value);
  const school = providerInfo(item?.school);
  return [
    value,
    item?.zh,
    item?.ja,
    item?.en,
    school?.zh,
    school?.ja,
    school?.en,
  ]
    .filter(Boolean)
    .join(" ");
};
const groups = ["none", "some", "heavy", "mixed"];
const contentLanguages = ["zh", "en", "ja", "mixed", "other"];
const terms = [
  {
    value: "Spring 2026",
    zh: "2026 年春季",
    ja: "2026年春学期",
    en: "Spring 2026",
  },
  {
    value: "Fall 2026",
    zh: "2026 年秋季",
    ja: "2026年秋学期",
    en: "Fall 2026",
  },
  {
    value: "Fall 2025",
    zh: "2025 年秋季",
    ja: "2025年秋学期",
    en: "Fall 2025",
  },
];
const text = (value) => String(value ?? "").trim();
const normalizeTerm = (value) => {
  if (["unknown", "Unknown"].includes(value)) return "Unknown";
  const match = /^(\d{4})-(spring|fall)$/i.exec(value || "");
  if (match) {
    return `${match[2].toLowerCase() === "spring" ? "Spring" : "Fall"} ${match[1]}`;
  }
  const jpMatch = /^(\d{4})\s*年\s*(春学期|秋学期)$/.exec(value || "");
  if (jpMatch) {
    return `${jpMatch[2] === "春学期" ? "Spring" : "Fall"} ${jpMatch[1]}`;
  }
  const cnMatch = /^(\d{4})\s*年\s*(春季|秋季)$/.exec(value || "");
  if (cnMatch) {
    return `${cnMatch[2] === "春季" ? "Spring" : "Fall"} ${cnMatch[1]}`;
  }
  return (
    terms.find((term) => [term.value, term.zh, term.ja, term.en].includes(value))
      ?.value ||
    value ||
    ""
  );
};
const termLabel = (value, language) => {
  const normalized = normalizeTerm(value);
  if (normalized === "Unknown") {
    return language === "zh"
      ? "修读学期不详"
      : language === "ja"
        ? "履修学期不明"
        : "Term taken not known";
  }
  const match = /^(Spring|Fall) (\d{4})$/.exec(normalized);
  if (match) {
    if (language === "zh") {
      return `${match[2]} 年${match[1] === "Spring" ? "春季" : "秋季"}`;
    }
    if (language === "ja") {
      return `${match[2]}年${match[1] === "Spring" ? "春学期" : "秋学期"}`;
    }
    return normalized;
  }
  return value || "";
};

function matchesWorkload(rawWorkload, filterValue) {
  if (!filterValue) return true;
  if (rawWorkload === null || rawWorkload === undefined || rawWorkload === "")
    return false;
  const num = Number(rawWorkload);
  if (!Number.isFinite(num) || num < 1 || num > 5) return false;
  if (filterValue === "light") return num <= 2;
  if (filterValue === "heavy") return num >= 4;
  return num === Number(filterValue);
}

function filterCatalog(courses, reviews, filters = {}) {
  const searchableText = (value) =>
    text(value).normalize("NFKC").toLocaleLowerCase().replace(/\s+/gu, "");
  const includes = (value, needle) =>
    searchableText(value).includes(searchableText(needle));
  const authorIds = Array.isArray(filters.authorReviewIds)
    ? new Set(filters.authorReviewIds)
    : null;
  const teacherQuery = text(filters.teacher);
  const hasReviewFilters = Boolean(
    filters.workload ||
      filters.group ||
      filters.takeAgain ||
      teacherQuery ||
      text(filters.fit) ||
      text(filters.avoid) ||
      filters.author ||
      authorIds,
  );
  const countFor = (course, allCount) => {
    if (allCount > 0) return allCount;
    if (typeof filters.reviewCounts === "function")
      return Number(filters.reviewCounts(course.id) || 0);
    if (filters.reviewCounts && typeof filters.reviewCounts === "object")
      return Number(filters.reviewCounts[course.id] || 0);
    return allCount;
  };
  const results = courses.flatMap((course) => {
    if (
      (filters.provider &&
        !providerMatches(course.provider, filters.provider)) ||
      (filters.language && course.language !== filters.language)
    )
      return [];
    const all = reviews.filter((review) => review.course_id === course.id);
    const reviewCount = countFor(course, all.length);
    if (filters.reviewedOnly && reviewCount === 0) return [];
    const matching = all.filter(
      (review) =>
        (authorIds
          ? authorIds.has(review.id)
          : !filters.author || review.public_display_name === filters.author) &&
        matchesWorkload(review.workload, filters.workload) &&
        (!filters.group || review.group_work === filters.group) &&
        (!filters.takeAgain || review.take_again === filters.takeAgain) &&
        (!teacherQuery || includes(review.teacher, teacherQuery)) &&
        includes(review.fit, filters.fit) &&
        includes(review.avoid, filters.avoid),
    );
    if (hasReviewFilters && !matching.length) return [];
    const searchable = hasReviewFilters ? matching : all;
    const courseText = `${course.title} ${course.course_code || ""} ${providerSearchText(course.provider)}`;
    if (
      text(filters.query) &&
      !includes(courseText, filters.query) &&
      !searchable.some((review) =>
        includes(
          [
            review.teacher,
            review.experience,
            review.assessment,
            review.fit,
            review.avoid,
            review.notes,
          ].join(" "),
          filters.query,
        ),
      )
    )
      return [];
    return [
      {
        course,
        reviews: matching,
        totalReviews: all.length,
        reviewCount,
        hasReviewFilters,
      },
    ];
  });
  if (filters.sortByReviews) {
    results.sort((a, b) => {
      const aHas = a.reviewCount > 0 ? 1 : 0;
      const bHas = b.reviewCount > 0 ? 1 : 0;
      if (bHas !== aHas) return bHas - aHas;
      if (b.reviewCount !== a.reviewCount) return b.reviewCount - a.reviewCount;
      return String(a.course.title || "").localeCompare(
        String(b.course.title || ""),
      );
    });
  }
  return results;
}

export {
  providerCatalog,
  providerInfo,
  providerLabel,
  providerMatches,
  providers,
  browseProviders,
  groups,
  contentLanguages,
  terms,
  normalizeTerm,
  termLabel,
  filterCatalog,
};
