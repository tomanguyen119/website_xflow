#!/usr/bin/env python3
"""Validate blog seed YAML files: SEO fields, structure, links, figures, language purity, no invented statistics.
Usage: python3 check_posts.py <file.yaml> [...]"""
import re, sys, glob, os, yaml

HERE = os.path.dirname(os.path.abspath(__file__))
SEED = os.path.join(HERE, '..', '..', 'src', 'XFlow.Api', 'Seed', 'content')
VI_CHARS = re.compile('[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]', re.I)
CATEGORIES = {'enterprise-technology','erp','crm','hrm','construction-technology','real-estate-technology','ai-automation','digital-transformation','business-management'}
ICONS = {'Boxes','Workflow','Building2','HardHat','Users','Bot','BrainCircuit','ChartLine','ChartColumn','Wallet','Truck','Factory','Store','ShieldCheck','Cloud','Network','FileText','ClipboardCheck','Handshake','Target','Database','Layers','Calculator','CalendarCheck','MessageSquare','Sparkles','KeyRound','Route','Warehouse','Receipt','UserPlus','UserCheck','Gauge','GitBranch','Landmark','Home','Key','Map','PackageCheck','ScanText','Search','Settings2','ListChecks','Puzzle','Server','Lock','Award','TrendingUp','Coins','Ruler','Camera','Briefcase','Compass','LayoutDashboard','Repeat','Scale','Mail','Headset'}
FIG_TYPES = {'steps','compare','cycle','layers'}
BANNED = re.compile(r'\d+(?:[.,]\d+)?\s?%|khảo sát cho thấy|nghiên cứu cho thấy|theo thống kê|theo báo cáo của|\bsurveys?\b|according to|studies show|research shows|statistics show|Gartner|McKinsey|Deloitte|Forrester|IDC\b|PwC|KPMG|\bEY\b|Accenture|Harvard', re.I)

def load_topics():
    t = {}
    for line in open(os.path.join(HERE, 'topics.tsv'), encoding='utf-8'):
        if line.startswith('#') or not line.strip(): continue
        b, name, cat, date, vi, vt, et = line.rstrip('\n').split('\t')
        t[name] = dict(batch=b, cat=cat, date=date, vi=vi, en=name)
    return t

def valid_links(topics):
    links = {'/vi', '/en'}
    pre = {('product','vi'):'san-pham',('product','en'):'products',('solution','vi'):'giai-phap',('solution','en'):'solutions',
           ('industry','vi'):'nganh-nghe',('industry','en'):'industries',('project','vi'):'du-an',('project','en'):'projects',
           ('knowledge','vi'):'kien-thuc',('knowledge','en'):'insights',('news','vi'):'tin-tuc',('news','en'):'news'}
    for f in glob.glob(os.path.join(SEED, '0[1-7]-*.yaml')):
        for it in yaml.safe_load(open(f, encoding='utf-8')) or []:
            for lang in ('vi','en'):
                tr = it.get(lang)
                if not tr or it.get('demo'): continue
                slug = tr.get('slug') or ''
                if it['type'] == 'page': links.add(f'/{lang}/{slug}' if slug else f'/{lang}')
                else:
                    k = it.get('postKind') if it['type'] == 'post' else it['type']
                    links.add(f"/{lang}/{pre[(k, lang)]}/{slug}")
    for n, t in topics.items():
        links.add(f"/vi/kien-thuc/{t['vi']}"); links.add(f"/en/insights/{t['en']}")
    links -= {'/vi/cam-on', '/en/thank-you'}
    return links

def words(md):
    md = re.sub(r'!\[[^\]]*\]\([^)]*\)', ' ', md)
    md = re.sub(r'\]\([^)]*\)', ']', md)
    return len(re.findall(r'\w+', md))

def check_figure(fig, where, errs):
    if not isinstance(fig, dict): errs.append(f'{where}: figure missing'); return
    ty = fig.get('type')
    if ty not in FIG_TYPES: errs.append(f'{where}: figure.type must be one of {FIG_TYPES}')
    for k, mx in (('title', 70), ('alt', 160), ('caption', 200)):
        v = fig.get(k)
        if not v: errs.append(f'{where}: figure.{k} required')
        elif len(v) > mx: errs.append(f'{where}: figure.{k} > {mx} chars')
    if ty == 'compare':
        for side in ('left','right'):
            s = fig.get(side) or {}
            if not s.get('title') or len(s['title']) > 32: errs.append(f'{where}: figure.{side}.title required (<=32)')
            pts = s.get('points') or []
            if not 3 <= len(pts) <= 5: errs.append(f'{where}: figure.{side}.points needs 3-5')
            for p in pts:
                if len(p) > 60: errs.append(f'{where}: compare point > 60 chars: {p}')
    else:
        items = fig.get('items') or []
        lim = {'steps': (3, 6), 'cycle': (4, 6), 'layers': (3, 5)}.get(ty, (3, 6))
        if not lim[0] <= len(items) <= lim[1]: errs.append(f'{where}: figure.items needs {lim[0]}-{lim[1]} for {ty}')
        for i in items:
            if not i.get('title') or len(i['title']) > 28: errs.append(f'{where}: item title required (<=28): {i.get("title")}')
            if not i.get('text') or len(i['text']) > 80: errs.append(f'{where}: item text required (<=80): {i.get("text")}')

def check(path, topics, links):
    errs = []
    data = yaml.safe_load(open(path, encoding='utf-8'))
    if not isinstance(data, list) or not data: return [f'{path}: must be a non-empty YAML list']
    for it in data:
        key = it.get('key', '?'); name = key.removeprefix('blog-')
        w = f'{os.path.basename(path)}:{key}'
        t = topics.get(name)
        if not t: errs.append(f'{w}: key must be blog-<name> from topics.tsv'); continue
        if it.get('type') != 'post' or it.get('postKind') != 'knowledge': errs.append(f'{w}: type post / postKind knowledge')
        if it.get('category') != t['cat']: errs.append(f'{w}: category must be {t["cat"]}')
        if str(it.get('date')) != t['date']: errs.append(f'{w}: date must be "{t["date"]}"')
        if it.get('cover') != f'/images/blog/{name}.webp': errs.append(f'{w}: cover must be /images/blog/{name}.webp')
        if it.get('coverIcon') not in ICONS: errs.append(f'{w}: coverIcon must be one of the allowed icons')
        for lang in ('vi', 'en'):
            tr = it.get(lang) or {}
            wl = f'{w}[{lang}]'
            exp_slug = t[lang]
            if tr.get('slug') != exp_slug: errs.append(f'{wl}: slug must be {exp_slug}')
            title = tr.get('title') or ''
            if not 20 <= len(title) <= 90: errs.append(f'{wl}: title 20-90 chars (has {len(title)})')
            st = tr.get('seoTitle') or ''
            if not 30 <= len(st) <= 60: errs.append(f'{wl}: seoTitle 30-60 chars (has {len(st)})')
            sd = tr.get('seoDescription') or ''
            if not 120 <= len(sd) <= 160: errs.append(f'{wl}: seoDescription 120-160 chars (has {len(sd)})')
            sm = tr.get('summary') or ''
            if not 80 <= len(sm) <= 240: errs.append(f'{wl}: summary 80-240 chars (has {len(sm)})')
            tags = [x.strip() for x in (tr.get('tags') or '').split(',') if x.strip()]
            if not 3 <= len(tags) <= 6: errs.append(f'{wl}: 3-6 comma separated tags')
            check_figure(tr.get('figure'), wl, errs)
            body = tr.get('body') or ''
            n = words(body)
            lo, hi = (1100, 2200) if lang == 'vi' else (900, 1900)
            if not lo <= n <= hi: errs.append(f'{wl}: body {lo}-{hi} words (has {n})')
            if re.search(r'^# ', body, re.M): errs.append(f'{wl}: no H1 (#) in body; start sections with ##')
            h2 = re.findall(r'^## (.+)$', body, re.M)
            if len(h2) < 5: errs.append(f'{wl}: at least 5 H2 sections (has {len(h2)})')
            faq = 'Câu hỏi thường gặp' if lang == 'vi' else 'Frequently asked questions'
            if f'## {faq}' not in body: errs.append(f'{wl}: needs "## {faq}" section')
            img = f'/images/blog/{name}-{lang}.webp'
            imgs = re.findall(r'!\[([^\]]*)\]\(([^)\s]+)\)', body)
            if len(imgs) != 1 or imgs[0][1] != img or len(imgs[0][0]) < 10: errs.append(f'{wl}: body must contain exactly one image ![descriptive alt]({img})')
            for txt, url in re.findall(r'(?<!!)\[([^\]]+)\]\(([^)\s]+)\)', body):
                u = url.split('#')[0].split('?')[0].rstrip('/')
                if not u.startswith(f'/{lang}'): errs.append(f'{wl}: link must be internal to /{lang}: {url}')
                elif u not in links: errs.append(f'{wl}: unknown internal link {url}')
            internal = [u for _, u in re.findall(r'(?<!!)\[([^\]]+)\]\(([^)\s]+)\)', body)]
            if len(internal) < 3: errs.append(f'{wl}: at least 3 internal links (has {len(internal)})')
            cta = '/vi/dang-ky-tu-van' if lang == 'vi' else '/en/consultation'
            if not any(u.startswith(cta) for u in internal): errs.append(f'{wl}: must link to {cta}')
            if '|' not in body and not re.search(r'^\s*[-*] ', body, re.M): errs.append(f'{wl}: use at least a list or a table')
            alltext = yaml.safe_dump(tr, allow_unicode=True)
            for m in BANNED.finditer(alltext): errs.append(f'{wl}: no statistics/percentages/third-party research claims: "{m.group(0)}"')
            if lang == 'en' and VI_CHARS.search(alltext): errs.append(f'{wl}: Vietnamese characters in EN: "{VI_CHARS.search(alltext).group(0)}" near "{alltext[max(0,VI_CHARS.search(alltext).start()-30):VI_CHARS.search(alltext).start()+10]}"')
            if lang == 'vi' and not VI_CHARS.search(body): errs.append(f'{wl}: VI body must be Vietnamese with diacritics')
    return errs

if __name__ == '__main__':
    topics = load_topics(); links = valid_links(topics)
    files = sys.argv[1:] or sorted(glob.glob(os.path.join(SEED, '08-blog-*.yaml')))
    all_errs = []
    for f in files: all_errs += check(f, topics, links)
    for e in all_errs: print('ERROR', e)
    print('OK' if not all_errs else f'{len(all_errs)} error(s)')
    sys.exit(1 if all_errs else 0)
