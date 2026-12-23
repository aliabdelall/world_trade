"""Writes the four chapter pages from one spec. python3 pages.py"""
import json, os
H = os.path.dirname(os.path.abspath(__file__))
CH = [('sirocco', 'Sirocco', 'I'), ('halcyon', 'Halcyon', 'II'), ('understack', 'Understack', 'III'), ('warden', 'Warden', 'IV')]
SAGA = 'Cold Start'
def num(src):
    p = f'{H}/../{src}/out/source.json'; return json.load(open(p)) if os.path.exists(p) else {'parts': 0, 'fasteners': 0, 'tris': 0}
def page(key, src, accent, bg, tag, blurb, card, sections, end, note, aria, loading, spec=None):
    i = [c[0] for c in CH].index(key); name, no = CH[i][1:]; nx = CH[(i+1) % 4]; n = num(src); nav = ''.join(f'<a href="#{s[0]}">{s[1]}</a>' for s in sections); f = lambda v: f'{v:,}'
    chap = '<nav class="chap" aria-label="Chapters">'+''.join(f'<a href="../{k}/"{" aria-current=page" if k == key else ""}>{m}. {t}</a>' for k, t, m in CH)+'</nav>'
    body = ''.join(f'<section data-t="{t+1}" id="{s[0]}"><div class="copy {s[2]}"><h2>{s[3]}</h2><p>{s[4]}</p>{"<button id=parts type=button aria-pressed=false>Colour every part</button>" if s[2] == "t" else ""}</div></section>\n' for t, s in enumerate(sections))
    dl = ''.join(f'<div><dt>{a}</dt><dd>{b}</dd></div>' for a, b in (spec or [('Modelled parts', f(n['parts'])), ('Fasteners', f(n['fasteners'])), ('Source triangles', f(n['tris']))]))
    os.makedirs(f'{H}/{key}', exist_ok=True)
    open(f'{H}/{key}/index.html', 'w').write(f'''<!doctype html>
<html lang="en" style="--gold:{accent};--bg:{bg}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{name}: {SAGA}, chapter {no}</title><meta name="description" content="{blurb}">
<meta name="theme-color" content="{bg}"><meta property="og:title" content="{name}: {SAGA}, chapter {no}"><meta property="og:description" content="{blurb}"><meta property="og:image" content="https://riyadh-explorer-ali-abdelaal-s-projects.vercel.app/worlds/posters/{key}.jpg">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%23{bg[1:]}'/%3E%3Cpath d='M16 6a10 10 0 1 0 10 10' fill='none' stroke='%23{accent[1:]}' stroke-width='3'/%3E%3Ccircle cx='16' cy='16' r='3' fill='%23fff'/%3E%3C/svg%3E">
<style>#poster{{background-image:url(../posters/{key}.jpg)}}@media(max-aspect-ratio:1/1){{#poster{{background-image:url(../posters/{key}-m.jpg)}}}}</style></head>
<body class="loading" data-mode="gate">
<canvas id="c" aria-label="{aria}"></canvas><div id="poster" aria-hidden="true"></div><div class="bars" aria-hidden="true"></div>
<header><a class="brand" href="../../">{SAGA}</a><nav aria-label="Sections">{nav}</nav></header>
<div id="load" role="status"><i></i><span>{loading}</span></div><div id="labels" aria-hidden="true"></div>
<div id="gate" class="screen"><h1 class="big">{name}</h1><p>{tag}</p><div class="acts"><button class="main" data-do="play" type="button">Play the intro</button><button data-do="free" type="button">Skip to the machine</button></div>{chap}</div>
<p id="line" aria-live="polite"></p><button id="skip" type="button">Skip</button>
<div id="card" class="screen"><p class="big" aria-hidden="true">{name}</p><p>{card}</p><div class="acts"><button class="main" data-do="free" type="button">Look closer</button><button data-do="play" type="button">Watch again</button><a class="btn" href="../{nx[0]}/">{"Chapter "+nx[2]+", "+nx[1] if i < 3 else "Back to chapter I"}</a></div></div>
<main id="top"><section data-t="0" id="hero"><div class="copy l low"><h2>{name}</h2><p>{blurb}</p></div></section>
{body}<section data-t="{len(sections)+1}" id="end"><div class="copy e"><h2>{end}</h2><dl>{dl}</dl><p class="note">{note}</p><div class="acts"><a class="btn main" href="../{nx[0]}/">{"Next: chapter "+nx[2]+", "+nx[1] if i < 3 else "Start again from chapter I"}</a><button data-do="play" type="button">Replay the intro</button></div>{chap}</div></section></main>
<button id="snd" type="button" aria-pressed="false">Sound off</button><noscript>This page draws a 3D scene and needs JavaScript.</noscript>
<script type="module" src="./main.js"></script></body></html>
''')
NOTE = 'The story and the {} are fictional. The model was built part by part in Blender from a reference picture, baked to textures, and everything here is drawn live in your browser.'
page('sirocco', 'jet', '#f0862a', '#120a05', 'Something inside the storm is calling.', 'A desert strike craft, built to fly where nothing else will.', 'The storm is calling. It is using your voice.',
  [('nose', 'Nose', 'l low', 'The paint is losing.', 'Forty years of sand took it back to primer, then to rust. The stripes are touched up by hand before every flight.'),
   ('seat', 'Cockpit', 'r', 'One seat. No recorder.', 'Three screens, one stick and a view of nothing. The radio has only one working channel, and tonight it is busy.'),
   ('lungs', 'Engines', 'l', 'Four lungs that breathe dirt.', 'Each engine hangs clear of the wing, so a crew can drop one, empty the sand out of it and hang it back.'),
   ('wing', 'Wing', 'r', 'Everything outside, where hands can reach it.', 'Pods above, guns at the tips, cables over the skin. Nobody opens a panel in this weather.'),
   ('apart', 'Teardown', 't', 'What went into the storm.', 'Every group of parts, pulled clear of the hull.'),
   ('gate', 'The ring', 'l low', 'It was never a storm.', 'Something is standing in the middle of it, and the wind has been going round.')],
  'It opened. Someone had left a light on.', NOTE.format('aircraft'), 'Live 3D view of a weathered white and orange desert strike craft in a dust storm', 'Entering the storm')
exec(open(f'{H}/pages_more.py').read()) if os.path.exists(f'{H}/pages_more.py') else None
