# RateMyCourse · Design

更新：2026-11-29（日本时间）。本文件是 RateMyCourse 现行与已获确认的视觉、信息架构、交互及动效规范入口。产品对象与业务规则见 [PRD.md](PRD.md)，模块边界与打包路径见 [ARCH.md](ARCH.md)，跨轮次审美判断与参考证据见本地 `Reference/Visual-Design-Library/TASTE.md` 与 `Reference/Feedback/design-taste.md`。

> **当前阶段区分**
> - **线上运行基线（`dbf219b`）**：Landing 已运行「蓝调岩岸海湾」正式版；工作区（`#/browse`、`#/saved`、`#/course/:id`、`#/share`、`#/mine`、`#/profile`、`guide.html`）仍运行旧版暖纸／酒红样式表（Stage 2A + 2B 功能已上线）。
> - **本版规范范围（已获用户拍板 `B1-B`，正在本地落地验收）**：保留深夜海湾 Landing 主视觉并升级其渐进毛玻璃顶栏与入场过渡；将全部工作区统一为**浅色海图室（Day Chartroom · 方案 B1-B 60-30-10 高对比体系）**，新增独立 Bento `About`（`#/about`）、升级 `#/browse` 为三段搜索胶囊（`Where` 暂置开发中占位）+ 真实字段专题清单、升级 `#/course/:id` 评价阅读排版、全站支持 `en / ja / zh` 三语界面，并接入暗到亮过渡与骨架屏加载。
> - **边界锁定**：后端表结构与 Google OAuth 认证在本轮保持冻结（不做 DB 迁移）；保持原生浏览器 ES modules 架构，不引入全站打包器或 React/Vue 框架；所有评价保留作者原文，不做后台自动全量机翻。

---

## 1. 品牌视觉桥接：深夜海湾（Night）→ 浅色海图室（Day · B1-B）

品牌统一使用 **RateMyCourse**。两套表面共用同一套字体体系、圆角比例、细线语言与克制动效，通过 60-30-10 高对比色板完成明暗桥接：

- **Landing · 深夜海湾（Night）**：倒悬东京夜城、深海蓝湾、暖光孤帆与蓝调枝叶前景，建立“出发与探索”的首屏叙事；随后进入深海蓝社区轮播（`#132d3f` 卡片 + 帆布琥珀 `#e6b37c` 强调）。
- **Workspace · 浅色海图室（Day · 方案 B1-B）**：遵循 `60%` 微暖帆布纸（`#f7f6f2`）+ `30%` 深海蓝骨架（`#0d2539`）+ `10%` 唯一焦点强调色 **东京塔信号朱红（`#cc3b18` / 暗底 `#ff784f`）**（直接呼应 Landing 倒悬东京塔与夜帆高光），彻底移除多色粉彩卡片。
  - **B1-B 焦点分工**：顶栏与 `#/about` 底部主按钮 `Write a review` 以及范围胶囊选中态保留深海蓝 `#0d2539`（维持导航骨架克制）；东京塔朱红 `#cc3b18` 专注落在画布核心交互与视觉焦点（搜索胶囊 `Search` 按钮、课程卡已保存实心 `★ Saved`、`#/about` 深海蓝使命卡左灯标与高亮词、`Step 02 · Know the reviewer` 核心步骤卡、首张专题卡顶线、评价数与正向指标信号）。

### 1.1 视觉 Token 表（方案 B1-B，全部通过 WCAG AA）

| 语义角色 | Landing（深夜海湾 · Night） | Workspace（浅色海图室 · B1-B） | 用途说明 |
| --- | --- | --- | --- |
| `--bg-canvas`（60%） | `#082034` / `#081926` / `#0c1c29` | `#f7f6f2` | 页面微暖帆布纸底，呼应 Landing `#f8f2e6` 字色 |
| `--bg-surface` | `#132d3f` / `#102c37` | `#ffffff` | 课程卡、评价区、搜索胶囊、Bento 白卡 |
| `--bg-surface-subtle` | `rgba(255, 255, 255, 0.06)` | `#edeae0` | 次级胶囊、指标底、骨架屏与轻衬底 |
| `--bg-glass-header` | `rgba(6, 20, 32, 0.62 → 0)` | `rgba(247, 246, 242, 0.90)` | 吸顶／下滑收紧态毛玻璃（`blur(12px)`） |
| `--ink-primary`（30%） | `#f8f2e6`（首屏）/ `#f2f0ea`（正文） | `#0a1b2a` | 主标题与正文（纸底 `16.14:1`） |
| `--ink-secondary` | `#bccad3` / `#b1c6cc` | `#3a4956` | 副文案、作者元信息、次级标签（纸底 `8.56:1`） |
| `--ink-muted` | `#8ca0ae` | `#55626e` | 时间戳、提示文案、开发中占位（纸底 `5.78:1`） |
| `--accent-primary`（30%） | `#e6b37c`（帆布琥珀） | `#0d2539`（深海蓝，白字 `#f8f2e6`；悬停 `#143652`） | `Write a review`、范围胶囊激活态、`#/about` 反转深海蓝使命卡与常规主按钮 |
| `--accent-beacon`（10%） | — | `#cc3b18`（悬停 `#b33011`，白字 `4.99:1`） | 唯一高饱和焦点色：搜索胶囊 `Search` 实心按钮、已保存态实心 `★ Saved`、`Step 02` 焦点徽章与边框、校徽圆点 |
| `--accent-beacon-ink` | — | `#b42f10`（纸底 `5.79:1` / 白底 `6.26:1`） | 浅底强调文字：步骤编号、专题眉标、评价计数与正向指标文字、链接悬停 |
| `--accent-beacon-on-dark` | — | `#ff784f`（`#0d2539` 上 `6.00:1`） | 深海蓝暗底灯标：使命卡左竖条、眉标、标题关键词、范围胶囊激活计数 |
| `--accent-beacon-wash` | — | `#fff0eb`（细边 `#f4bdad`） | 评价数胶囊、`What we promise` 图标底、正向指标轻衬底 |
| `--border-hairline` | `#29434d` / `#4a6172` | `#d8d2c5`（默认）/ `#b8b0a0`（悬停）/ `#9c9484`（强描边） | 1px 暖中性细线，拉开白卡与 `#f7f6f2` 纸底边界 |
| Bento / 专题卡片表面 | — | 反转深海蓝主卡 `#0d2539` + 单色纯白卡 `#ffffff`（焦点卡配朱红边框或 `3px` 顶线，无多色马卡龙粉彩） | 用于 `#/about` 5 步 Bento 与 `#/browse` 专题清单卡，靠明暗层级与单一朱红聚焦 |

### 1.2 圆角与层级

| 组件类型 | 圆角 | 阴影 / 边界 |
| --- | --- | --- |
| Bento 主卡 / 专题入口卡 | `20px` | 纯白卡配 `1px solid var(--border-hairline)` 与极轻深海色调阴影 `0 1px 2px rgba(10, 27, 42, 0.05), 0 8px 22px -14px rgba(10, 27, 42, 0.14)`；使命卡为深海蓝 `#0d2539` 反转卡 |
| 课程卡 / 面板容器 / 弹窗 | `14px` | `1px solid var(--border-hairline)` + 悬停描边加深至 `var(--border-hover)` |
| 搜索胶囊 / 主 CTA / 范围胶囊 | `999px` | 搜索胶囊配 `1.5px solid var(--border-hover)` 与浮层阴影，右侧 `Search` 按钮用实心朱红 `var(--accent-beacon)` 形成主焦点 |
| 表单输入框 / 指标徽章 / 身份标签 | `8px` | 清晰边框与 `focus-visible` 外框（`var(--focus-ring)`） |

### 1.3 字体与三语排版（`en` / `ja` / `zh`）

全站复用已保存在 `src/site/landing/assets/` 的本地开源字体，不新增重型中／日文 WebFont 阻塞加载：

- **Display / Headings**：`"Space Grotesk", "Hanken Grotesk"` + 系统 CJK 回退
- **UI Body**：`"Hanken Grotesk"` + 按 `html[lang]` 自动匹配：
  - `:lang(ja)`：`"Hiragino Sans", "Yu Gothic", "Noto Sans JP", sans-serif`
  - `:lang(zh)`：`"PingFang SC", "Hiragino Sans GB", "Noto Sans SC", sans-serif`
- **Metadata / 课程代码 / 学分 / 学期**：`"JetBrains Mono", ui-monospace, monospace`（全站统一承担课程编号与结构化指标的“海图坐标”视觉角色）。
- **三语策略**：
  - Landing、Workspace、About 与 Guide 全部界面文案支持 `en`、`ja`、`zh` 三语（服务早大 536 门日语授课 GEC 开放课与国际／华语学生），持久化于 `localStorage`。
  - **官方课程标题**保留早大官方原语言，不机翻改写；**课程评价五段正文**严格保留作者原文，不做后台自动全量机翻（已有人工／既有译文继续按 `PRD.md` §4 独立标注并默认收起原文切换）。

---

## 2. 导航与信息架构

### 2.1 Landing 顶栏（`.site-header`）

- **结构**：桌面与手机均保持单行 4 格全局 SaaS 入口（`min-height: 44px`），不做 The Goonies 1:1 滚动章节圆点配对。
- **4 格槽位（从左到右）**：
  1. **Course library**（`./#/browse` — 未登录时触发 Google 登录弹窗或按当前策略进入，滚动过 Hero 主 CTA 后给予轻微视觉强调）
  2. **Course guide**（`guide.html` — 免费直达）
  3. **About**（`./#/about` — 免费直达 Bento About 页；**替换原第 4 格的 `My profile` 位置**，因个人名片在 Landing 阶段无使用意义）
  4. **Language**（`EN / 日本語 / 中文` 下拉菜单；桌面支持悬停+点击并带 hover 缓冲延迟，手机点击展开，支持 `Escape` 关闭并归还焦点）
- **下滑毛玻璃收紧态**：
  - `scrollY ≈ 0`：保持原有顶部轻柔深蓝渐隐，让海湾首屏呼吸。
  - 滚过 Hero 阈值后：平滑过渡为深海蓝半透明毛玻璃（`rgba(8, 25, 38, 0.78)` + `backdrop-filter: blur(12px)` + 底部 `1px` 细白线），纵向 padding 收紧（`18px → 12px`）。

### 2.2 Workspace 顶栏（`courses-shell.html` / `guide.html`）

统一采用浅色海图室吸顶顶栏（滚离顶部后切换毛玻璃收紧态）：

- **左侧品牌与学校徽章**：`RateMyCourse` 字标 + 紧凑学校切换徽章 **`Waseda ▾`**（当前仅早稻田大学上线，点击展示当前范围并预告 2027 年计划扩展至日本 SGU A 类高校，不占用独立空页面）。
- **中部主导航**：
  - **`Browse`**（`#/browse` — 课程目录、搜索与专题清单；`Departments` 暂留 `#/browse` 筛选与胶囊内，待覆盖更多早大学部后再独立）
  - **`My semester`**（`#/saved` — 沿用现有个人收藏后端与去重逻辑，承接选课规划语义）
  - **`About`**（`#/about` — 独立 Bento 介绍页，确保 Landing 与登录后工作区都能直达）
  - **`Guide`**（`guide.html` — 免费官方选课指南）
- **右侧操作区**：
  - 语言下拉（`EN / 日本語 / 中文`，与 Landing 交互一致）
  - **`Write a review`**（深海蓝实心胶囊 CTA → `#/share`）
  - **账号 / 个人入口**：未登录显示 `Sign in`；已登录显示紧凑头像／账号菜单（含 `My profile` `#/profile`、`My reviews` `#/mine`、管理员 `Analytics` 与 `Sign out`）。
- **手机端（`≤ 780px`）**：顶栏收合为品牌 + `Waseda`、语言切换与菜单抽屉，确保主视口优先留给吸顶搜索胶囊与课程内容。

---

## 3. 核心页面规格与设计锚点

遵循 `DT-001`（`Reference/Feedback/design-taste.md`）：优先通过信息层级与自然对象交互完成引导，不添加“点这里 / DO THIS”式冗余提示。

### 3.1 Landing（蓝调岩岸海湾 · 正式五段结构维持）

保留已获批的五段主体结构与资产锁定（不重做主视觉）：
1. 升级后的固定四格顶栏（见 2.1）。
2. 两拍海湾 Hero（`bay-hero.js`）：倒悬东京夜城、夜帆与倒影、蓝调枝叶、`Chart your own course`、`Explore courses` 按钮、3 秒周期漂浮小帆船、第二拍 `RateMyCourse` 与 `Your Major is a Starting Point`、1px 白色引导线。
3. 3D 环形学生名片轮播（`student-carousel/`）：Shadow DOM 隔离、实时 `getContributorWall()` fail-closed 控制、翻面后点击名片任意空白处返回照片（`DT-001`）。
4. 课程原话轮播（`.voices`）：3 门真实课程／4 条原话，支持收藏切换与手势滑动，译文与原文严格区分。
5. 目录入口与居中页脚（`.official-band` / `.bay-footer`）：署名默认折叠在 `<details>` 中；Google 登录弹窗（`dialog.bay-dialog`）保留目标路由与收藏意图恢复。

### 3.2 独立 Bento About 页（`#/about` · 锚点 R17）

免费公开访问，不设登录门禁。采用 `max-width: 1160px` 居中三段 Bento 网格（桌面 `gap: 16px`，手机单列堆叠）：

1. **顶段非对称双栏（`1.6fr : 1fr`）**：
   - **左卡（反转深海蓝 `#0d2539` + 左侧 `5px` 朱红灯标 `#ff784f`）**：直白价值主张（借鉴 CCR 对比句式，贴合本校事实）——说明官方课纲只告诉你课程大纲写什么，真实体验来自上过课的早大同学；每个课程页将官方 Syllabus 信息与本校学生的完整原话体验并置呈现（**不声称**抓取全网匿名聚合分）。
   - **右卡（纯白 `#ffffff`）**：`What we promise` 4 条细线图标承诺（浅朱红衬底图标徽章；浏览官方目录与指南免费；评价保留作者原文不改写不机翻；名片与评价公开范围由作者自主控制；独立学生项目、无学校干预与付费改榜）。
2. **中段 `How it works`（5 卡非对称 Bento 网格：桌面首行 2 卡 + 次行 3 卡，手机单列；统一纯白单色卡片，去除 5 色粉彩）**：
   - **Step 01**：`Find the class` — 按课程、教师或学部搜索早大开放课与学部课程。
   - **Step 02 · 焦点卡（朱红边框 + 实心朱红 `02 · KEY STEP` 徽章，置于 Verdict 之前）**：`Know the reviewer` — 先看写评价的同学来自哪个学部、年级与选课目标，判断他的视角是否贴近你。
   - **Step 03**：`Read the verdict` — 查看真实修课经历、适合／不适合对象、考核方式与 4 项可选指标。
   - **Step 04**：`Plan your semester` — 把心仪课程加入 `My semester`，对照官方大纲整理候选组合。
   - **Step 05**：`Pay it forward` — 修完课后花几分钟分享你的真实经历，帮下一届同学少走弯路。
3. **底段通栏 CTA 白卡**：左文案 + 右双按钮（`Browse courses` 次按钮 + `Write a review` 深海蓝主按钮，与顶栏 B1-B 分工一致）。

### 3.3 课程发现页（`#/browse` · 锚点 R17 + R18）

作为 Landing 登录／进入后的核心工作台，整合以下四层结构：

1. **范围胶囊条（Scope Pills）**：位于搜索胶囊上方（类似 Airbnb 顶部分类 tab），一键切换高频维度：`All` | `Has reviews` | `GEC` | `SILS` | `CJL`（预留 `SPSE`，后续导入官方大纲后自动激活，不显示空壳死入口）。选中态使用深海蓝 `#0d2539`（计数字使用 `#ff784f`）。不额外堆叠冗余的 `Try:` 示例气泡。
2. **Airbnb 式三段搜索胶囊（`What | Who | Where`）**：
   - **初始展开态（桌面）**：单枚大圆角白底胶囊分为三段 + **东京塔朱红 `#cc3b18` 实心胶囊 `Search` 按钮**（画布第一主焦点）：
     - **`What`**：课程名称、课程代码或评价关键词（内置**真实数据库驱动的动态占位词**——仅从运行时已加载的「有已发布评价的真实课程名／代码」中轮播提示，绝不使用写死假词或 AI 编造词；聚焦、输入或 `prefers-reduced-motion` 时立即停止）。
     - **`Who`**：授课教师（本轮冻结数据库下匹配作者填报的 `review.teacher`，并在空结果／占位提示中诚实说明仅覆盖已有评价记录的教师；待后续大纲导入官方 `instructor` 字段后自动覆盖全目录）。
     - **`Where`**：与学部筛选解耦，当前为只读灰态占位（`Campus / building (under dev)` / `キャンパス・棟（開発中）` / `校区／教学楼（开发中）`），预留未来真实校区／教学楼字段接入。
   - **吸顶收紧态**：
     - 桌面下滚后收紧为紧凑单行胶囊，随顶栏高度同步贴合（消除滚动画布露底），点击任意段原地展开编辑面板。
     - 手机端延续已上线 `UX-001` 吸顶单胶囊，保持 IME 中文／日文输入法不中断，点击筛选图标展开全屏或顶部筛选面板。
3. **真实字段专题清单卡 + 最新评价区**（仅在无主动搜索／筛选条件时折叠展示于目录上方，搜索时收起让位给结果列表）：
   - 4 张单色纯白入口卡（去除 4 色马卡龙色块；首卡配 `3px` 朱红顶线，其余卡用 `--accent-beacon-ink` 眉标统一引导；点击即套用对应真实筛选条件，清楚标示真实课程数与评价条数，严格遵守 `PRD.md` §4，不做 `Easiest / Highest rated` 均分排名）：
     - `Lighter workload`（`workload <= 2`，仅计有效数值）
     - `Would take again`（`take_again`）
     - `Solo-friendly`（`group_work` 偏独立）
     - `English-taught Open Courses`（`language` + `GEC`）
   - 配一块紧凑的 `Recently reviewed` 卡片（按 `created_at` 展示最近真实投稿，直达课程页）。
4. **次级筛选栏（精简）**：
   - 保留：**授课语言**、**负担（1–5）**、**小组合作**、**体验作者**（以及未来大纲数据到位后在此承接 **`When` 曜日／時限与学期** 筛选，保持灵活）。
   - **明确移除**：删除现行代码中的 **「More filters: fit and avoid / 更多筛选：适合／不适合」** 折叠筛选块，减少低频噪声并降低移动端筛选面板复杂度。
   - **课程卡片**：默认有评价课程置顶、每次 36 门渐进展开；白底细边卡片展示课程代码（`JetBrains Mono`）、课程原名、提供方与语言胶囊、真实评价条数、4 项指标概览（不平均成客观难度）与对象级「加入 My semester」保存按钮。

### 3.4 课程详情页与评价区（`#/course/:id` · 锚点 R19）

- **顶部课程头**：面包屑（`Waseda › Provider › Course code`）、课程原名、`JetBrains Mono` 代码与学分胶囊、授课语言、官方 Syllabus 外链，以及右侧「加入 My semester」切换按钮与「写评价」按钮；0 评价官方目录课程保持官方信息主卡置顶（延续 Stage 2B）。
- **评价列表（借鉴 Product Hunt Replies 几何与身份层级）**：
  - **列表头**：左 `Student reviews (N)` 加粗标题 + 右侧轻量排序切换（默认最新 / 负担较轻优先等，基于现有字段）。
  - **左头像轨 + 行内身份行**：左侧 `32px` 圆形头像（作者自愿公开照片或克制首字母圆标），右侧紧跟作者署名（匿名则标明匿名）+ **行内轻量背景胶囊**（仅展示作者自愿公开的学部／年级／修读学期，绝不从正文推断），并与下方独立标注的 `Instructor (reported by author)` 物理区分。
  - **正文区（无重框嵌套）**：浅色高可读版面，完整展示 `PRD.md` §4 规定的 **4 项同时可见指标** 与 **5 段作者原文**（`experience`、`fit`、`avoid`、`assessment`、`notes`），不截断、不折叠成单选 tab、不润色改写；已有译文独立标记并保留原文查看。
  - **极简底部操作行**：单行低对比度细线图标与元信息（修读学期、原文／译文切换、复制链接、问题反馈）。
  - **预留左侧细竖线轨**：当前平铺呈现各条独立评价，左轨结构为 `PRD.md` §5.3 后续课程问答／追问回复预留无缝扩展位。
- **未解锁门禁**：延续方案 A（未登录或未补齐 3 项基础资料时展示官方课程信息、真实评价条数与解锁引导，后端封锁全文读取）。

### 3.5 我的学期、投稿、个人名片与选课指南

- **`#/saved`（My semester）**：复用课程卡片语汇与浅色海图室表面，清晰显示已保存课程数、提供方、学分与移除操作。
- **`#/share`、`#/mine`、`#/profile`、`guide.html`**：全面迁移至浅色海图室 token、统一圆角与三语排版；严格保留 `PRD.md` §4 既有校验与行为约束（两步无预选学期选择器、预览与提交分离、草稿状态诚实表达、头像与名片墙独立取景及保存失败不丢输入）。
- **新稿四步（本地候选）**：先选课，再将已选课程收为可更换摘要。四段进度依次标示学期、快速指标、写体验、公开预览。四项指标同屏，选中反馈留在原处，底部一次确认。写作以主体验为首，公开身份在写作和预览都直接可见。桌面从 1024px 起使用至多 1200px 的主栏和 320px 吸顶侧栏；窄屏单栏，输入至少 16px，触控操作至少 44px。
- **投稿动效**：明确导览操作后切换步骤并聚焦标题。只有进度填充使用短过渡，选项提供描边与底色反馈，减少动态效果时使用静态状态。


---

## 4. 动效、转场与可访问性

全部交互动效以原生浏览器能力与 CSS 合成属性（`transform`、`opacity`）为主，不引入第三方 UI 动效框架，严格遵循 `prefers-reduced-motion`：

1. **消除首屏白闪与 Landing 入场幕布（M07-A）**：
   - 在 `index.html` 内联关键首屏背景样式（Landing 路由 `#082034`，`#/` 工作区路由 `#f7f6f2`），并在脚本早期识别 `#/` 与 OAuth 回调路由，直接跳过海湾加载，消除切换闪烁。
   - 首次访问 Landing 预加载关键海湾图层并等待 `img.decode()`（上限 ≤ 800ms 超时兜底），完成 `250–400ms` 轻柔显影；同会话返回通过 `sessionStorage` 跳过幕布。
2. **深夜海湾 → 浅色海图室破晓过渡（M07-B）**：
   - 从 Landing 或 OAuth 回调进入工作区时执行 `250–350ms` 暗到亮交叉淡化，避免生硬切白。
3. **骨架屏加载（M02）**：
   - 用贴合真实课程卡与详情布局的静态／轻脉冲骨架屏替换现行 `"正在连接课程数据库…"` 纯文字占位；数据到位后执行 `150–200ms` 淡入。
4. **对象级微反馈（M05）**：
   - 「保存课程 / 加入 My semester」在点击时提供约 `120ms` 的 `transform: scale()` 轻弹反馈，并仅在数据库持久化成功后展示真实结果提示（不用成功动画冒充落库）。
5. **顶栏与搜索栏滚动收紧 + 动态占位词**：
   - Landing 与 Workspace 顶栏、Airbnb 搜索胶囊的收紧与展开控制在 `180–220ms` `cubic-bezier(0.22, 1, 0.36, 1)`。
   - 搜索框动态占位词基于真实已加载评价课程低速轮播，聚焦、输入或减少动态时立即静止。
6. **渐进式页面过渡（M01，可选渐进增强）**：
   - 在支持 `document.startViewTransition` 且未开启减少动态的浏览器中，为 `#/browse` ↔ `#/course/:id` 与 `#/about` 路由切换提供极轻量交叉过渡；不支持时即时切换，无任何降级报错。
7. **Landing 既有可访问性约束保留**：
   - 原生滚动不劫持滚轮；Hero 单一 GSAP ScrollTrigger scrub 同步维护 `inert` 与 `aria-hidden`；短横屏（`< 560px`）与 `prefers-reduced-motion` 下文档流完整可读；`-webkit-mask-image` 与 `100svh` 兼容 Safari；发布前须结合双端 Chrome 自动化检查与**实体手机 Safari 实测**。

---

## 5. 视觉资产政策与后续演进预留

### 5.1 现行资产清单

| 资产 | 当前政策 |
| --- | --- |
| `src/site/landing/assets/bay/`（7 张图） | 蓝调海湾正式素材：`bay-desktop.webp`、`bay-phone.webp`、`city.webp`、`city-mobile.webp`、`night-sail.webp`、`night-reflection.webp`、`background-min-3.png`（SHA-256 锁定）。 |
| `src/site/landing/student-carousel/` | 预构建 ESM 运行包、4 位贡献者肖像、Hanken 字体及 4 份开源许可证；可编辑 `src/` 不打入公开产物。 |
| `src/site/landing/assets/` 字体与许可证 | `Space Grotesk`、`Hanken Grotesk`、`JetBrains Mono` 及 `OFL-*.txt` 由 Landing 与 Workspace 共用。 |
| 根 `assets/`（3 张历史人物图） | 供 `src/identity/wall.js` 使用，路径不变。 |
| 已淘汰暖纸首页与探索稿 | 归档于仓库外 `Archive/Landing-WarmPaper-2026-11-26/`；兼容旧入口由 `pages-compatibility.json` 维护。 |

### 5.2 后续演进预留（不在本轮前端实现）

以下方向已确定接口预留，待对应数据或商业方案获批后再单独排期：
- **多学部官方大纲导入（`CJL | SILS | GEC | SPSE`）**：导入官方 `instructor`、`day/period`、`campus` 等字段时，须按学年／学期版本归档（不覆盖删除已停开或随离职教师结束的历史课程及评价）；上线后搜索胶囊 `Who` 自动覆盖全库、筛选区激活 `When`、范围胶囊激活 `SPSE`。
- **多校扩展（日本 SGU A 类高校，目标 2027 年 3 月前）**：顶栏 `Waseda ▾` 徽章已预留学校切换位置。
- **右侧第一方抽屉（Sponsored + RAG 选课建议）**：保留「顶部明确标注 `Sponsored` + 下方明确标注 `AI-generated` 且基于本站评价出处」的右侧滑出抽屉交互模式供后续商业化与 `PRD.md` §5.3 RAG 助手评估；**绝不**接入 Google AdSense 自动正文插链。

设计评审入口沿用项目指定 Figma 文件「宇宙」内的 Page「乱画画」（`JlEzT4mV1cFIY8zHvyGXfg` / `22089:2`）。

---

## 6. 维护规则

- 视觉、信息层级、交互或资产政策改变时更新本文件；实现位置、module 接口或打包机制变化更新 [ARCH.md](ARCH.md)；产品对象、权限与内容保护规则更新 [PRD.md](PRD.md)。
- 历史批准依据保留在 [direction-approved.md @ 77a2aea](https://github.com/huangyuanchang2006/ratemycourse/blob/77a2aea999b5c6be98601368097d7658d4bc3f9f/direction-approved.md)。
- 关键实现入口：[启动入口](src/site/index.js)、[Landing 装配](src/site/landing/index.js)、[海湾 Hero](src/site/landing/bay-hero.js)、[Landing CSS](src/site/landing/landing.css)、[工作区外壳](courses-shell.html)、[工作区装配](src/site/workspace.js)、[工作区 CSS](src/site/workspace.css)、[课程目录与筛选](src/catalog/index.js)。
