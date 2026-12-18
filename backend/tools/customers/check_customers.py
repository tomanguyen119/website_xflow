#!/usr/bin/env python3
"""Validate customer-story seed YAML (Seed/content/09-customers-*.yaml): SEO fields, structure, links, figure,
language purity, source attribution and no invented numbers/quotes.
Usage: python3 check_customers.py [file.yaml ...]"""
import re, sys, glob, os, yaml

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'blog'))
import check_posts as cp  # noqa: E402

SEED = cp.SEED
# Name of the former HrOnline provider must never appear (stored split so the repo never contains it).
FORMER_PROVIDER = 'soft' + 'one'
# Banned: percentages, third-party research, and marketing counts of HrOnline users carried over from the source site.
BANNED = re.compile(cp.BANNED.pattern + r'|\d[\d.,]*\s*\+?\s*(doanh nghiệp|khách hàng) (đang )?(sử dụng|tin dùng)|\d[\d.,]*\+?\s*(companies|businesses|customers) (use|trust)|' + FORMER_PROVIDER, re.I)
QUOTE = re.compile(r'[“”]|"[^"\n]{40,}"')

def load_stories():
    s = {}
    for line in open(os.path.join(HERE, 'stories.tsv'), encoding='utf-8'):
        if line.startswith('#') or not line.strip(): continue
        b, name, src, date, vi, en, icon, ivi, ien, ipage = line.rstrip('\n').split('\t')
        pv, pe = ipage.split('|')
        s[name] = dict(batch=b, src=src, date=date, vi=vi, en=en, icon=icon, ind_vi=ivi, ind_en=ien, page_vi=pv, page_en=pe)
    return s

def valid_links(stories):
    links = cp.valid_links(cp.load_topics())
    for t in stories.values():
        links.add(f"/vi/du-an/{t['vi']}"); links.add(f"/en/projects/{t['en']}")
    return links

def check(path, stories, links):
    errs = []
    data = yaml.safe_load(open(path, encoding='utf-8'))
    if not isinstance(data, list) or not data: return [f'{path}: must be a non-empty YAML list']
    for it in data:
        key = it.get('key', '?'); name = key.removeprefix('customer-')
        w = f'{os.path.basename(path)}:{key}'
        t = stories.get(name)
        if not t: errs.append(f'{w}: key must be customer-<name> from stories.tsv'); continue
        if it.get('type') != 'project': errs.append(f'{w}: type must be project')
        if it.get('demo') is not False: errs.append(f'{w}: demo must be false')
        if it.get('related') != 'hronline': errs.append(f'{w}: related must be "hronline"')
        if it.get('theme') != 'hrm': errs.append(f'{w}: theme must be hrm')
        if str(it.get('date')) != t['date']: errs.append(f'{w}: date must be "{t["date"]}"')
        if it.get('cover') != f'/images/customers/{name}.webp': errs.append(f'{w}: cover must be /images/customers/{name}.webp')
        if it.get('coverIcon') not in cp.ICONS: errs.append(f'{w}: coverIcon must be one of the allowed icons')
        if it.get('source') != f'https://hronline.vn/{t["src"]}': errs.append(f'{w}: source must be https://hronline.vn/{t["src"]}')
        for lang in ('vi', 'en'):
            tr = it.get(lang) or {}
            wl = f'{w}[{lang}]'
            if tr.get('slug') != t[lang]: errs.append(f'{wl}: slug must be {t[lang]}')
            if tr.get('subtitle') != t[f'ind_{lang}']: errs.append(f'{wl}: subtitle must be the industry "{t["ind_" + lang]}"')
            title = tr.get('title') or ''
            if not 20 <= len(title) <= 90: errs.append(f'{wl}: title 20-90 chars (has {len(title)})')
            if 'HrOnline' not in title: errs.append(f'{wl}: title must mention HrOnline')
            st = tr.get('seoTitle') or ''
            if not 30 <= len(st) <= 60: errs.append(f'{wl}: seoTitle 30-60 chars (has {len(st)})')
            sd = tr.get('seoDescription') or ''
            if not 120 <= len(sd) <= 160: errs.append(f'{wl}: seoDescription 120-160 chars (has {len(sd)})')
            sm = tr.get('summary') or ''
            if not 80 <= len(sm) <= 240: errs.append(f'{wl}: summary 80-240 chars (has {len(sm)})')
            tags = [x.strip() for x in (tr.get('tags') or '').split(',') if x.strip()]
            if not 3 <= len(tags) <= 6: errs.append(f'{wl}: 3-6 comma separated tags')
            cp.check_figure(tr.get('figure'), wl, errs)
            body = tr.get('body') or ''
            n = cp.words(body)
            lo, hi = (700, 1700) if lang == 'vi' else (550, 1500)
            if not lo <= n <= hi: errs.append(f'{wl}: body {lo}-{hi} words (has {n})')
            if re.search(r'^# ', body, re.M): errs.append(f'{wl}: no H1 (#) in body')
            h2 = re.findall(r'^## (.+)$', body, re.M)
            if len(h2) < 4: errs.append(f'{wl}: at least 4 H2 sections (has {len(h2)})')
            faq = 'Câu hỏi thường gặp' if lang == 'vi' else 'Frequently asked questions'
            if f'## {faq}' not in body: errs.append(f'{wl}: needs "## {faq}" section')
            else:
                q = re.findall(r'^### ', body.split(f'## {faq}', 1)[1].split('\n## ')[0], re.M)
                if not 3 <= len(q) <= 4: errs.append(f'{wl}: FAQ needs 3-4 ### questions (has {len(q)})')
            img = f'/images/customers/{name}-{lang}.webp'
            imgs = re.findall(r'!\[([^\]]*)\]\(([^)\s]+)\)', body)
            if len(imgs) != 1 or imgs[0][1] != img or len(imgs[0][0]) < 10: errs.append(f'{wl}: body must contain exactly one image ![descriptive alt]({img})')
            src = f'https://hronline.vn/{t["src"]}'
            links_in = re.findall(r'(?<!!)\[([^\]]+)\]\(([^)\s]+)\)', body)
            internal = []
            for txt, url in links_in:
                if url.startswith('http'):
                    if url != src: errs.append(f'{wl}: the only external link allowed is the source {src}: {url}')
                    continue
                internal.append(url)
                u = url.split('#')[0].split('?')[0].rstrip('/')
                if not u.startswith(f'/{lang}'): errs.append(f'{wl}: link must be internal to /{lang}: {url}')
                elif u not in links: errs.append(f'{wl}: unknown internal link {url}')
            if src not in body: errs.append(f'{wl}: must credit the original story with a link to {src}')
            if len(internal) < 3: errs.append(f'{wl}: at least 3 internal links (has {len(internal)})')
            prod = '/vi/san-pham/hronline' if lang == 'vi' else '/en/products/hronline'
            if not any(u.startswith(prod) for u in internal): errs.append(f'{wl}: must link to {prod}')
            ind = f"/vi/nganh-nghe/{t['page_vi']}" if lang == 'vi' else f"/en/industries/{t['page_en']}"
            if not any(u.startswith(ind) for u in internal): errs.append(f'{wl}: must link to industry page {ind}')
            cta = '/vi/dang-ky-tu-van' if lang == 'vi' else '/en/consultation'
            if not any(u.startswith(cta) for u in internal): errs.append(f'{wl}: must link to {cta}')
            if '|' not in body and not re.search(r'^\s*[-*] ', body, re.M): errs.append(f'{wl}: use at least a list or a table')
            alltext = yaml.safe_dump(tr, allow_unicode=True)
            for m in BANNED.finditer(alltext): errs.append(f'{wl}: banned claim/statistic/name: "{m.group(0)}"')
            for m in QUOTE.finditer(body): errs.append(f'{wl}: no direct quotations, use reported speech: "{m.group(0)[:50]}"')
            if lang == 'en' and cp.VI_CHARS.search(alltext):
                m = cp.VI_CHARS.search(alltext); errs.append(f'{wl}: Vietnamese characters in EN near "{alltext[max(0, m.start()-30):m.start()+10]}"')
            if lang == 'vi' and not cp.VI_CHARS.search(body): errs.append(f'{wl}: VI body must have diacritics')
    return errs

if __name__ == '__main__':
    stories = load_stories(); links = valid_links(stories)
    files = sys.argv[1:] or sorted(glob.glob(os.path.join(SEED, '09-customers-*.yaml')))
    all_errs = []
    for f in files: all_errs += check(f, stories, links)
    for e in all_errs: print('ERROR', e)
    print('OK' if not all_errs else f'{len(all_errs)} error(s)')
    sys.exit(1 if all_errs else 0)
