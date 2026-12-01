export const photos = (() => {
  "use strict";
  const defaults = {
    wall: { x: 0.5, y: 0.28, zoom: 1 },
    avatar: { x: 0.5, y: 0.5, zoom: 1 },
  };
  const clamp = (n, min, max, fallback) =>
    typeof n === "number" && Number.isFinite(n)
      ? Math.max(min, Math.min(max, n))
      : fallback;
  function pose(value, kind = "avatar") {
    const base = defaults[kind];
    return {
      x: clamp(value?.x, 0, 1, base.x),
      y: clamp(value?.y, 0, 1, base.y),
      zoom: clamp(value?.zoom, 1, 3, 1),
    };
  }
  function crops(value) {
    return { wall: pose(value?.wall, "wall"), avatar: pose(value?.avatar) };
  }
  function style(value, kind = "avatar") {
    const p = pose(value, kind);
    return `object-position:${p.x * 100}% ${p.y * 100}%;transform:scale(${p.zoom});transform-origin:${p.x * 100}% ${p.y * 100}%`;
  }
  function geometry(width, height, naturalWidth, naturalHeight, value) {
    const p = pose(value),
      scale = Math.max(width / naturalWidth, height / naturalHeight) * p.zoom;
    const w = naturalWidth * scale,
      h = naturalHeight * scale;
    return { w, h, x: (width - w) * p.x, y: (height - h) * p.y };
  }
  function create(profile, source = "") {
    return {
      source,
      path: profile?.avatar_path || "",
      file: null,
      url: "",
      removed: false,
      crops: crops(profile?.photo_crops),
      confirmed: crops(profile?.photo_crops),
      baseline: JSON.stringify(crops(profile?.photo_crops)),
      loading: false,
    };
  }
  const dirty = (state) =>
    Boolean(
      state &&
        (state.file ||
          state.removed ||
          JSON.stringify(state.crops) !== state.baseline),
    );
  function dispose(state) {
    if (state?.url) URL.revokeObjectURL(state.url);
  }
  const words = {
    zh: {
      title: "照片与构图 *",
      hint: "照片必填，可以使用真人照、插画或风景图。同一张图片分别调整横版名片和圆形头像。拖动照片或使用下方滑杆。",
      choose: "选择／更换照片",
      limit: "JPG、PNG 或 WebP，最大 5 MB。保存资料后才上传。",
      wall: "首页名片",
      avatar: "圆形头像",
      zoom: "缩放",
      x: "水平位置",
      y: "垂直位置",
      reset: "重置取景",
      cancel: "取消本次调整",
      confirm: "确认构图",
      remove: "移除照片",
      restore: "恢复照片",
      pending: "照片将在保存资料后从名片移除。",
      restored: "照片已恢复到当前预览。",
      cancelled: "已恢复上次确认的构图。",
      confirmed: "构图已用于预览，资料尚未保存。",
      selected: "照片已选好，请调整两种取景后保存。",
      error:
        "照片无法读取。请选择 5 MB 以内、4000 万像素以内的 JPG、PNG 或 WebP。",
      loading: "正在读取照片…",
      unavailable: "照片暂时无法加载。可重试进入此页，或选择另一张照片。",
      preview: "名片与头像预览",
      follow: "跟随当前输入和取景变化",
      author: "课程分享者",
      unnamed: "未填写昵称",
      noBio: "未填写简介",
      independent: "取景独立调整，不影响横版名片。",
      open: "预览公开效果",
      check: "检查公开效果",
      draft: "这份草稿尚未保存。检查取景和公开范围，再返回编辑。",
      back: "返回编辑",
      private: "个人名片：本人及管理员可见",
      public: "个人名片：公开",
      onWall: "首页名片墙：展示",
      offWall: "首页名片墙：不展示",
      separate: "体验中的身份与背景：仍按每条体验的公开选择",
      photoRemoved: "照片：待移除",
      noPhoto: "照片：未设置",
      photoReady: "照片：使用当前两种取景",
      wallYes: "保存后将在首页展示",
      wallNo: "此名片当前不会在首页展示",
    },
    en: {
      title: "Photo and framing *",
      hint: "A photo is required; portraits, illustrations, and landscapes are all welcome. Adjust the landscape card and round avatar separately. Drag the photo or use the sliders.",
      choose: "Choose / replace photo",
      limit: "JPG, PNG, or WebP, up to 5 MB. Uploads when you save.",
      wall: "Homepage card",
      avatar: "Round avatar",
      zoom: "Zoom",
      x: "Horizontal position",
      y: "Vertical position",
      reset: "Reset framing",
      cancel: "Cancel adjustments",
      confirm: "Confirm framing",
      remove: "Remove photo",
      restore: "Restore photo",
      pending: "The photo will be removed from your profile when you save.",
      restored: "Photo restored to this preview.",
      cancelled: "Last confirmed framing restored.",
      confirmed: "Framing is in the preview. Your profile is not saved yet.",
      selected: "Photo selected. Adjust both frames, then save.",
      error:
        "Cannot read this photo. Choose JPG, PNG, or WebP under 5 MB and 40 megapixels.",
      loading: "Reading photo…",
      unavailable:
        "Photo could not load. Reopen this page to retry, or choose another photo.",
      preview: "Card and avatar preview",
      follow: "Updates with your text and framing",
      author: "Course contributor",
      unnamed: "No nickname",
      noBio: "No introduction",
      independent: "Adjusts independently of the landscape card.",
      open: "Preview public appearance",
      check: "Check public appearance",
      draft:
        "This draft is not saved. Check the framing and visibility, then return to editing.",
      back: "Return to editing",
      private: "Profile: you and the administrator",
      public: "Profile: public",
      onWall: "Homepage wall: visible",
      offWall: "Homepage wall: hidden",
      separate:
        "Identity and background on experiences: chosen separately for each review",
      photoRemoved: "Photo: pending removal",
      noPhoto: "Photo: none",
      photoReady: "Photo: using these two frames",
      wallYes: "Will appear on the homepage after saving",
      wallNo: "This card will not appear on the homepage",
    },
    ja: {
      title: "写真とトリミング *",
      hint: "写真は必須です（本人の写真・イラスト・風景いずれも可）。横長カードと丸アイコンの切り抜きをそれぞれ調整できます。",
      choose: "写真を選択・変更",
      limit: "JPG・PNG・WebP（最大 5 MB）。保存時にアップロードされます。",
      wall: "トップページ用カード",
      avatar: "丸アイコン",
      zoom: "拡大",
      x: "左右の位置",
      y: "上下の位置",
      reset: "位置をリセット",
      cancel: "調整を取り消す",
      confirm: "切り抜きを確定",
      remove: "写真を削除",
      restore: "写真を元に戻す",
      pending: "プロフィールを保存すると写真が削除されます。",
      restored: "写真をプレビューに復元しました。",
      cancelled: "前回確定した切り抜きに戻しました。",
      confirmed: "プレビューに反映しました（まだ保存されていません）。",
      selected: "写真を選択しました。2種類の切り抜きを調整して保存してください。",
      error:
        "写真を読み込めませんでした。5 MB 以下・4000万画素以下の JPG・PNG・WebP を選択してください。",
      loading: "写真を読み込み中…",
      unavailable:
        "写真を読み込めませんでした。ページを開き直すか別の写真を選択してください。",
      preview: "カード・アイコンのプレビュー",
      follow: "入力内容と切り抜きがリアルタイムで反映されます",
      author: "レビュー投稿者",
      unnamed: "ニックネーム未入力",
      noBio: "自己紹介未入力",
      independent: "横長カードとは独立して調整できます。",
      open: "公開表示をプレビュー",
      check: "公開表示の確認",
      draft: "まだ保存されていません。切り抜きと公開範囲を確認して編集に戻ってください。",
      back: "編集に戻る",
      private: "プロフィール：本人と管理者のみ閲覧可",
      public: "プロフィール：公開",
      onWall: "トップページ掲載：表示",
      offWall: "トップページ掲載：非表示",
      separate: "各レビューでの署名・背景公開：レビューごとに個別設定",
      photoRemoved: "写真：削除予定",
      noPhoto: "写真：未設定",
      photoReady: "写真：現在の2種類の切り抜きを使用",
      wallYes: "保存後トップページに表示されます",
      wallNo: "現在トップページには表示されません",
    },
  };
  function markup(language, { required = true } = {}) {
    const w = words[language] || words.en;
    const heading = required
      ? w.title
      : language === "zh"
        ? "照片与构图（选填 · 头像展示与名片墙需上传）"
        : language === "ja"
          ? "写真とトリミング（任意 · アバター表示・ウォール掲載時に必須）"
          : "Photo and framing (optional · needed for review avatars & wall)";
    const hint = required
      ? w.hint
      : language === "zh"
        ? "可以使用真人照、插画或风景图；只阅读或普通写评价时可先跳过。同一张图片分别调整横版名片和圆形头像。"
        : language === "ja"
          ? "本人の写真・イラスト・風景いずれも使用できます。レビューの閲覧や通常投稿のみならスキップ可能です。"
          : "Portraits, illustrations, and landscapes are all welcome; optional for reading and writing reviews. Adjust the landscape card and round avatar separately.";
    return `<section class="photo-editor"><h2>${heading}</h2><p class="hint">${hint}</p><label for="profile-photo">${w.choose}</label><input id="profile-photo" type="file" accept="image/jpeg,image/png,image/webp"><p class="hint">${w.limit}</p><p id="photo-error" class="error" role="alert" hidden></p><div class="crop-tabs" role="tablist" aria-label="${heading}">${["wall", "avatar"].map((kind, i) => `<button type="button" id="crop-${kind}-tab" role="tab" aria-selected="${!i}" aria-controls="crop-panel" data-photo-mode="${kind}">${w[kind]}</button>`).join("")}</div><div id="crop-panel" role="tabpanel" aria-labelledby="crop-wall-tab"><div class="crop-frame" id="crop-frame" data-shape="wall"><img alt="${heading}" draggable="false"><span class="empty-photo">?</span></div></div><fieldset class="crop-controls">${[
      ["zoom", 1, 3, 0.01],
      ["x", 0, 100, 1],
      ["y", 0, 100, 1],
    ]
      .map(
        ([key, min, max, step]) =>
          `<label for="crop-${key}">${w[key]}<input id="crop-${key}" data-crop-key="${key}" type="range" min="${min}" max="${max}" step="${step}"></label>`,
      )
      .join(
        "",
      )}</fieldset><div class="crop-actions">${["reset", "cancel", "confirm"].map((action) => `<button class="button ${action === "confirm" ? "" : "secondary"} compact" type="button" data-photo-action="${action}">${w[action]}</button>`).join("")}</div><p id="crop-status" class="hint crop-status" role="status"></p><button class="text-link photo-remove" type="button" data-photo-action="remove">${w.remove}</button></section>`;
  }
  function previewMarkup(language) {
    const w = words[language] || words.en;
    const frame = (kind) =>
      `<div class="photo-window ${kind === "wall" ? "wall-window" : "avatar-window"}" data-photo-preview="${kind}"><img alt="${w[kind]}"><span class="empty-photo">?</span></div>`;
    return `<details class="profile-preview" id="live-preview"><summary>${w.preview}</summary><div><p class="hint">${w.follow}</p><article class="namecard">${frame("wall")}<div class="namecard__body"><p class="namecard__role" data-preview-role>${w.author}</p><h3 data-preview-name></h3><p class="namecard__term" data-preview-background></p><p class="namecard__focus" data-preview-bio></p><p class="small" data-preview-scope></p></div></article><div class="avatar-example">${frame("avatar")}<div><strong>${w.avatar}</strong><p class="hint">${w.independent}</p></div></div></div></details><dialog id="public-check" aria-labelledby="public-check-title"><div class="public-check-head"><h2 id="public-check-title" tabindex="-1">${w.check}</h2><button class="dialog-close" type="button" data-photo-action="close" aria-label="${w.back}">×</button></div><p>${w.draft}</p><div class="check-card"><article class="namecard">${frame("wall")}<div class="namecard__body"><p class="namecard__role" data-preview-role>${w.author}</p><h3 data-preview-name></h3><p class="namecard__term" data-preview-background></p><p class="namecard__focus" data-preview-bio></p></div></article><div class="avatar-example">${frame("avatar")}<strong>${w.avatar}</strong></div></div><ul id="check-summary"></ul></dialog>`;
  }
  function mount(
    root,
    state,
    language,
    onChange = () => {},
    pinnedWall = null,
    isCreator = false,
  ) {
    const w = words[language] || words.en,
      $ = (selector) => root.querySelector(selector),
      form = $("#profile-form"),
      frame = $("#crop-frame");
    if (!form || !frame) return () => {};
    let active = pinnedWall ? "avatar" : "wall",
      drag = null,
      alive = true,
      request = 0;
    if (pinnedWall) {
      const notice = document.createElement("p");
      notice.className = "hint";
      notice.textContent =
        language === "zh"
          ? "首页沿用已确认的 Cindy 历史名片。这里可调整个人名片与新体验的圆形头像。"
          : language === "ja"
            ? "トップページでは承認済みの Cindy カードが維持されます。ここでは丸アイコンを調整できます。"
            : "The homepage retains Cindy’s approved historical card. You can adjust the round avatar for your profile and new experiences here.";
      frame.parentElement.before(notice);
      $("[data-photo-mode=wall]").hidden = true;
    }
    const status = (text) => {
      $("#crop-status").textContent = text;
    };
    function draw() {
      const source = state.url || state.source,
        available = Boolean(
          source && !state.removed && source !== state.failedSource,
        ),
        p = state.crops[active];
      frame.dataset.shape = active;
      root.querySelectorAll("[data-photo-mode]").forEach((button) => {
        const selected = button.dataset.photoMode === active;
        button.setAttribute("aria-selected", String(selected));
        button.tabIndex = selected ? 0 : -1;
      });
      $("#crop-panel").setAttribute("aria-labelledby", `crop-${active}-tab`);
      ["x", "y", "zoom"].forEach((key) => {
        $("#crop-" + key).value = p[key] * (key === "zoom" ? 1 : 100);
      });
      const frames = [frame, ...root.querySelectorAll("[data-photo-preview]")];
      frames.forEach((window) => {
        const kind = window.dataset.photoPreview || active,
          img = window.querySelector("img"),
          initial = window.querySelector(".empty-photo"),
          pinned = kind === "wall" && window !== frame && pinnedWall,
          shownSource = pinned ? pinned.imageUrl : source,
          shown = Boolean(shownSource && (pinned || available));
        if (shownSource && img.getAttribute("src") !== shownSource)
          img.src = shownSource;
        img.hidden = !shown;
        img.style.cssText = style(pinned ? null : state.crops[kind], kind);
        initial.hidden = shown;
        initial.textContent = (form.elements.display_name.value.trim() || "?")
          .slice(0, 1)
          .toUpperCase();
      });
      $(".crop-controls").disabled = !available || state.loading;
      root
        .querySelectorAll(
          "[data-photo-action=reset],[data-photo-action=cancel],[data-photo-action=confirm]",
        )
        .forEach((button) => (button.disabled = !available || state.loading));
      const remove = $("[data-photo-action=remove]");
      remove.disabled = (!source && !state.removed) || state.loading;
      remove.textContent = state.removed ? w.restore : w.remove;
      root
        .querySelectorAll("[data-preview-name]")
        .forEach(
          (el) =>
            (el.textContent =
              form.elements.display_name.value.trim() || w.unnamed),
        );
      root
        .querySelectorAll("[data-preview-bio]")
        .forEach(
          (el) => (el.textContent = form.elements.bio.value.trim() || w.noBio),
        );
      root
        .querySelectorAll("[data-preview-background]")
        .forEach(
          (el) =>
            (el.textContent =
              pinnedWall?.term ||
              [form.elements.programme.value, form.elements.study_year.value]
                .filter(Boolean)
                .join(" · ")),
        );
      root
        .querySelectorAll("[data-preview-role]")
        .forEach(
          (el) =>
            (el.textContent = isCreator
              ? language === "zh"
                ? "网站作者"
                : language === "ja"
                  ? "サイト制作者"
                  : "Website creator"
              : w.author),
        );
      if (pinnedWall) {
        root
          .querySelectorAll(".namecard [data-preview-name]")
          .forEach((el) => (el.textContent = pinnedWall.name));
        root
          .querySelectorAll(".namecard [data-preview-bio]")
          .forEach((el) => (el.textContent = pinnedWall.focus));
      }
      $("[data-preview-scope]").textContent =
        form.elements.is_public.checked && form.elements.show_on_wall.checked
          ? w.wallYes
          : w.wallNo;
      const choices = [
        form.elements.is_public.checked ? w.public : w.private,
        form.elements.is_public.checked && form.elements.show_on_wall.checked
          ? w.onWall
          : w.offWall,
        state.removed ? w.photoRemoved : source ? w.photoReady : w.noPhoto,
        w.separate,
      ];
      $("#check-summary").replaceChildren(
        ...choices.map((text) => {
          const li = document.createElement("li");
          li.textContent = text;
          return li;
        }),
      );
    }
    const changed = () => {
      draw();
      onChange();
    };
    function click(event) {
      const mode = event.target.closest("[data-photo-mode]")?.dataset.photoMode;
      if (mode) {
        active = mode;
        draw();
        return;
      }
      const action = event.target.closest("[data-photo-action]")?.dataset
        .photoAction;
      if (action === "reset") {
        state.crops[active] = pose(null, active);
        changed();
      }
      if (action === "cancel") {
        state.crops = crops(state.confirmed);
        status(w.cancelled);
        changed();
      }
      if (action === "confirm") {
        state.confirmed = crops(state.crops);
        status(w.confirmed);
        changed();
      }
      if (action === "remove") {
        state.removed = !state.removed;
        status(state.removed ? w.pending : w.restored);
        changed();
      }
      if (action === "preview") {
        draw();
        $("#public-check").showModal();
        $("#public-check-title").focus();
      }
      if (action === "close") $("#public-check").close();
    }
    function input(event) {
      const key = event.target.dataset.cropKey;
      if (key) {
        state.crops[active][key] =
          Number(event.target.value) / (key === "zoom" ? 1 : 100);
        changed();
      } else if (event.target.closest("#profile-form")) draw();
    }
    async function choose(event) {
      if (event.target.id !== "profile-photo") return;
      const file = event.target.files?.[0];
      if (!file) return;
      const id = ++request,
        error = $("#photo-error");
      error.hidden = true;
      state.loading = true;
      status(w.loading);
      draw();
      let url = "";
      try {
        if (
          !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
          file.size > 5 * 1024 * 1024
        )
          throw Error();
        url = URL.createObjectURL(file);
        const img = new Image();
        img.src = url;
        await img.decode();
        if (
          !img.naturalWidth ||
          img.naturalWidth * img.naturalHeight > 40000000
        )
          throw Error();
        if (!alive || id !== request) {
          URL.revokeObjectURL(url);
          return;
        }
        if (state.url) URL.revokeObjectURL(state.url);
        state.failedSource = "";
        state.url = url;
        state.file = file;
        state.removed = false;
        state.crops = crops();
        state.confirmed = crops();
        status(w.selected);
      } catch (_) {
        if (url) URL.revokeObjectURL(url);
        if (alive && id === request) {
          error.textContent = w.error;
          error.hidden = false;
          event.target.value = "";
          status("");
        }
      } finally {
        if (alive && id === request) {
          state.loading = false;
          changed();
        }
      }
    }
    function down(event) {
      const img = frame.querySelector("img");
      if (
        state.removed ||
        !img.naturalWidth ||
        state.loading ||
        form.hasAttribute("aria-busy") ||
        event.button !== 0
      )
        return;
      event.preventDefault();
      const box = geometry(
        frame.clientWidth,
        frame.clientHeight,
        img.naturalWidth,
        img.naturalHeight,
        state.crops[active],
      );
      drag = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        pose: { ...state.crops[active] },
        dx: box.w - frame.clientWidth,
        dy: box.h - frame.clientHeight,
      };
      frame.setPointerCapture(event.pointerId);
    }
    function move(event) {
      if (!drag || drag.id !== event.pointerId) return;
      state.crops[active].x =
        drag.dx > 0.01
          ? clamp(drag.pose.x - (event.clientX - drag.x) / drag.dx, 0, 1, 0.5)
          : 0.5;
      state.crops[active].y =
        drag.dy > 0.01
          ? clamp(drag.pose.y - (event.clientY - drag.y) / drag.dy, 0, 1, 0.5)
          : 0.5;
      changed();
    }
    const up = () => (drag = null);
    function key(event) {
      if (
        pinnedWall ||
        !event.target.matches("[data-photo-mode]") ||
        !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)
      )
        return;
      event.preventDefault();
      active =
        event.key === "Home"
          ? "wall"
          : event.key === "End"
            ? "avatar"
            : active === "wall"
              ? "avatar"
              : "wall";
      draw();
      $(`[data-photo-mode=${active}]`).focus();
    }
    function imageError(event) {
      if (
        event.target.tagName === "IMG" &&
        event.target.closest(".crop-frame,.photo-window")
      ) {
        event.target.hidden = true;
        event.target.nextElementSibling.hidden = false;
        if (event.target.closest(".crop-frame")) {
          state.failedSource = event.target.getAttribute("src");
          status(w.unavailable);
          draw();
        }
      }
    }
    const media = matchMedia("(max-width:780px)"),
      preview = $("#live-preview");
    preview.open = !media.matches;
    const responsive = () => {
      preview.open = !media.matches;
    };
    media.addEventListener("change", responsive);
    root.addEventListener("click", click);
    root.addEventListener("input", input);
    root.addEventListener("change", choose);
    root.addEventListener("keydown", key);
    root.addEventListener("error", imageError, true);
    frame.addEventListener("pointerdown", down);
    frame.addEventListener("pointermove", move);
    ["pointerup", "pointercancel", "lostpointercapture"].forEach((name) =>
      frame.addEventListener(name, up),
    );
    draw();
    return () => {
      alive = false;
      request++;
      state.loading = false;
      root.removeEventListener("click", click);
      root.removeEventListener("input", input);
      root.removeEventListener("change", choose);
      root.removeEventListener("keydown", key);
      root.removeEventListener("error", imageError, true);
      media.removeEventListener("change", responsive);
      frame.removeEventListener("pointerdown", down);
      frame.removeEventListener("pointermove", move);
      ["pointerup", "pointercancel", "lostpointercapture"].forEach((name) =>
        frame.removeEventListener(name, up),
      );
    };
  }
  return Object.freeze({
    pose,
    crops,
    style,
    geometry,
    create,
    dirty,
    dispose,
    markup,
    previewMarkup,
    mount,
  });
})();
