"""Builds site/diver/index.html from the logbook page's header, footer and app bar,
so the Diver App looks like the rest of the site. Run: python3 tools/build_diver_page.py"""
import pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent / 'site'
src = (ROOT / 'logbook' / 'index.html').read_text(encoding='utf-8')
lines = src.split('\n')

head_end = next(i for i, l in enumerate(lines) if l.startswith('<div class="hero">'))
main_end = next(i for i, l in enumerate(lines) if l.startswith('</main>'))
head = '\n'.join(lines[:head_end])
tail = '\n'.join(lines[main_end:])

TITLE = 'My Diver Space – Pinkwhale Club'
DESC = 'Your diver profile, certifications, dive history, gear and documents. Private, on your phone, works offline.'
head = re.sub(r'<title>.*?</title>', f'<title>{TITLE}</title>', head)
head = re.sub(r'(<meta name="description" content=")[^"]*', r'\g<1>' + DESC, head)
head = head.replace('https://pinkwhaleclub.com/logbook/', 'https://pinkwhaleclub.com/diver/')
head = re.sub(r'(<meta property="og:title" content=")[^"]*', r'\g<1>' + TITLE, head)
head = re.sub(r'(<meta property="og:description" content=")[^"]*', r'\g<1>' + DESC, head)
# Not ready for search engines while in development
if 'name="robots"' not in head:
    head = head.replace('<link rel="canonical"', '<meta name="robots" content="noindex">\n<link rel="canonical"', 1)
head = head.replace('</head>', '<link rel="stylesheet" href="/diver/diver.css?v=m1">\n</head>', 1)
# No menu item is marked as the current page
head = head.replace(' class=on>', '>')

body = '''<div class="hero"><h1>My Diver Space</h1><p>Your diving life in one private place</p></div><main>
<div class="dvapp">
<div id="dvview" aria-live="polite"><noscript><div class="dvwarn">Please turn on JavaScript to use the Diver App.</div></noscript></div>
</div>
<script type="module" src="/diver/js/app.js?v=m1"></script>
<script nomodule>document.getElementById('dvview').innerHTML='<div class="dvwarn">This browser is too old for the Diver App. Your logbook still works. Please update your browser.</div>';</script>'''

tail = tail.replace(' class=on>', '>')
out = head + '\n' + body + '\n' + tail
(ROOT / 'diver' / 'index.html').write_text(out, encoding='utf-8')
print('wrote', ROOT / 'diver' / 'index.html', len(out), 'bytes')
