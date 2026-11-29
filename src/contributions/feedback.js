export const reviewFeedback = (() => {
  "use strict";
  const english = {
    missing_detail:
      "Add at least one specific detail that helps someone choose the course, such as assignment frequency, assessment, or class format.",
    personal_attack:
      "Replace the personal attack with a description of a specific teaching practice or experience.",
    private_information:
      "Remove another person’s private information and keep the course experience.",
    identifiable_classmate:
      "Use a description such as “a group member” and remove details that identify a classmate.",
    off_topic: "Add information about taking this course.",
    marketing:
      "Remove promotional content and keep the useful course experience.",
    exact_duplicate:
      "This repeats your existing review of the same course and term. Please edit that review.",
    official_conflict:
      "Check the marked fields against the official source for this course and term.",
  };
  const japanese = {
    missing_detail:
      "課題の頻度・成績評価・授業形式など、履修判断の参考になる具体的な情報を1つ以上追加してください。",
    personal_attack:
      "個人攻撃の表現を控え、具体的な授業運営や履修体験の記述に置き換えてください。",
    private_information:
      "他者の個人情報を削除し、授業に関する体験のみを残してください。",
    identifiable_classmate:
      "受講生個人を特定できる記述を削除し、「グループメンバー」などの表現に置き換えてください。",
    off_topic: "この科目の履修に関する内容を入力してください。",
    marketing: "宣伝・勧誘表現を削除し、履修体験を残してください。",
    exact_duplicate:
      "同じ科目・同じ学期の既存レビューと重複しています。既存の投稿を編集してください。",
    official_conflict:
      "指摘された項目について、当学期の公式シラバス情報と照合してください。",
  };
  const fields = {
    course_name: ["课程名称", "Course title", "科目名"],
    course_code: ["课程代码", "Course code", "科目コード"],
    instructor: ["教师", "Instructor", "担当教員"],
    school: ["学部", "School", "学部"],
    studied_term: ["修读学期", "Term taken", "履修時期"],
    experience: ["课程体验", "Course experience", "履修体験"],
    workload: ["课程负担", "Workload", "負荷"],
    assessment: ["考核方式", "Assessment", "成績評価"],
    group_work: ["小组合作", "Group work", "グループワーク"],
    background: ["公开修课背景", "Shared background", "公開する履修背景"],
    public_choice: ["公开展示选择", "Public display choices", "公開設定"],
    fit: ["适合谁", "Good fit for", "向いている人"],
    avoid: ["不适合谁", "May not fit", "合わない人"],
    notes: ["补充说明", "Additional notes", "補足メモ"],
    teaching_language: ["授课语言", "Teaching language", "使用言語"],
    content_language: ["正文语言", "Review language", "レビュー言語"],
    credits: ["学分", "Credits", "単位数"],
    syllabus_url: ["官方课程链接", "Official course links", "公式シラバスURL"],
  };
  function message(item, language) {
    if (item.issue_code === "human_review") return item.message || "";
    if (language === "zh") return item.message || "";
    if (language === "ja") {
      if (item.issue_code === "off_topic" && item.range)
        return "指定箇所の無関係な記述を削除し、この科目の具体的な履修体験を残してください。";
      return japanese[item.issue_code] || "レビューの該当箇所を確認してください。";
    }
    if (item.issue_code === "off_topic" && item.range)
      return "Remove the unrelated content in the marked part and keep the specific course experience.";
    return english[item.issue_code] || "Please check this part of your review.";
  }
  function fieldLabel(name, language) {
    const idx = language === "zh" ? 0 : language === "ja" ? 2 : 1;
    return fields[name]?.[idx] || name;
  }
  function status(item, language) {
    const pick = (zh, en, ja) =>
      language === "zh" ? zh : language === "ja" ? ja : en;
    if (item.status === "pending" && item.moderation_queue === "retry_wait")
      return pick("等待重试", "Waiting for retry", "再試行待ち");
    if (item.status === "pending" && item.moderation_queue === "failed")
      return pick("审核暂缓", "Review paused", "審査保留中");
    if (item.status === "pending" && item.moderation_queue === "leased")
      return pick("审核中", "Reviewing", "審査中");
    return "";
  }
  const api = { message, fieldLabel, status };
  return api;
})();
