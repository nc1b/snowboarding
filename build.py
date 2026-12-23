#!/usr/bin/env python3
"""Puts the whole game into one file:  python3 build.py  ->  snowbody.html   (needs nothing but Python 3)"""
import base64, gzip, json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent
ASSETS, SRC = ROOT / 'assets', ROOT / 'src'
TYPES = {'.wasm': 'application/wasm', '.webp': 'image/webp', '.js': 'text/javascript', '.woff2': 'font/woff2', '.opus': 'audio/ogg'}
OURS = ['boot.js', 'vendor/peerjs.min.js', 'rooms.js', 'riders.js', 'course.js', 'poses.js', 'rivals.js', 'music.js', 'play.js', 'weather.js', 'real.js', 'crash.js', 'mirror.js', 'chair.js', 'goggles.js', 'panel.js']  # in this order


def leb(n):
    out = b''
    while True:
        b, n = n & 127, n >> 7
        out += bytes([b | (128 if n else 0)])
        if not n:
            return out


def unpack(b):
    """The .wasm files are gzip inside a WebAssembly file's custom section."""
    p = 9

    def number():
        nonlocal p
        v = s = 0
        while True:
            c = b[p]
            p += 1
            v |= (c & 127) << s
            s += 7
            if c < 128:
                return v
    number()
    k = number()
    return gzip.decompress(b[p + k:])


def pack(raw, name):
    body = leb(len(name)) + name + gzip.compress(raw, 9, mtime=0)
    return b'\0asm\1\0\0\0\0' + leb(len(body)) + body


def swap(text, old, new):
    """The game's code is minified: each place we change has to be there exactly once, or the build stops."""
    assert text.count(old) == 1, f'{old[:70]!r} is there {text.count(old)} times, not once'
    return text.replace(old, new)


def text64(b):
    return base64.b64encode(b).decode()


def kind(name):
    return TYPES[pathlib.Path(name).suffix]


def data(name):
    return f'data:{kind(name)};base64,{text64((ASSETS / name).read_bytes())}'


def dyed(code):
    """A jacket in any colour: the orange cloth takes another, folds, seams and trims stay as they are."""
    code = swap(code, 'uniform vec3 uLight;', 'uniform vec3 uLight; uniform vec4 uDye;')
    return swap(code, 'c*=uLight;', 'c*=uLight; c=mix(c,uDye.rgb*min(c.r*1.9,1.1),uDye.a*smoothstep(.01,.05,c.r-max(c.g,c.b)*1.6));')


def snowy(code):
    """In a snowfall the flakes are big ones."""
    return swap(code, 'size=flake?.0035+.0045*fract(seed.w*37.):.0016', 'size=flake?(.0035+.0045*fract(seed.w*37.))*(1.+1.9*smoothstep(.2,.8,uSnow)):.0016')


files = {p.name: p.read_bytes() for p in sorted(ASSETS.iterdir())}

game = unpack(files['game.wasm']).decode()
# The marked pistes, from the summit to the village: races are measured along them (src/course.js).
course = [p[:2] for name in ('nh', 'Vr') for p in json.loads(re.search(r'(?<![\w$])%s=(\[\[.*?\]\])[,;]' % name, game).group(1))]
assert len(course) > 150
# rock-5, the very finest rock, isn't here: with it the file would be over GitHub's 100 MB. The next finest stays in its place.
game = swap(game, 't=[0,1,2,3,4,5].map(i=>rO(', 't=[0,1,2,3,4].map(i=>rO(')
game = swap(game, 'De=Ue.shift(),ge=Ue.pop(),', 'De=Ue.shift(),')
game = swap(game, 'await Ve,await Q.more(await ge(),Pe);', 'await Ve;')
# What it looks for outside the page
game = swap(game, 'jost.woff2', data('jost.woff2'))
game = swap(game, 'Pe.src="pose-worker.js"', 'Pe.src=window.Snow.bodyReader')
files['pose-worker.js'] = swap(files['pose-worker.js'].decode(), 'new URL("pose-model.wasm",location.href)', '"pose-model.wasm"').encode()
# Where it calls us (src/panel.js, at the end)
game = swap(game, 'z=!0,V.title.held||=!o,', 'window.Snow?.ready?.(ne,kn),z=!0,V.title.held||=!o,')
game = swap(game, 'function Ie(we=0){Q.update(', 'function Ie(we=0){window.Snow?.frame?.();Q.update(')
game = swap(game, 'L.update(we,Y,V.state==="lift"):J;', 'L.update(we,Y,V.state==="lift"):J;if(de)window.Snow?.steer?.(Fe,de);')
# On the starting grid everybody stands; and a key for exhibitions (Shift+G) would only be pressed by accident here
game = swap(game, ',Fe)&&C.there(Y.pos.z-60))', ',Fe)&&!window.Snow?.held&&C.there(Y.pos.z-60))')
game = swap(game, 'n.code!=="KeyG"||', 'n.code!=="never"||')
# A second set of bones, without a body on them: it works out how the computer's riders lie and get up when they have fallen (src/rivals.js)
game = swap(game, 'function KH(n,e=[]){let t=DH(n),', 'function KH(n,e=[]){let t=e?DH(n):{parts:e=[]},')
game = swap(game, 'o=KH(n,UH(t.parts)),i=t.board,', 'o=KH(n,UH(t.parts)),$bones=window.Snow&&(window.Snow.bones=()=>({rig:KH(n,0),pose:ga()})),i=t.board,')
# New snow on the piste (src/weather.js): edges hold less, stops take longer, the board slides more easily and throws up more
game = swap(game, 'Q=jo*ae(this.press,.6,1.7)*Math.max(', 'Q=(this.hold??1)*jo*ae(this.press,.6,1.7)*Math.max(')
game = swap(game, '(1.3*le(.35,1,X(.04,.45,this.braked))+Math.abs(S)/jo*.6)*jo', '(1.3*le(.35,1,X(.04,.45,this.braked))+Math.abs(S)/jo*.6)*jo*(this.hold??1)')
game = swap(game, 'let Ie=(le(.03,.05,h)+', 'let Ie=(this.glide??1)*(le(.03,.05,h)+')
game = swap(game, 'A=le(.42,1.15,this.powder)', 'A=le(.42,1.15,Math.max(this.powder,this.fluff??0))')
# And the flakes in the air, four times as many as there were, with the light and the sky that go with them
game = swap(game, 'p=bB(n,1500)', 'p=bB(n,6000)')
game = swap(game, 'a.uSnow.value=.75*X(330,400,y)*X(640,560,y)+.28*X(380,300,y)+(r>.01?r:0),a.uGlint.value=.6*X(600,720,y),', 'a.uSnow.value=Math.min(1,.25*(.75*X(330,400,y)*X(640,560,y)+.28*X(380,300,y)+(r>.01?r:0))+(window.Snow?.sky?.flakes||0)),a.uGlint.value=.15*X(600,720,y)*(1-(window.Snow?.sky?.flakes||0)),')
game = swap(game, '$l.fog=3e-4*i.uHaze.value+.022*i.uVeil.value*ae((650-f)/50);', '$l.fog=3e-4*i.uHaze.value+.022*i.uVeil.value*ae((650-f)/50);window.Snow?.sky?.light(i,f,$l);')
game = swap(game, 'Math.abs(f-y)>1||Number.isNaN(y)||Math.abs(C-x)>.012)', 'Math.abs(f-y)>1||Number.isNaN(y)||Math.abs(C-x)>.012||window.Snow?.sky?.stale)')
game = swap(game, '*T(1,w[(he/48|0)*3+ee]);o.needsUpdate=!0}', '*T(1,w[(he/48|0)*3+ee]);window.Snow?.sky?.dome(t),o.needsUpdate=!0}')
# Its own music makes way for ours, on the same button
game = swap(game, '(s=vz(o,i),s.turn(!r))', '(s=vz(o,i),s.turn(!r&&!window.Snow?.tunes))')
game = swap(game, 's?.turn(!r),f(),r}', 's?.turn(!r&&!window.Snow?.tunes),f(),r}')
game = swap(game, 'hush:y,turn:m,', 'hush:y,turn:m,own(){s?.turn(!r&&!window.Snow?.tunes)},')
# The scan bends the rider's pose before it is worked out; and while they are meeting each other the camera comes close
game = swap(game, 'o.hands.ease(Qe),o.solve(l,Qe)', 'o.hands.ease(Qe),window.Snow?.pose?.(l,Qe,Tt,o),o.solve(l,Qe)')
game = swap(game, 'V.met=de==="body"&&L.ready&&!V.hold&&!cr', 'V.met=(de==="body"&&L.ready&&!V.hold||!!window.Snow?.close)&&!cr')
game = swap(game, 'me&&me.update(de,V,q),Y.events.length=0}', 'me&&me.update(de,V,q),window.Snow?.step?.(we,Fe),Y.events.length=0}')
# The same change in the game and in its lists of shaders to build early, so that the two still match
game = snowy(game)
game = dyed(swap(game, 'uLight:{value:B.name==="trousers"', 'uDye:{value:new wn},uLight:{value:B.name==="trousers"'))
for name in [n for n in files if n.startswith('shaders-')]: # one list is short: no flakes in it
    lists = json.loads(unpack(files[name]))
    for sign, at, change in (('c*=uLight;', 1, dyed), ('uniform float uSnow,uGlint', 0, snowy)):
        mine = [p for p in lists['programs'] if sign in p[at]]
        if change is snowy and name.endswith('-hand.wasm') and not mine:
            continue
        assert len(mine) == 1, (name, sign, len(mine))
        mine[0][at] = change(mine[0][at])
    files[name] = pack(json.dumps(lists, ensure_ascii=False, separators=(',', ':')).encode(), b'shaders')
credits = json.loads(unpack(files['credits.wasm']))
for name, by, link in (('Black Diamond', 'Joth', 'black-diamond'), ('Hyper Ultra-Racing', 'cynicmusic', 'hyper-ultra-racing'), ('Awake! (Megawall-10)', 'cynicmusic', 'awake-megawall-10')):
    credits.append({'name': name, 'by': by, 'what': 'Music for the ride, from OpenGameArt.org.', 'license': 'CC0 1.0, given to everybody', 'notice': f'https://opengameart.org/content/{link}'})
credits.append({'name': 'PeerJS', 'by': 'Michelle Bu, Eric Zhang and the PeerJS contributors', 'what': 'Introduces friends’ computers to each other when a room code is typed. With the libraries inside it.',
                'license': 'MIT License', 'version': '1.5.5', 'text': (SRC / 'vendor/peerjs.LICENSES.txt').read_text()})
files['credits.wasm'] = pack(json.dumps(credits, ensure_ascii=False).encode(), b'credits')
files['game.wasm'] = pack(game.encode(), b'game')

page = (SRC / 'index.html').read_text()
for name in ('first-wide.webp', 'first-tall.webp', 'jost.woff2'):
    page = swap(page, '{{%s}}' % name, data(name))
    del files[name]
scripts = [f'window.Snow={{files:{json.dumps(list(files))},line:{json.dumps(course, separators=(",", ":"))}}}'] + [(SRC / f).read_text().replace("${'{{panel.css}}'}", (SRC / 'panel.css').read_text()) for f in OURS]
assert not any('</script' in s for s in scripts)
page = swap(page, '{{everything}}', '\n'.join([f'<script>{s}</script>' for s in scripts] + [
    f'<script type="text/plain" data-file="{n}" data-type="{kind(n)}">{text64(b)}</script>' for n, b in files.items()]))

out = ROOT / 'snowbody.html'
out.write_text(page)
size = out.stat().st_size
print(f'{out.name}: {size / 1e6:.1f} MB, {len(files)} files inside')
assert size < 100 * 2**20, 'GitHub takes no file over 100 MB'
