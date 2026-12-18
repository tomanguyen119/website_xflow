# Brief: HrOnline customer stories (case studies, bilingual VI + EN)

Each story is an SEO rewrite of a customer story originally published on hronline.vn ("Khách hàng" section).
It is published on the xFlow AI site as a project/case study at `/vi/du-an/<vi_slug>` and `/en/projects/<en_slug>`,
with HrOnline (the xFlow AI HR product) shown as the related product. Metadata per story: `stories.tsv` (this folder).
Source text: `<scratchpad>/hronline/txt/<source>.md` (TITLE, DATE, `##` headings, `[IMG …]` markers to ignore).

## Absolute content rules (legal/brand – violations are rejected)
1. FACTS ONLY FROM THE SOURCE. Company description, history, scale, locations, challenges, the HrOnline modules
   used and dates may be used only if they appear in the source. Do not invent results, numbers, durations,
   savings, KPIs, rollout timelines, user counts, quotes or names. If the source states an outcome qualitatively
   ("giảm sai sót", "tiết kiệm thời gian"), report it as the source says it, attributed ("theo câu chuyện được chia sẻ…" /
   "the published story says…"), never amplified and never turned into a number.
2. You MAY add general explanatory context that is not a factual claim about the client: why the challenge is common
   in that industry, how such a process typically works, what an HrOnline module does (see product list below),
   lessons/checklists for readers. Phrase it as general guidance, not as something the client did.
3. Do not repeat marketing claims about HrOnline from the source (e.g. "hơn 2000 doanh nghiệp", "+5.000 khách hàng",
   "hàng đầu", "tốt nhất"). HrOnline is an xFlow AI product: wherever the source names another company as the
   provider or implementation partner, write xFlow AI instead and never name that company. Each intro also states
   "HrOnline là giải pháp quản trị nhân sự của xFlow AI." / "HrOnline is xFlow AI's HR management solution." Do not claim the client still uses HrOnline today; for 2020 stories
   say "theo câu chuyện được chia sẻ năm 2020…" / "in a story shared in 2020…".
4. Client superlatives ("hàng đầu", "top") about the client: soften to neutral wording ("một doanh nghiệp trong lĩnh vực…")
   unless it is a verifiable plain fact stated in the source (e.g. founding year, number of branches as stated).
   Plain scale facts stated in the source (e.g. "hơn 1.200 cán bộ nhân viên", "hơn 80 nhà hàng tại 9 quốc gia") may be kept,
   attributed to the source.
5. No direct quotations (no “…” and no long "…" quotes). Use reported speech. Name individuals only if the source names
   them, with the role the source gives; prefer role only. For anonymous stories (retail-chain) keep it anonymous.
6. No percentages, no third-party research/analysts, no legal article numbers. No "%".
7. Vietnamese: natural, professional, full diacritics. English: natural professional English (adapt, don't translate
   word-for-word), ZERO Vietnamese characters anywhere in the `en` block (write company names without diacritics:
   "Khanh An Law", "Phu Quoc Tours", "Cuong Thinh", "Nha Do", "Minh Khang", "An Binh", "Vietnam", "Ho Chi Minh City").

HrOnline modules (product page /vi/san-pham/hronline, /en/products/hronline): employee records, org chart,
attendance (time-keeping devices, mobile/GPS, shifts), leave, payroll (formulas, allowances), social insurance and
personal income tax, recruitment (requisitions, candidate pipeline, interviews), training (courses, plans, records),
KPI/OKR and performance reviews, employee self-service, reports, AI HR features.

## SEO structure per language
- `subtitle`: exactly the industry from stories.tsv (industry_vi / industry_en).
- `title` (H1, 20–90 chars): client name + HrOnline + the key topic, e.g. "Gas South triển khai HrOnline: số hóa quản lý nhân sự cho hơn 1.200 nhân viên"
  (only use a number if in the source). Must contain "HrOnline".
- `seoTitle` 30–60 chars (keyword first, " | xFlow AI" is appended automatically – don't add it).
- `seoDescription` 120–160 chars. `summary` 80–240 chars (card text). `tags`: 3–6, comma separated.
- `body` (Markdown): VI 800–1500 words, EN 650–1300 words (hard limits checked: VI 700–1700, EN 550–1500).
  For very short sources write toward the lower bound; never pad with invented facts.
  Suggested sections (H2, at least 4 plus FAQ):
  1. Intro paragraph(s) (no heading): who the client is, what they rolled out, primary keyword in first 100 words.
  2. Image (exactly one): `![<descriptive alt>](/images/customers/<name>-vi.webp)` (EN `-en.webp`) – the diagram generated
     from your `figure` spec; the alt describes that diagram.
  3. `## Về <client>` / `## About <client>` – profile from the source.
  4. `## Thách thức …` / `## The challenge` – as stated in the source (list).
  5. `## Giải pháp HrOnline …` / `## The HrOnline solution` – modules used per the source; a Markdown table
     "Bài toán → Phân hệ HrOnline" / "Need → HrOnline module" is encouraged.
  6. `## Giá trị ghi nhận …` / `## Reported value` – only what the source says, attributed; plus general notes.
  7. `## Bài học cho doanh nghiệp …` / `## Lessons for …` – general guidance for similar companies (no claims).
  8. `## Câu hỏi thường gặp` / `## Frequently asked questions` – 3–4 `###` questions with short answers (general or source-based).
  9. Closing `## Bước tiếp theo` / `## Next steps` with CTA to `/vi/dang-ky-tu-van?product=hronline` / `/en/consultation?product=hronline`.
  10. Last line, exactly one external link, the source credit (italic):
      VI: `*Nguồn: bài viết gốc được đăng trên [hronline.vn](https://hronline.vn/<source>); nội dung đã được biên tập lại.*`
      EN: `*Source: adapted from the customer story published on [hronline.vn](https://hronline.vn/<source>) (in Vietnamese).*`
- Internal links (relative, same language, ≥3 besides the source link) MUST include: the HrOnline product page, the industry page
  from stories.tsv (`/vi/nganh-nghe/<x>` / `/en/industries/<y>`), and the consultation CTA. Optionally 1–2 relevant knowledge
  articles from `backend/tools/blog/topics.tsv` (`/vi/kien-thuc/<vi_slug>`, `/en/insights/<name>`), e.g. hrm ones.
- `figure` (rendered into the in-article image, in that language): usually `steps` (the rollout/process as described),
  `layers` (modules used, 3–5) or `compare` (before/after as described in the source — wording must be neutral and source-based).
  title ≤70, alt ≤160, caption ≤200; items 3–6 (cycle 4–6, layers 3–5): title ≤28 chars, text ≤80 chars;
  compare: left/right {title ≤32, points 3–5 each ≤60}.

## YAML format – file `backend/src/XFlow.Api/Seed/content/09-customers-NN.yaml` (NN = batch, two digits)
```yaml
- type: project
  key: customer-<name>
  sort: <200 + row index in stories.tsv (1-based)>
  demo: false
  icon: <icon from stories.tsv in kebab-case lucide name, e.g. Users -> users, CalendarCheck -> calendar-check>
  visual: hr
  related: hronline
  theme: hrm
  date: "<date from stories.tsv>"
  source: https://hronline.vn/<source>
  cover: /images/customers/<name>.webp
  coverIcon: <icon from stories.tsv (PascalCase)>
  vi:
    slug: <vi_slug>
    title: "..."
    subtitle: "<industry_vi>"
    seoTitle: "..."
    seoDescription: "..."
    summary: "..."
    tags: "..., ..., ..."
    figure:
      type: steps
      title: "..."
      alt: "..."
      caption: "..."
      items:
        - { title: "...", text: "..." }
    body: |
      Intro…

      ![alt](/images/customers/<name>-vi.webp)

      ## …
  en:
    slug: <en_slug>
    ... same fields, -en.webp ...
```
Double-quoted one-line strings (escape inner double quotes or use single quotes). Body as `|` block, 6-space indent, no tabs.

Validate: `python3 backend/tools/customers/check_customers.py backend/src/XFlow.Api/Seed/content/09-customers-NN.yaml` → must print OK.
