#!/usr/bin/env python3
"""Puts the whole game into one file:  python3 build.py  ->  snowbody.html   (needs nothing but Python 3)
A new secret leader code, which takes the lead in any room:  python3 build.py --leader "the new code"
"""
import base64, gzip, hashlib, json, pathlib, re, secrets, sys

ROOT = pathlib.Path(__file__).resolve().parent
ASSETS, SRC = ROOT / 'assets', ROOT / 'src'
TYPES = {'.wasm': 'application/wasm', '.webp': 'image/webp', '.js': 'text/javascript', '.woff2': 'font/woff2', '.opus': 'audio/ogg', '.bin': 'application/octet-stream'}
OURS = ['boot.js', 'vendor/peerjs.min.js', 'rooms.js', 'rules.js', 'street.js', 'people.js', 'riders.js', 'course.js', 'rivals.js', 'music.js', 'play.js', 'weather.js', 'real.js', 'crash.js', 'mirror.js', 'seated.js', 'chair.js', 'motion.js', 'goggles.js', 'stage.js', 'settings.js', 'check.js', 'news.js', 'panel.js', 'office.js', 'wardrobe.js', 'home.js']  # in this order


if '--leader' in sys.argv:  # only a slow one-way hash of it goes into the file: who reads that still doesn't know the code
    code, salt, rounds = sys.argv[sys.argv.index('--leader') + 1].strip().lower(), secrets.token_hex(12), 400000
    assert len(code) >= 8, 'longer, please: at least eight characters'
    (SRC / 'leader.json').write_text(json.dumps({'salt': salt, 'rounds': rounds, 'hash': hashlib.pbkdf2_hmac('sha256', code.encode(), salt.encode(), rounds).hex()}) + '\n')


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


def peopled(code):
    """Skin and hair of the people (src/people.js) in the game's own light: a tone for the skin, brows and hair in one colour, wool in another. Some programs have only a part of these."""
    code = swap(code, 'uniform sampler2D uMap,uShape; uniform int uSort; uniform vec2 uClear;', 'uniform sampler2D uMap,uShape; uniform int uSort; uniform vec4 uLook[3]; uniform vec2 uClear;')
    changed = 0
    for old, new in (
        ('vec3 c=texture2D(uMap,vU).rgb, s=texture2D(uShape,vU).rgb; vec3 n=bent(N,s.xy*2.-1.);', 'vec4 look=texture2D(uMap,vU); vec3 c=look.rgb, s=texture2D(uShape,vU).rgb; if(uLook[0].w>.5){ c=pow(c,vec3(2.2)); c=vLot.z<.15?mix(c,c*uLook[2].rgb,1.-look.a):mix(c*uLook[0].rgb,uLook[1].rgb*mix(.25,1.15,smoothstep(.14,.17,distance(vU*vec2(1.,2.),vec2(.586,.88)))),(1.-look.a)*.9); } vec3 n=bent(N,s.xy*2.-1.);'),
        ('vec3 c=texture2D(uMap,vU).rgb, s=texture2D(uShape,vU).rgb; vec2 t=(s.xy*2.-1.)', 'vec3 c=texture2D(uMap,vU).rgb, s=texture2D(uShape,vU).rgb; if(uLook[2].w>.5){ float top=max(c.r,max(c.g,c.b)), hue=smoothstep(.25,.6,(top-min(c.r,min(c.g,c.b)))/max(top,.001)); c=mix(c,uLook[2].rgb*(c.b>c.r?top/.235:.45*top/.71),hue); } vec2 t=(s.xy*2.-1.)'),
        ('vec3 c=mix(vec3(.100,.051,.026),vec3(.305,.164,.080),id*id*.55+.36*vLot.w)', 'vec3 c=mix(uLook[1].w>.5?uLook[1].rgb*.34:vec3(.100,.051,.026),uLook[1].w>.5?uLook[1].rgb:vec3(.305,.164,.080),id*id*.55+.36*vLot.w)'),
        ('+sqrt(c)*p2*.22)+uSunColor*sqrt(c)*(', '+sqrt(c)*p2*.22*(uLook[1].w>.5?smoothstep(0.,.24,uLook[1].r+.02):1.))+uSunColor*(uLook[1].w>.5?smoothstep(0.,.24,uLook[1].r+.02):1.)*sqrt(c)*('),  # its shine was made for brown hair: black would turn grey in the sun
    ):
        assert code.count(old) <= 1
        changed += code.count(old)
        code = code.replace(old, new)
    assert changed
    return code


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
game = swap(game, 'await Ve,await Q.more(await ge(),Pe);', 'await Ve,Ln.mark("rocks ready");')
# What it looks for outside the page
game = swap(game, 'jost.woff2', data('jost.woff2'))
game = swap(game, 'Pe.src="pose-worker.js"', 'Pe.src=window.Snow.bodyReader')
reader = swap(files['pose-worker.js'].decode(), 'new URL("pose-model.wasm",location.href)', '"pose-model.wasm"')
# Sitting needs the full picture, including outstretched arms. Skip the standing reader's centre mask
# and its extra passes looking for a smaller person with visible feet. A newly raised wrist should
# become visible in a couple of pictures, even on a computer that only manages 10 pictures a second.
reader = swap(reader, 'f=FA(s,t.t-performance.timeOrigin)', 'f=FA(s,t.t-performance.timeOrigin,t.seated)')
reader = swap(reader, 'function FA(t,e){', 'function FA(t,e,seated=false){t.seated=seated;')
reader = swap(reader, 'nj(t);let f=_A(t,e);if(f&&o){', 'if(!seated)nj(t);let f=_A(t,e);if(!seated&&f&&o){')
reader = swap(reader, 'N[p]+.1*(F-N[p])', 'N[p]+(a.seated ? .45 : .1)*(F-N[p])')
files['pose-worker.js'] = reader.encode()
# The original B shortcut and a late standing permission response must not leave two readers running.
game = swap(game, 'd.code==="KeyB"&&l()', 'd.code==="KeyB"&&!d.repeat&&window.Snow.home.steer("stand")')
game = swap(game, 'function h(){a.mode!=="keys"', 'let $request=0;function h(){$request++;a.mode!=="keys"')
game = swap(game, 'let d=a.mode;t.start()', 'let d=a.mode,$mine=$request;t.start()')
game = swap(game, 'await e.start(),a.mode!==d?e.stop()', 'await e.start(),$mine!==$request||a.mode!==d||window.Snow.chair.me.state!=="off"?e.stop()')
# The first camera mode chosen takes the worker prepared by boot.js. Never start a
# second reader or retry a previous camera permission request while loading.
game = swap(game, '!o&&!it.hand&&L.load().then(()=>Ln.mark("body reader")).catch(tt=>console.warn(tt)),', '')
game = swap(game, 'az()&&o1().then(d=>{Vu(!1),(d==="granted"||d==="prompt")&&!cr?l():(d==="granted"||d==="unknown")&&r()})', 'az()&&Vu(!1)')
# Keep the mountain on hold until the engine's finite loading jobs, shaders and
# the race assets have finished. The adaptive quality loop stays alive afterwards.
game = swap(game, 'V.hold=!1,Ln.mark("ride"),', '')
game = swap(game, 'it.level>2&&_.spray.finer()', 'it.level>2&&await _.spray.finer()')
game = swap(game, 'Oh&&By(Re.frame).then(()=>Ln.mark("finer pictures")),', '')
# By normally waits indefinitely for High quality. Drain only pictures applicable
# now, without the gradual in-game transition, then let By watch future changes.
game = swap(game, 'u.userData.least(y=Math.max(0,y-.04))', 'u.userData.least(y=window.Snow.loading?0:Math.max(0,y-.04))')
game = swap(game, 'await Pe(g),await U.town(Pe),Ln.mark("everything"),',
            'Ln.mark("lights ready"),await Pe(g),Ln.mark("scene ready"),await U.town(Pe),Ln.mark("village"),await Ye;'
            'while(it.aim>=2&&Ty.length)await IS(Ty,Re.frame);'
            'await window.Snow.finishLoading(Ie,c),Ln.mark("everything"),V.hold=!1,Ln.mark("ride"),window.Snow.home.loaded(),')
game = swap(game, 'let Ce=fe().then(', 'let Ce=fe().catch(window.Snow.home.failed).then(')
# home.loaded fades the still when the whole scene is ready. Give the GPU time
# for uploads instead of drawing behind it. Quality trials still draw at dt=0.
game = swap(game, '.then(()=>{it.level<2&&(O.style.transitionDuration=".6s"),O.classList.add("clear"),setTimeout(()=>O.remove(),800)})', '')
game = swap(game, 'a.draw(g,O.cam,{dt:we,', '(!window.Snow.loading||!we)&&a.draw(g,O.cam,{dt:we,')
game = swap(game, 'ee.slow||a.pace(', 'ee.slow||window.Snow.loading||a.pace(')
game = swap(game, 'requestAnimationFrame(()=>setTimeout(t)),setTimeout(t,120)', 'window.Snow.loading?setTimeout(t):(requestAnimationFrame(()=>setTimeout(t)),setTimeout(t,120))')
# Where it calls us (src/panel.js, at the end)
game = swap(game, 'z=!0,V.title.held||=!o,', 'window.Snow?.ready?.(ne,kn),z=!0,V.title.held||=!o,')
game = swap(game, 'function Ie(we=0){Q.update(', 'function Ie(we=0){window.Snow?.frame?.();Q.update(')
game = swap(game, 'L.update(we,Y,V.state==="lift"):J;', 'L.update(we,Y,V.state==="lift"):J;if(de)window.Snow?.steer?.(Fe,de);')
# On the starting grid everybody stands; and a key for exhibitions (Shift+G) would only be pressed by accident here
game = swap(game, ',Fe)&&C.there(Y.pos.z-60))', ',Fe)&&!window.Snow?.held&&C.there(Y.pos.z-60))')
game = swap(game, 'n.code!=="KeyG"||', 'n.code!=="never"||')
# The rider's whole way of moving once more, without a body on it: one for each of the computer's riders (src/rivals.js)
game = swap(game, 'function KH(n,e=[]){let t=DH(n),', 'function KH(n,e=[]){let t=e?DH(n):{parts:e=[]},')
game = swap(game, 'function J8(n){let e=new Un,t=KA(n),o=KH(n,UH(t.parts)),i=t.board,a=sb(o),s=DA(),', 'function J8(n,$q){let e=new Un,t=$q?{parts:[],detail(){},board:{mesh:new Un,update:Object.assign(()=>{},{at:null})}}:KA(n),o=$q?KH(n,0):KH(n,UH(t.parts)),i=t.board,a=$q?{update(){},cloth:{sheet:null}}:sb(o),s=$q?()=>{}:DA(),$b=$q||(window.Snow&&(window.Snow.body=()=>J8(n,1),window.Snow.power=it)),')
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
game = swap(game, 'hush:y,turn:m,', 'hush:y,turn:m,own(){s?.turn(!r&&!window.Snow?.tunes),f()},')
game = swap(game, 'r===2||document.hidden?0:u,', 'r===2||document.hidden?0:u*(window.Snow?.loud??1),')
# Graphics: two steps more at either end of its own ladder, for weak laptops and for big screens on strong cards; and a hand on it for the settings
game = swap(game, 'qi=[[0,.4],', 'qi=[[0,.2],[0,.29],[0,.4],')
game = swap(game, '[3,2.3]],', '[3,2.3],[3,3.7],[3,6]],')
game = swap(game, '?1:5,Dd=', '?3:7,Dd=')
game = swap(game, '?3:qi.length-1;', '?5:qi.length-1;')
game = swap(game, 'ty=am?"0":Gc.get("q"),', 'ty=am?"0":Gc.get("q")??window.Snow?.quality??null,')
game = swap(game, 'next:zQ,waits:"",', 'next:zQ,waits:"",give(n){it.pinned=!1;r0(n===null?Math.min(si,Dd):o3(n),"asked");it.pinned=n!==null},')
game = swap(game, 'devicePixelRatio||1,1.5)**2', 'devicePixelRatio||1,2)**2')
game = swap(game, 'setPixelRatio(Math.min(devicePixelRatio,1.5,Math.sqrt(23e5/', 'setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt(Math.max(23e5,it.most)/')
# Give background loading the same short time slices during a scan as during the ride.
game = swap(game, 'Na.few=V.state!=="title"', 'Na.few=V.state!=="title"||L.ready||window.Snow.chair.me.state!=="off"')
game = swap(game, 'L.ready?L.ms:0,ue)', 'L.ready?L.ms:window.Snow?.chair?.me.lag||0,ue)')
# Only the player's rig advances the camera filters. J8(n,1) is a computer rider.
game = swap(game, 'o.hands.ease(Qe),o.solve(l,Qe)', 'o.hands.ease(Qe),!$q&&window.Snow?.pose?.(l,Qe,Tt,o),o.solve(l,Qe)')
game = swap(game, 'V.met=de==="body"&&L.ready&&!V.hold&&!cr', 'V.met=(de==="body"&&L.ready&&!V.hold||!!window.Snow?.close)&&!cr')
game = swap(game, 'me&&me.update(de,V,q),Y.events.length=0}', 'me&&me.update(de,V,q),window.Snow?.step?.(we,Fe),Y.events.length=0}')
# The same change in the game and in its lists of shaders to build early, so that the two still match
game = snowy(game)
game = peopled(swap(game, 'uMap:{value:null},uShape:{value:null},uHair:{value:0}', 'uMap:{value:null},uShape:{value:null},uLook:{value:[new wn,new wn,new wn]},uHair:{value:0}'))
game = dyed(swap(game, 'uLight:{value:B.name==="trousers"', 'uDye:{value:new wn},uLight:{value:B.name==="trousers"'))
for name in [n for n in files if n.startswith('shaders-')]: # one list is short: no flakes in it
    lists = json.loads(unpack(files[name]))
    for sign, at, change in (('c*=uLight;', 1, dyed), ('uniform float uSnow,uGlint', 0, snowy)):
        mine = [p for p in lists['programs'] if sign in p[at]]
        if change is snowy and name.endswith('-hand.wasm') and not mine:
            continue
        assert len(mine) == 1, (name, sign, len(mine))
        mine[0][at] = change(mine[0][at])
    for p in lists['programs']:
        if isinstance(p[1], str) and 'uniform sampler2D uMap,uShape; uniform int uSort' in p[1]:
            p[1] = peopled(p[1])
    files[name] = pack(json.dumps(lists, ensure_ascii=False, separators=(',', ':')).encode(), b'shaders')
credits = json.loads(unpack(files['credits.wasm']))
for name, by, link in (('Black Diamond', 'Joth', 'black-diamond'), ('Hyper Ultra-Racing', 'cynicmusic', 'hyper-ultra-racing'), ('Awake! (Megawall-10)', 'cynicmusic', 'awake-megawall-10')):
    credits.append({'name': name, 'by': by, 'what': 'Music for the ride, from OpenGameArt.org.', 'license': 'CC0 1.0, given to everybody', 'notice': f'https://opengameart.org/content/{link}'})
credits.append({'name': 'MakeHuman', 'by': 'the MakeHuman team: Data Collection AB, Joel Palmius, Jonas Hauquier and others', 'what': 'The people: faces, skin, eyes and hair. Mixed, fitted and made small with Blender.', 'license': 'CC0 1.0, given to everybody', 'notice': 'https://github.com/makehumancommunity/makehuman'})
credits.append({'name': 'PeerJS', 'by': 'Michelle Bu, Eric Zhang and the PeerJS contributors', 'what': 'Introduces friends’ computers to each other when a room code is typed. With the libraries inside it.',
                'license': 'MIT License', 'version': '1.5.5', 'text': (SRC / 'vendor/peerjs.LICENSES.txt').read_text()})
files['credits.wasm'] = pack(json.dumps(credits, ensure_ascii=False).encode(), b'credits')
files['game.wasm'] = pack(game.encode(), b'game')

page, logo = (SRC / 'index.html').read_text(), data('logo.webp')
del files['logo.webp']
for name in ('first-wide.webp', 'first-tall.webp', 'jost.woff2'):
    page = swap(page, '{{%s}}' % name, data(name))
    del files[name]
scripts = [f'window.Snow={{files:{json.dumps(list(files))},leader:{(SRC / "leader.json").read_text().strip() if (SRC / "leader.json").exists() else "null"},edition:{(SRC / "version.json").read_text().strip()},line:{json.dumps(course, separators=(",", ":"))}}}'] + [(SRC / f).read_text().replace("${'{{panel.css}}'}", (SRC / 'panel.css').read_text()).replace('{{logo.webp}}', logo) for f in OURS]
assert not any('</script' in s for s in scripts)
page = swap(page, '{{everything}}', '\n'.join([f'<script>{s}</script>' for s in scripts] + [
    f'<script type="text/plain" data-file="{n}" data-type="{kind(n)}">{text64(b)}</script>' for n, b in files.items()]))

out = ROOT / 'snowbody.html'
out.write_text(page)
size = out.stat().st_size
print(f'{out.name}, version {json.loads((SRC / "version.json").read_text())["version"]}: {size / 1e6:.1f} MB, {len(files)} files inside')
assert size < 100 * 2**20, 'GitHub takes no file over 100 MB'
