"""Wraps a page body in the site's own header, footer, app bar and scripts (taken from /logbook/),
so new app pages look like the rest of pinkwhaleclub.com.

Usage: python3 tools/build_page.py dive-centre
Reads  site/<page>/body.html  (first line: <!-- title | description -->)
Writes site/<page>/index.html
"""
import pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent / 'site'
page = sys.argv[1]
body = (ROOT / page / 'body.html').read_text(encoding='utf-8')
m = re.match(r'<!--\s*(.*?)\s*\|\s*(.*?)\s*-->\n', body)
if not m:
    sys.exit('body.html must start with <!-- Title | Description -->')
title, desc = m.group(1), m.group(2)
body = body[m.end():]

src = (ROOT / 'logbook' / 'index.html').read_text(encoding='utf-8')
lines = src.split('\n')
head_end = next(i for i, l in enumerate(lines) if l.startswith('<div class="hero">'))
main_end = next(i for i, l in enumerate(lines) if l.startswith('</main>'))
head = '\n'.join(lines[:head_end])
tail = '\n'.join(lines[main_end:])

head = re.sub(r'<title>.*?</title>', f'<title>{title}</title>', head)
head = re.sub(r'(<meta name="description" content=")[^"]*', lambda x: x.group(1) + desc, head)
head = re.sub(r'(<meta property="og:title" content=")[^"]*', lambda x: x.group(1) + title, head)
head = re.sub(r'(<meta property="og:description" content=")[^"]*', lambda x: x.group(1) + desc, head)
head = head.replace('https://pinkwhaleclub.com/logbook/', f'https://pinkwhaleclub.com/{page}/')
head = head.replace('<link rel="canonical"', '<meta name="robots" content="noindex">\n<link rel="canonical"', 1)
head = head.replace(' class=on>', '>')
tail = tail.replace(' class=on>', '>')

out = head + '\n' + body.rstrip('\n') + '\n' + tail
(ROOT / page / 'index.html').write_text(out, encoding='utf-8')
print('wrote', ROOT / page / 'index.html', len(out), 'bytes')
