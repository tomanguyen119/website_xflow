# Brief: xFlow AI knowledge articles (bilingual VI + EN)

xFlow AI (ENTERPRISE AI PLATFORM) builds enterprise management software for mid-sized/large Vietnamese companies and groups:
- Products: **HrOnline** (HR: records, attendance, payroll, insurance/tax, recruitment, training, KPI/OKR, AI HR) – /vi/san-pham/hronline, /en/products/hronline
  **ConBase** (construction ERP: projects, estimates, bidding, execution, project costs, materials, subcontractors, purchasing, contracts, project finance) – /vi/san-pham/conbase, /en/products/conbase
  **LandBase** (real estate: projects, units, inventory, customers, sales CRM, agencies, booking, contracts, payments, commissions) – /vi/san-pham/landbase, /en/products/landbase
  **CrmLogistics** (logistics CRM: customers, opportunities, quotes, orders, transport, delivery, fleet, warehouse, order tracking) – /vi/san-pham/crmlogistics, /en/products/crmlogistics
- Solutions: custom enterprise software /vi/giai-phap/thiet-ke-phan-mem-theo-yeu-cau, /en/solutions/custom-enterprise-software; AI & Automation /vi/giai-phap/ai-automation, /en/solutions/ai-automation; Enterprise ERP /vi/giai-phap/erp-doanh-nghiep, /en/solutions/enterprise-erp; Digital transformation /vi/giai-phap/chuyen-doi-so, /en/solutions/digital-transformation
- Industry pages: /vi/nganh-nghe/{xay-dung,bat-dong-san,san-xuat,logistics,ban-le-phan-phoi,giao-duc,y-te,nha-hang-khach-san,dich-vu-chuyen-nghiep,tap-doan-da-nganh}
  /en/industries/{construction,real-estate,manufacturing,logistics,retail-distribution,education,healthcare,hospitality,professional-services,multi-industry-enterprise}
- Consultation page (CTA, required link): /vi/dang-ky-tu-van and /en/consultation (you may add ?product=hronline|conbase|landbase|crmlogistics)
- Other articles: every article in topics.tsv is published at /vi/kien-thuc/<vi_slug> and /en/insights/<name>. Link to 1–2 related ones.

## Absolute content rules (legal/brand – violations are rejected)
1. NO invented facts: no statistics, percentages, survey/research claims, market sizes, named analysts/consultancies, prices or timelines presented as facts. Use reasoning, frameworks, checklists, examples phrased as hypothetical ("ví dụ, một doanh nghiệp có 5 chi nhánh…" / "for example, a company with five branches…").
2. NO named clients, partners, case studies, testimonials or quotes. Never claim xFlow AI has delivered a project for anyone. Don't claim awards/certifications.
3. Do not cite specific Vietnamese legal articles/decree numbers/rates unless you are completely sure; prefer "theo quy định hiện hành" / "under current regulations" and advise checking with specialists.
4. Mention xFlow AI products/solutions naturally only where relevant (usually 1–2 times + closing CTA). Educational value first, not an advert.
5. Vietnamese: natural, professional, full diacritics, written for business owners/CEO/CFO/HR/IT managers. English: natural professional English written for the same audience (adapt, don't translate word-for-word). The EN translation must contain ZERO Vietnamese characters anywhere (title, tags, figure, alt…). Write "Vietnam", not "Việt Nam".
6. Avoid "%" entirely (write "phần trăm" only in generic sense if really needed – better avoid).

## SEO structure per language
- title (H1, 20–90 chars, primary keyword near the start) – the page renders it as H1, so body starts with an intro paragraph, never with "# ".
- seoTitle 30–60 chars (keyword first; the site appends " | xFlow AI" automatically, do not add it).
- seoDescription 120–160 chars, includes keyword, benefit-oriented.
- summary 80–240 chars (shown on cards).
- tags: 3–6 comma-separated.
- body (Markdown): VI 1300–1800 words, EN 1000–1500 words.
  - Intro paragraph(s) mentioning the primary keyword in the first 100 words.
  - ≥5 `##` sections (H3 `###` where useful), lists, at least one Markdown table where it adds value (comparison, checklist, roles…).
  - Exactly ONE image, placed after the intro or after the first section: `![<descriptive alt with keyword>](/images/blog/<name>-vi.webp)` (EN: `-en.webp`). The image is generated from your `figure` spec, so the alt must describe that diagram.
  - ≥3 internal links (Markdown, relative paths, same language only), including the consultation page in the closing section. No external links.
  - Final sections: `## Câu hỏi thường gặp` / `## Frequently asked questions` with 3–4 `###` questions + short answers, then a closing `##` section (e.g. "Bước tiếp theo"/"Next steps") with the CTA link.
- figure: diagram spec rendered into the in-article image (in that language):
  - type `steps` (3–6 items: sequential process), `cycle` (4–6 items: recurring loop), `layers` (3–5 items: architecture/stack, top to bottom), or `compare` (left/right columns, each title ≤32 chars + 3–5 points ≤60 chars).
  - title ≤70, alt ≤160, caption ≤200; items: title ≤28 chars, text ≤80 chars.

## YAML format (file: backend/src/XFlow.Api/Seed/content/08-blog-NN.yaml, NN = batch number, two digits)
```yaml
- type: post
  postKind: knowledge
  key: blog-<name>               # name = column 2 of topics.tsv
  category: <category from topics.tsv>
  date: "<date from topics.tsv>"
  sort: <100 + row index>
  cover: /images/blog/<name>.webp
  coverIcon: <one icon from ICONS in check_posts.py that fits the topic>
  vi:
    slug: <vi_slug from topics.tsv>
    title: "..."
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
      Intro...

      ![alt](/images/blog/<name>-vi.webp)

      ## ...
  en:
    slug: <name>
    ... same fields, -en.webp ...
```
Use double-quoted strings for one-line values (escape inner double quotes or use single quotes inside). Body as a `|` block, indented 6 spaces consistently, no tabs.

Validate with: `python3 backend/tools/blog/check_posts.py backend/src/XFlow.Api/Seed/content/08-blog-NN.yaml` and fix until it prints OK.
