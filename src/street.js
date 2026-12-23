// Street clothes: hoodie, varsity jacket, flannel, track suit, sunset. They are painted once, by the graphics card, on to the pictures the game's own jacket and trousers wear:
// every point of the cloth knows where on the body it lies, so seams, ribs, pockets and prints are put where they belong and drawn as sharply as the picture allows. Folds and movement stay the game's own.
(() => {
  const Snow = window.Snow ??= {};
  const FITS = [['Snow', 'the snow jacket'], ['Hoodie', 'zip hoodie and black cargos'], ['Varsity', 'leather sleeves, your number, blue jeans'], ['Flannel', 'checked shirt, grey hood, work pants'], ['Track', 'track suit with stripes'], ['Sunset', 'palms and a low sun, white cargos']];
  // The ten jacket colours once more, as cotton and wool have them; and what goes with each: a second colour, and the ink of the prints
  const MAIN = ['#d4561b', '#2a5fc4', '#2b8547', '#dd6d99', '#e6ac2a', '#6a43b3', '#e8e6e0', '#232428', '#b52828', '#1a8a87'], WITH = ['#17181c', '#f0ede4', '#f0ede4', '#1b1c22', '#17181c', '#f0ede4', '#1c1d22', '#ece9e0', '#f0ede4', '#f0ede4'];
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

  // ---- the painter ----
  const VERTEX = `#version 300 es
    in vec3 position,normal,along; in vec2 uv; in vec4 limbs; out vec3 vP,vN,vT; out vec2 vU; out float vS; uniform float uLegs;
    void main(){ vP=position; vN=normal; vT=along; vU=uv; vS=uLegs>.5?limbs.z+limbs.w:limbs.x+limbs.y; gl_Position=vec4(uv*2.-1.,0.,1.); }`;
  const TOOLS = `
    float hash(vec2 p){ vec3 a=fract(vec3(p.xyx)*.1031); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
    float noise(vec2 p){ vec2 i=floor(p), f=p-i; f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y); }
    float cloud(vec2 p){ return noise(p)*.5+noise(p*2.03+7.1)*.26+noise(p*4.1+3.7)*.14+noise(p*8.3+1.9)*.1; }
    struct At { vec3 P; vec2 U; float S; };                       // where: on the body in metres (x forward, y up, z right), on the picture, how much sleeve or leg
    struct Is { vec3 c; float h,ao,rough,metal,snow; };            // what: colour, how high it stands out in millimetres, shade, and how it takes light
    bool on(vec2 u, vec4 r){ return u.x>r.x&&u.x<r.z&&u.y>r.y&&u.y<r.w; }
    float line(float d, float w){ return clamp((w-abs(d))/uPx+.5,0.,min(1.,2.*w/uPx)); }                  // how much of a line, w metres to either side of d=0; one thinner than a point of the picture is as faint as it is thin
    float stitch(float d, float s){ return line(d,.00055)*mix(.75,smoothstep(.12,.3,abs(fract(s/.0042)-.5)*2.),smoothstep(1.4,2.8,.0042/uPx)); } // a row of them: d across, s along
    float ribs(float s, float wide){ float k=smoothstep(1.6,3.4,wide/uPx); return mix(.5,smoothstep(0.,.55,abs(fract(s/wide)-.5)*2.),k); }
    float corner(vec2 p, vec2 a, vec2 b){ vec2 d=b-a, q=p-a; return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.)); }
    vec2 round_(vec3 P){ float x=-(P.x+.04); return vec2(atan(P.z/.2,x/.155)*.18,P.y); }                      // round the body from the middle of the back, and up
    float hem(vec3 P){ float a=abs(atan(P.z,-(P.x+.04))); return P.y-.787-.1*pow(clamp((a-1.57)/1.05,0.,1.),.6); } // how far above the lower edge
    vec3 arm(vec3 P){ P.z=abs(P.z); const vec3 A=vec3(-.04,1.365,.18), B=vec3(-.025,1.129,.357), H=vec3(.093,.92,.456); vec3 d=B-A, e=H-B; float L=length(d), M=length(e), t=clamp(dot(P-A,d)/L/L,-.4,1.), u=max(dot(P-B,e)/M/M,0.);
      vec3 ra=P-A-d*t, rb=P-B-e*u; float s=dot(rb,rb)<dot(ra,ra)?L+u*M:t*L, k=smoothstep(L-.07,L+.07,s); vec3 r=mix(ra,rb,k), D=normalize(mix(d/L,e/M,k)), X=normalize(vec3(0.,.25,1.)-D*dot(vec3(0.,.25,1.),D)), Y=cross(D,X); return vec3(s,atan(dot(r,Y),dot(r,X))*.065,length(r)); } // down the sleeve from the shoulder, round it from its outer side
    vec3 leg(vec3 P){ const vec2 M[7]=vec2[7](vec2(-.007,.282),vec2(.009,.249),vec2(.074,.228),vec2(.080,.193),vec2(.054,.142),vec2(.011,.133),vec2(-.041,.135)); float y=P.y, f=clamp((y-.14)/.12,0.,5.999); int i=int(f); vec2 m=mix(M[i],M[i+1],smoothstep(0.,1.,f-float(i))), r=vec2(P.x,abs(P.z))-m; return vec3(y,atan(r.x,r.y)*.095,length(r)); } // up the leg, round it from its outer side
    vec4 print(vec2 p, vec4 part){ if(p.x<0.||p.y<0.||p.x>1.||p.y>1.) return vec4(0.); vec4 t=texture(uPrint,mix(part.xy,part.zw,vec2(p.x,1.-p.y))); return vec4(t.rgb/max(t.a,.004),t.a); }
    Is cotton(vec3 c, vec2 q, float marl){ float n=noise(q*vec2(1900.,1500.)), m=noise(q*vec2(700.,240.)); c*=.93+.12*cloud(q*9.)+.05*(n-.5); c=mix(c,c*(.62+.76*m),marl); return Is(c,.10*n+.25*cloud(q*140.),1.,.9,0.,.55); }
    void seam(inout Is o, float d, float s, vec3 thread, float two){ o.h-=.9*exp(-d*d/2.2e-6); o.ao*=1.-.4*exp(-d*d/5e-6); o.h+=.5*exp(-pow((abs(d)-.004)/.003,2.)); for(int i=0;i<2;i++){ if(i==1&&two<.5) break; float k=stitch(d-(i<1?.0045:-.0045),s); o.c=mix(o.c,thread,k*.85); o.h+=k*.35; } }`;

  // Pieces of the pattern, by where they lie on the picture
  const TOP = `
    const vec4 TEETH=vec4(.950,.600,.968,.970), PLACKET=vec4(.905,.570,.946,.948), HOOD1=vec4(.121,.643,.300,.867), HOOD2=vec4(.289,.476,.467,.701), HOOD3=vec4(.785,.130,.894,.450), COLLAR1=vec4(.137,.869,.336,.922), COLLAR2=vec4(.637,.893,.836,.946);
    const vec4 CORD1=vec4(.2405,.055,.2525,.135), CORD2=vec4(.003,.003,.016,.082), LOCK1=vec4(.276,.003,.300,.020), LOCK2=vec4(.245,.267,.269,.286), WELT1=vec4(.213,.085,.2325,.186), WELT2=vec4(.2385,.159,.258,.260);
    const vec4 BACK=vec4(0.,0.,.5,1.), CHEST=vec4(.5,0.,.75,.5), SIDE=vec4(.75,0.,1.,.5), WIDE=vec4(.5,.5,1.,1.);
    Is top(At a){
      vec3 P=a.P, A=arm(P), main_=uMain, grey=vec3(.50,.51,.53); vec2 U=a.U, R=round_(P); float k=sign(P.z), up=hem(P), down=.537-A.x; bool sleeve=a.S>.5, hood=on(U,HOOD1)||on(U,HOOD2)||on(U,HOOD3), collar=on(U,COLLAR1)||on(U,COLLAR2), placket=on(U,PLACKET), front=!sleeve&&P.x>-.02&&abs(R.x)>.27, back=!sleeve&&!hood&&!collar&&abs(R.x)<.2;
      vec2 q=sleeve?vec2(A.y+k*3.,A.x):R; Is o;
      float edge=min(U.x-PLACKET.x-.003,PLACKET.z-.003-U.x)*uMetres; // from the nearer edge of the strip over the zip
      if(on(U,CORD1)||on(U,CORD2)){ o=Is(uCord*(.86+.2*sin((U.x*uMetres*900.+P.y*1500.)))
          ,.4*sin(U.x*uMetres*900.+P.y*1500.),1.,.85,0.,.3); return o; }
      if(on(U,LOCK1)||on(U,LOCK2)) return Is(vec3(.62,.63,.66),0.,1.,.32,1.,.1);
      if(on(U,TEETH)){ float t=abs(fract(P.y/.0052)-.5)*2., m=line(U.x-.9585,.0032/uMetres*2.); return Is(mix(uZip.rgb*.5,uZip.rgb,smoothstep(.3,.6,t)*m),t*m,.75+.25*t,mix(.8,.3,uZip.a*m),uZip.a*m,.1); }
#if FIT==1
      o=cotton(main_,q,.10); if(hood||collar) o=cotton(main_*.97,vec2(P.z*1.2,P.y+P.x)*1.,.10);
      if(placket){ o.h+=.6; float s=stitch(edge-.005,P.y)+stitch(edge-.0095,P.y); o.c=mix(o.c,uThread,s*.7); }
      // ribs at the hem and the wrists, and the cloth above gathered into them
      float w=sleeve?down:up, wide=sleeve?.066:.062; if(!hood&&!collar&&!placket){ float s=sleeve?A.y:R.x; if(w<wide){ float r=ribs(s,.0052); o=cotton(main_*mix(.80,1.,r),q,.06); o.h+=1.3*r; o.ao=mix(.72,1.,r); o.ao*=1.-.35*smoothstep(.006,0.,w); } else o.h+=1.6*exp(-(w-wide)/.02)*(noise(vec2(s*95.,w*14.))-.5)*2.; seam(o,w-wide,s,uThread,0.); o.ao*=1.-.30*exp(-max(w-wide,0.)/.006)*step(wide,w); }
      // two pockets, one on either side of the zip
      if(front&&!placket){ vec2 p=vec2(abs(P.z+.008),P.y); float y0=.955, y1=1.095; float cut=dot(p-vec2(.150,.990),normalize(vec2(y1-.990,.150-.088))), d=max(max(y0-p.y,p.y-y1),max(p.x-.150,cut)); // cut: the slanted opening
        float in_=smoothstep(.0012,-.0012,d); o.h+=2.1*in_+.9*in_*smoothstep(-.012,-.009,cut); o.ao*=1.-.55*exp(-max(d,0.)/.0045)*step(0.,d)*smoothstep(-.03,.0,cut)-.30*exp(-max(d,0.)/.004)*step(0.,d);
        float s=stitch(d+.0055,p.x+p.y)+stitch(d+.0105,p.x+p.y); o.c=mix(o.c,uThread,in_*s*.75); o.h+=s*in_*.3; }
      if(back){ vec4 t=print((vec2(P.z,P.y)-vec2(-.165,.872))/vec2(.33,.185*1.0),BACK); float worn=smoothstep(.16,.34,noise(R*380.)*.6+noise(R*90.)*.4+.13); t.a*=mix(1.,worn,.75); o.c=mix(o.c,t.rgb,t.a); o.h+=t.a*.12; o.rough=mix(o.rough,.8,t.a); }
      if(front&&P.z<0.){ vec4 t=print((vec2(-P.z,P.y)-vec2(.072,1.235))/vec2(.075),CHEST); o.c=mix(o.c,t.rgb,t.a*.96); o.h+=t.a*.12; }
      if(sleeve&&k<0.){ vec4 t=print(vec2((A.x-.12)/.30,(A.y*-1.+.026)/.052),WIDE); o.c=mix(o.c,uInk,t.a*.94); o.h+=t.a*.12; }
#elif FIT==2
      float felt=noise(q*vec2(2100.,1900.)); o=Is(main_*(.88+.14*cloud(q*26.)+.10*(felt-.5)),.35*felt+.3*cloud(q*300.),1.,.95,0.,.6); // wool, felted
      if(sleeve){ vec3 L=vec3(.90,.855,.745); float g=noise(q*850.)*.5+noise(q*1700.)*.5, crease=pow(1.-abs(noise(vec2(q.x*16.,q.y*46.))*2.-1.),10.); o=Is(L*(.93+.10*cloud(q*7.)+.05*(g-.5))*(1.-.06*crease),.22*g-.35*crease,1.-.05*crease,.62,0.,.25); }
      if(hood||collar) o=cotton(grey,vec2(P.z,P.y+P.x),.55);
      float w=sleeve?down:up, wide=sleeve?.062:.066; if(!hood&&!collar){ float s=sleeve?A.y:R.x; if(w<wide){ float r=ribs(s,.0046), f=w/wide, bar=step(abs(f-.36),.10)+step(abs(f-.68),.10); o=cotton(mix(main_,vec3(.90,.87,.79),bar)*mix(.78,1.,r),q,.04); o.h+=1.2*r; o.ao=mix(.72,1.,r); } seam(o,w-wide,s,main_*.7,0.); o.ao*=1.-.32*exp(-max(w-wide,0.)/.006)*step(wide,w); }
      if(placket&&up>.07){ float n=clamp(floor((P.y-.93)/.092+.5),0.,5.), y=.93+n*.092, d=length(vec2((U.x-.9255)*uMetres,P.y-y)); float s=stitch(edge-.004,P.y); o.c=mix(o.c,main_*.6,s*.8); if(d<.0085){ float dome=sqrt(max(1.-d*d/7.2e-5,0.)); o=Is(vec3(.80,.80,.82)*(.75+.25*step(.0062,d)+.2*dome),2.4*dome+1.,1.,.3,1.,.05); } else o.ao*=1.-.4*exp(-(d-.0085)/.002); }
      if(on(U,WELT1)||on(U,WELT2)){ o=Is(vec3(.90,.855,.745)*(.92+.10*noise(q*300.)),.3*noise(q*900.),1.,.62,0.,.25); }
      if(back){ vec4 t=print((vec2(P.z,P.y)-vec2(-.17,.868))/vec2(.34,.30),BACK); float loops=noise(R*vec2(620.,620.))*.6+noise(R*1300.)*.4; o.c=mix(o.c,t.rgb*(.80+.34*loops),t.a); o.h+=smoothstep(.3,.7,t.a)*(1.2+.9*loops); o.ao*=1.-.35*t.a*(1.-t.a)*4.; }
      if(front&&P.z<0.){ vec4 t=print((vec2(-P.z,P.y)-vec2(.052,1.215))/vec2(.112),CHEST); float loops=noise(R*640.)*.6+noise(R*1300.)*.4; o.c=mix(o.c,t.rgb*(.80+.34*loops),t.a); o.h+=smoothstep(.3,.7,t.a)*(1.3+.9*loops); o.ao*=1.-.35*t.a*(1.-t.a)*4.; }
#elif FIT==3
      vec2 g=q; float flap=0., pocket=9.; if(front&&!placket&&!collar&&!hood){ vec2 p=vec2(abs(P.z+.008)-.105,P.y); pocket=max(abs(p.x)-.052,max(1.165-p.y,p.y-1.302)); pocket=max(pocket,-(p.y-1.165)-(.052-abs(p.x))*.0+(-.0)); if(pocket<0.) g=mat2(.7071,-.7071,.7071,.7071)*p*1.; }
      vec2 f=fract(g/.092); vec4 m=vec4(step(f,vec2(.5)),step(abs(f-.25),vec2(.028))); vec4 m2=vec4(step(abs(f-.75),vec2(.018)),step(abs(f-.62),vec2(.010))); // the bands of the check, across and along
      vec3 dark=vec3(.055,.055,.065), pale=vec3(.88,.85,.76), X=mix(main_,dark,m.x), Y=mix(main_,dark,m.y); X=mix(X,pale,m.z*.0+m2.x); Y=mix(Y,pale,m2.y); X=mix(X,main_*1.25,m.z*.55); Y=mix(Y,main_*1.25,m.w*.55);
      float twill=smoothstep(.35,.65,fract((g.x+g.y)/.0024)); twill=mix(.5,twill,smoothstep(1.2,2.6,.0024/uPx)); float nap=noise(q*vec2(1500.,1300.)); o=Is(mix(X,Y,twill)*(.86+.16*cloud(q*24.)+.10*(nap-.5)),.3*nap+.25*twill,1.,.93,0.,.55);
      if(hood||collar) o=cotton(grey*.96,vec2(P.z,P.y+P.x),.55);
      if(pocket<.02){ float in_=smoothstep(.0008,-.0008,pocket), y=P.y-1.262, x=abs(P.z+.008)-.105, lid=max(abs(x)-.054,max(-y-.012*(1.-abs(x)/.054),y-.042)); o.h+=1.2*in_; o.ao*=1.-.40*exp(-max(pocket,0.)/.004)*step(0.,pocket); o.c=mix(o.c,uThread,stitch(pocket+.003,P.y+P.z)*in_*.7); float l=smoothstep(.0008,-.0008,lid); o.h+=1.3*l; o.ao*=1.-.5*exp(-max(lid,0.)/.005)*step(0.,lid)*in_; o.c=mix(o.c,uThread,stitch(lid+.003,P.z)*l*.7); float b=length(vec2(x,y-.004)); if(b<.0062) o=Is(vec3(.10,.085,.07)*(1.+.8*smoothstep(.0045,.006,b))*(1.-.6*step(length(abs(vec2(x,y-.004))-.0015),.0007)),3.,1.,.45,0.,.1); }
      if(placket){ o.h+=.7; o.c=mix(o.c,uThread,stitch(edge-.004,P.y)*.7); float n=clamp(floor((P.y-.95)/.088+.5),0.,5.), y=.95+n*.088; vec2 e=vec2((U.x-.9255)*uMetres,P.y-y); float d=length(e); if(d<.0064) o=Is(vec3(.10,.085,.07)*(1.+.8*smoothstep(.0045,.006,d))*(1.-.6*step(length(abs(e)-.0015),.0007)),3.,1.,.45,0.,.1); else o.ao*=1.-.35*exp(-(d-.0064)/.002); }
      if(!hood&&!collar&&!placket){ float w=sleeve?down:up, wide=sleeve?.058:.016, s=sleeve?A.y:R.x; seam(o,w-wide,s,uThread,0.); o.h+=w<wide?.5:0.; if(sleeve&&w>wide) o.h+=1.8*exp(-(w-wide)/.016)*(noise(vec2(s*70.,w*12.))-.5)*2.; }
#elif FIT==4
      bool yoke=!sleeve&&!placket&&(hood||collar||P.y>(P.x<-.05?1.196:1.2215)); vec3 other=uOther; float sheen=noise(q*vec2(2600.,300.)); vec3 c=yoke?other:main_; if(placket) c=P.y>1.2215?other:main_;
      o=Is(c*(.93+.08*cloud(q*7.)+.05*(sheen-.5)),.10*sheen,1.,.80,0.,.35);
      if(sleeve){ float t=abs(abs(A.y)-.0125), bar=line(t,.0062); float lie=line(t-.0062,.0004); o.c=mix(o.c,other,bar); o.h+=.5*bar; o.ao*=1.-.25*lie; }
      if(!sleeve&&!hood&&!collar&&!placket){ float d=P.y-(P.x<-.05?1.196:1.2215); float p=line(d,.0018); o.c=mix(o.c,vec3(.95),p); o.h+=1.4*exp(-d*d/3e-6); o.ao*=1.-.35*exp(-pow((abs(d)-.004)/.0016,2.)); }
      float w=sleeve?down:up, wide=sleeve?.05:.045; if(!hood&&!collar&&!placket){ float s=sleeve?A.y:R.x; if(w<wide){ float r=ribs(s,.0040); o=Is(other*mix(.8,1.,r)*(.95+.06*sheen),.9*r,mix(.76,1.,r),.85,0.,.4); } else o.h+=1.7*exp(-(w-wide)/.022)*(noise(vec2(s*80.,w*12.))-.5)*2.; seam(o,w-wide,s,other*.8,0.); }
      if(placket) o.c=mix(o.c,o.c*.6,stitch(edge-.004,P.y)*.6);
      if(back&&!yoke){ vec4 t=print((vec2(P.z,P.y)-vec2(-.15,1.045))/vec2(.30,.052),WIDE); o.c=mix(o.c,uInk,t.a); o.h+=t.a*.15; } if(front&&P.z<0.&&!placket){ vec4 t=print((vec2(-P.z,P.y)-vec2(.075,1.13))/vec2(.062),CHEST); o.c=mix(o.c,t.rgb,t.a); o.h+=t.a*.3; }
#elif FIT==5
      vec2 v=sleeve?vec2(P.z,mix(1.30,.95,clamp(A.x/.5,0.,1.))):vec2(P.z,P.y); float t=clamp((v.y-.86)/.52,0.,1.); vec3 sky=mix(vec3(1.,.72,.30),vec3(.98,.42,.32),smoothstep(0.,.28,t)); sky=mix(sky,vec3(.86,.20,.48),smoothstep(.22,.52,t)); sky=mix(sky,vec3(.36,.14,.52),smoothstep(.48,.80,t)); sky=mix(sky,vec3(.10,.09,.28),smoothstep(.78,1.,t));
      o=Is(sky*(.94+.08*cloud(q*10.)),.12*noise(q*vec2(1900.,1500.)),1.,.86,0.,.45);
      if(hood||collar) o=cotton(main_,vec2(P.z,P.y+P.x),.08);
      if(!hood&&!collar){ if(!sleeve){ vec2 c=vec2(P.z,P.y)-vec2(0.,1.055); float d=length(c)-.105, slat=smoothstep(.0,.0006,abs(fract(c.y/.021)-.5)*.021-.0105*clamp(.95+c.y/.10,.0,.98)*0.-mix(.0062,.0012,clamp((c.y+.1)/.15,0.,1.))); if(P.x<-.03||abs(P.z)<.0){ float s=smoothstep(.0006,-.0006,d)*(c.y>.04?1.:slat); o.c=mix(o.c,mix(vec3(1.,.55,.20),vec3(1.,.93,.55),smoothstep(-.08,.09,c.y)),s); } }
        float ground=sleeve?-1.:.905+.012*noise(vec2(R.x*30.,2.))+.006*noise(vec2(R.x*90.,5.))-P.y; if(ground>0.) o.c=mix(o.c,vec3(.07,.05,.14),.96);
        vec4 pal=back?print((vec2(P.z,P.y)-vec2(-.19,.885))/vec2(.38,.30),BACK):front?print((vec2(abs(P.z+.008),P.y)-vec2(.035,.895))/vec2(.15,.33),CHEST):vec4(0.); o.c=mix(o.c,vec3(.07,.05,.14),pal.a*.97); }
      float w=sleeve?down:up, wide=sleeve?.05:.05; if(!hood&&!collar&&!placket){ float s=sleeve?A.y:R.x; if(w<wide){ float r=ribs(s,.0050); o=cotton(main_*mix(.80,1.,r),q,.05); o.h+=1.2*r; o.ao=mix(.74,1.,r); } seam(o,w-wide,s,main_*.7,0.); } if(placket){ o.c=mix(o.c,o.c*.55,stitch(edge-.004,P.y)*.7); }
#endif
      if(sleeve||(!hood&&!collar&&!placket)){ float g=max(length(vec2(dFdx(vS),dFdy(vS)))/uPx,1e-3), d=(a.S-.5)/g; if(abs(d)<.02&&P.y>1.14) seam(o,d,P.y+P.x,uThread,1.); }
      return o; }`;
  const LEGS = `
    const vec4 POUCH1=vec4(.228,.003,.320,.102), POUCH2=vec4(.215,.132,.308,.231), LID1=vec4(.232,.650,.337,.690), LID2=vec4(.555,.002,.660,.042);
    Is top(At a){
      vec3 P=a.P, G=leg(P); vec2 q=vec2(G.y+sign(P.z)*2.,P.y); float hemY=P.y-.128; Is o; vec3 old=texture(uOld,a.U).rgb; float shade=clamp(dot(old,vec3(.4))/.37,.35,1.6), hard=smoothstep(.22,.12,max(old.r,max(old.g,old.b)));
#if FIT==1||FIT==5
      vec3 c=uPants; float n=noise(q*vec2(1700.,1700.)); vec2 r=abs(fract(q/.0068)-.5); float grid=smoothstep(.42,.48,max(r.x,r.y))*smoothstep(1.5,3.,.0068/uPx); o=Is(c*(.90+.14*cloud(q*8.)+.06*(n-.5))*mix(1.,shade,.55)*(1.+.12*grid),.10*n+.14*grid,1.,.88,0.,.5); o.c=mix(o.c,vec3(.05),hard);
#elif FIT==2||FIT==3
      float weft=noise(q*vec2(420.,2600.)), warp=noise(q*vec2(2600.,300.)), tw=smoothstep(.3,.7,fract((q.x*1.+q.y*1.6)/.0026)); tw=mix(.5,tw,smoothstep(1.2,2.6,.0026/uPx));
      float front=smoothstep(-.01,.09,P.x-(P.y>.5?.0:.03)), knee=exp(-pow((P.y-.50)/.085,2.))*front, thigh=smoothstep(.56,.66,P.y)*smoothstep(.86,.72,P.y)*front, whisk=pow(max(sin((P.y*1.3+abs(P.z)*.55+noise(q*14.)*.05)*95.),0.),3.)*thigh*smoothstep(.80,.70,P.y);
      float fade=clamp(.55*knee+.50*thigh+.30*whisk+.25*(cloud(q*7.)-.45),0.,1.);
#if FIT==2
      vec3 deep=vec3(.085,.145,.30), light=vec3(.46,.58,.76); vec3 c=mix(deep,light,.16+.60*fade); c*=.80+.30*warp+.12*tw; c=mix(c,vec3(.80,.84,.90),.16*weft*(.4+fade));
#else
      vec3 c=vec3(.60,.43,.25)*mix(.82,1.18,fade); c*=.88+.14*warp+.08*tw+.06*weft;
#endif
      c*=mix(1.,shade,.35); o=Is(c,.28*tw+.15*warp,1.,.9,0.,.45); o.c=mix(o.c,c*.45,hard);
      float side=abs(G.y); seam(o,side,P.y,uThread,1.); // down the outer side
      if(P.x<-.09){ vec2 b=vec2(abs(P.z)-.092,P.y-.755); float d=max(abs(b.x)-.064+.10*max(-b.y,0.)*.5,max(b.y-.075,-b.y-.070-.018*(1.-abs(b.x)/.064))), in_=smoothstep(.0008,-.0008,d); o.h+=1.3*in_; o.ao*=1.-.40*exp(-max(d,0.)/.004)*step(0.,d); float s=stitch(d+.0035,b.x+b.y)+stitch(d+.0085,b.x+b.y); float peak=min(min(corner(b,vec2(-.050,-.012),vec2(-.018,.022)),corner(b,vec2(-.018,.022),vec2(-.002,.004))),min(corner(b,vec2(-.002,.004),vec2(.020,.032)),corner(b,vec2(.020,.032),vec2(.050,-.012)))); s+=stitch(peak,b.x*1.3); o.c=mix(o.c,uThread,clamp(s,0.,1.)*in_*.85); o.h+=s*in_*.3; }
#elif FIT==4
      float sheen=noise(q*vec2(300.,2600.)); o=Is(uMain*(.93+.08*cloud(q*7.)+.05*(sheen-.5)),.10*sheen,1.,.80,0.,.35);
      float t=abs(abs(G.y)-.0135), bar=line(t,.0068); o.c=mix(o.c,uOther,bar); o.h+=.5*bar; o.ao*=1.-.25*line(t-.0068,.0004);
#endif
      { float d=hemY-.022; if(P.y<.2){ seam(o,d,G.y,uThread,0.); if(d<0.) o.h+=.6; } }
      return o; }`;
  const MAIN_ = `
    layout(location=0) out vec4 oColour; layout(location=1) out vec4 oDetail; layout(location=2) out vec4 oMatter;
    void main(){ vec3 dx=dFdx(vP), dy=dFdy(vP); vec2 ux=dFdx(vU), uy=dFdy(vU); float sx=dFdx(vS), sy=dFdy(vS); Is o=top(At(vP,vU,vS)); float hx=top(At(vP+dx,vU+ux,vS+sx)).h, hy=top(At(vP+dy,vU+uy,vS+sy)).h;
      // The slope of what was built, in the cloth's own directions; and what stays of the fine creases the cloth came with
      vec3 N=normalize(vN), T=normalize(vT-N*dot(vT,N)), B=cross(N,T), r1=cross(dy,N), r2=cross(N,dx); float det=dot(dx,r1); vec3 g=abs(det)<1e-14?vec3(0.):(r1*(hx-o.h)+r2*(hy-o.h))*.001/det; vec2 k=clamp(-vec2(dot(g,T),dot(g,B)),-1.6,1.6);
      vec3 w=vec3(texture(uCrease,vec2(vU.x/3.,vU.y)).r,texture(uCrease,vec2((vU.x+1.)/3.,vU.y)).r,texture(uCrease,vec2((vU.x+2.)/3.,vU.y)).r); vec2 e=w.xy*2.-1.; float keep=stays(vP,vU,vS); e/=sqrt(max(1.-dot(e,e),.1)); k+=e*keep; float ao=o.ao*mix(1.,mix(.55,1.,smoothstep(.1,.5,w.z)),keep), dark=clamp((ao-.55)/.45,0.,1.); ao=.1+.4*(.5-sin(asin(1.-2.*dark)/3.)); vec2 d=k/sqrt(1.+dot(k,k));
      oColour=vec4(clamp(o.c,0.,1.),1.); oDetail=vec4(d*.5+.5,clamp(ao,0.,1.),1.); oMatter=vec4(o.rough,o.metal,o.snow,1.); }`;
  // Creases stay, but not where zips and flaps were pressed into the cloth
  const STAYS = { top: `float stays(vec3 P, vec2 U, float S){ if(S>.5) return .537-arm(P).x>.075?1.:0.; if(on(U,TEETH)||on(U,PLACKET)) return 0.; bool front=P.x>-.02&&abs(round_(P).x)>.24; return front&&P.y<1.235?0.:front&&abs(P.z+.08)<.05&&P.y<1.36?0.:hem(P)<.075?0.:1.; }`,
    legs: `float stays(vec3 P, vec2 U, float S){ ${'\n#if FIT==4||FIT==2||FIT==3\n'} vec3 G=leg(P); return P.y>.46&&P.y<.80&&abs(G.y)<.14?0.:.8; ${'\n#else\n'} return 1.; ${'\n#endif\n'} }` };
  const HEAD = (fit) => `#version 300 es
    precision highp float; precision highp sampler2D;
    #define FIT ${fit}
    in vec3 vP,vN,vT; in vec2 vU; in float vS; uniform sampler2D uOld,uCrease,uPrint; uniform vec3 uMain,uOther,uInk,uCord,uThread,uPants; uniform vec4 uZip; uniform float uPx,uMetres;`;
  const FILL = `#version 300 es
    precision highp float; uniform sampler2D uFrom; uniform vec2 uStep; out vec4 o; in vec2 vAt;
    void main(){ o=texture(uFrom,vAt); if(o.a>.5) return; vec4 s=vec4(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec4 t=texture(uFrom,vAt+vec2(x,y)*uStep); s+=vec4(t.rgb*t.a,t.a); } if(s.a>.5) o=vec4(s.rgb/s.a,1.); }`;
  const ALL = `#version 300 es
    out vec2 vAt; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); vAt=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;

  class Painter { // It works in the game's own graphics context, a little at a time between two frames: what it paints is there at once, and nobody has to wait for anything
    constructor(gl, reset) { Object.assign(this, { gl, reset, side: gl.getExtension('KHR_parallel_shader_compile'), fine: gl.getExtension('EXT_texture_filter_anisotropic'), programs: new Map(), cloth: {}, pictures: new Map(), empty: gl.createVertexArray(), into: gl.createFramebuffer() }); }
    in(f) { const { gl } = this; for (const k of [gl.SCISSOR_TEST, gl.DEPTH_TEST, gl.CULL_FACE, gl.BLEND, gl.STENCIL_TEST, gl.RASTERIZER_DISCARD]) gl.disable(k); gl.colorMask(true, true, true, true); gl.activeTexture(gl.TEXTURE0); try { return f(); } finally { this.reset(); } } // afterwards the game finds everything as it expects it
    start(id, v, f) { // compiling begins; most browsers do it on the side, so nobody has to wait for it
      if (this.programs.has(id)) return this.programs.get(id); const { gl } = this, p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); }
      ['position', 'normal', 'along', 'uv', 'limbs'].forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); const o = { p, u: null }; this.programs.set(id, o); return o;
    }
    async program(id, v, f) {
      const { gl, side } = this, o = this.start(id, v, f), { p } = o; if (o.u) return o; while (side && !gl.isContextLost() && !gl.getProgramParameter(p, side.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 20));
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`${id}: ${gl.getProgramInfoLog(p)} ${(gl.getAttachedShaders(p) ?? []).map((s) => gl.getShaderInfoLog(s)).join(' ')}`.slice(0, 900));
      const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const a = gl.getActiveUniform(p, i); u[a.name] = [gl.getUniformLocation(p, a.name), a.type]; } o.u = u; return o;
    }
    static source(name, fit) { const legs = name === 'trousers'; return [`${name}${fit}`, VERTEX, `${HEAD(fit)}${TOOLS}${legs ? LEGS : TOP}${STAYS[legs ? 'legs' : 'top']}${MAIN_}`]; }
    warm(fit) { for (const n of ['jacket', 'trousers']) this.start(...Painter.source(n, fit)); this.start('fill', ALL, FILL); }
    sew(name, { position, normal, along, uv, limbs, index, metres }) { // the cloth itself, from the game
      const { gl } = this; this.in(() => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); [[position, 3], [normal, 3], [along, 3], [uv, 2], [limbs, 4]].forEach(([a, n], i) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null); this.cloth[name] = { vao, count: index.length, metres }; });
    }
    picture(id, source, plain = false) { // something to look at while painting: id stands for it
      const { gl } = this; if (!this.pictures.has(id)) this.in(() => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !plain); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); this.pictures.set(id, t); }); return this.pictures.get(id);
    }
    forget(id) { const t = this.pictures.get(id); if (t) this.gl.deleteTexture(t); this.pictures.delete(id); }
    set(u, name, v) { const x = u[name]; if (!x) return; const { gl } = this; if (typeof v === 'number') (x[1] === gl.FLOAT ? gl.uniform1f(x[0], v) : gl.uniform1i(x[0], v)); else gl[`uniform${v.length}fv`](x[0], v); }
    async paint(name, fit, size, values, looks) { // three pictures: colour, what stands out and lies in shade, and how it takes light
      const { gl } = this, T = gl.TEXTURE_2D, F = gl.FRAMEBUFFER, breath = () => new Promise((r) => setTimeout(r, 14)), { p, u } = await this.program(...Painter.source(name, fit)), fill = await this.program('fill', ALL, FILL), c = this.cloth[name], far = []; for (let n = 1; n <= size / 128; n *= 2) far.push(n); const last = far.length % 2;
      const part = (t, w, i = 0) => gl.framebufferTexture2D(F, gl.COLOR_ATTACHMENT0 + i, T, t, 0), into = (n) => { gl.bindFramebuffer(F, this.into); for (let i = 0; i < 3; i++) part(null, 0, i); gl.drawBuffers([0, 1, 2].slice(0, n).map((i) => gl.COLOR_ATTACHMENT0 + i)); gl.viewport(0, 0, size, size); };
      const made = this.in(() => [0, 1].map((k) => [0, 1, 2].map(() => { const t = gl.createTexture(); gl.bindTexture(T, t); gl.texStorage2D(T, k === last ? Math.log2(size) + 1 : 1, gl.RGBA8, size, size); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(T, a, b); return t; })));
      const cut = size > 1024 ? 4 : size > 512 ? 2 : 1, tile = size / cut; for (let i = 0; i < cut * cut; i++) { // big ones in tiles, so that no frame takes noticeably longer
        this.in(() => { into(3); made[0].forEach((t, k) => part(t, 0, k)); if (!i) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } gl.enable(gl.SCISSOR_TEST); gl.scissor((i % cut) * tile, Math.floor(i / cut) * tile, tile, tile); gl.useProgram(p); for (const [k, v] of Object.entries({ ...values, uPx: c.metres / size, uMetres: c.metres, uLegs: name === 'trousers' ? 1 : 0 })) this.set(u, k, v); Object.entries(looks).forEach(([k, t], n) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(T, t); this.set(u, k, n); }); gl.bindVertexArray(c.vao); gl.drawElements(gl.TRIANGLES, c.count, gl.UNSIGNED_SHORT, 0); gl.bindVertexArray(null); }); await breath(); }
      for (let i = 0; i < 3; i++) { // round every piece a rim of its own colour, or the seams would shine from afar
        this.in(() => { into(1); gl.useProgram(fill.p); gl.bindVertexArray(this.empty); this.set(fill.u, 'uFrom', 0); far.forEach((n, k) => { this.set(fill.u, 'uStep', [n / size, n / size]); part(made[1 - k % 2][i], 0); gl.bindTexture(T, made[k % 2][i]); gl.drawArrays(gl.TRIANGLES, 0, 3); }); part(null, 0); gl.bindVertexArray(null); gl.bindTexture(T, made[last][i]); gl.generateMipmap(T); gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR); if (this.fine) gl.texParameterf(T, this.fine.TEXTURE_MAX_ANISOTROPY_EXT, 8); }); await breath(); }
      made[1 - last].forEach((t) => gl.deleteTexture(t)); if (gl.isContextLost()) throw new Error('the graphics card stopped'); return made[last];
    }
    async lag() { // how far the graphics card is behind, in milliseconds
      const { gl } = this, t = performance.now(), s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); while (!gl.isContextLost() && gl.getSyncParameter(s, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() - t < 20000) await new Promise((r) => setTimeout(r, 5)); gl.deleteSync(s); return performance.now() - t;
    }
  }

  // ---- the prints, drawn in metres on one sheet: the back on its left half, small ones and a wide one on the right ----
  const FONT = 'Hush,Futura,"Avenir Next",system-ui,sans-serif';
  function lens(g, x, y, r, frame = '#11182c') { // the goggles' glass with the evening in it: our sign
    const sky = g.createLinearGradient(0, y - r, 0, y + r); for (const [k, c] of [[0, '#8b5cf6'], [.38, '#ff5fae'], [.62, '#ff8a4c'], [.85, '#ffd166']]) sky.addColorStop(k, c); g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = frame; g.fill(); g.beginPath(); g.arc(x, y, r * .84, 0, 7); g.clip(); g.fillStyle = sky; g.fillRect(x - r, y - r, 2 * r, 2 * r);
    for (const [c, h, pts] of [['#a8409a', .12, [-1, .2, -.62, -.18, -.35, .06, .05, -.34, .42, .08, .66, -.1, 1, .22]], ['#4b2a86', .36, [-1, .05, -.7, -.12, -.3, .12, .1, -.08, .5, .16, .75, .02, 1, .14]]]) { g.fillStyle = c; g.beginPath(); g.moveTo(x - r, y + r); for (let i = 0; i < pts.length; i += 2) g.lineTo(x + pts[i] * r, y + (pts[i + 1] + h) * r); g.lineTo(x + r, y + r); g.fill(); } g.restore();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x - r * .98, y - r * .3); g.bezierCurveTo(x - r * .9, y - r * 1.12, x - r * .3, y - r * 1.2, x + r * .02, y - r * 1.13); g.bezierCurveTo(x + r * .55, y - r * 1.16, x + r * .96, y - r * .85, x + r * .97, y - r * .34); g.bezierCurveTo(x + r * .86, y - r * .2, x + r * .72, y - r * .62, x + r * .5, y - r * .66); g.bezierCurveTo(x + r * .3, y - r * .7, x + r * .24, y - r * .82, x, y - r * .8); g.bezierCurveTo(x - r * .3, y - r * .78, x - r * .4, y - r * .62, x - r * .6, y - r * .56); g.bezierCurveTo(x - r * .8, y - r * .5, x - r * .84, y - r * .16, x - r * .98, y - r * .3); g.fill();
  }
  function palm(g, x, y, h, lean, seed) { // up from its foot at x, y
    const r = (n) => { const v = Math.sin((seed + n) * 127.1) * 43758.5; return v - Math.floor(v); }, tx = x + lean * h, ty = y - h; g.beginPath(); const mx = x + lean * h * .15, my = y - h * .55, w = h * .026;
    g.moveTo(x - w * 1.5, y); g.quadraticCurveTo(mx - w, my, tx - w * .55, ty); g.lineTo(tx + w * .55, ty); g.quadraticCurveTo(mx + w, my, x + w * 1.5, y); g.fill();
    for (let i = 0; i < 11; i++) { const a = -Math.PI * (.02 + .96 * i / 10) + (r(i) - .5) * .22, l = h * (.40 + .12 * r(i + 20)), drop = l * (.34 + .52 * Math.abs(Math.cos(a))), ex = tx + Math.cos(a) * l, ey = ty + Math.sin(a) * l * .62 + drop, cx = tx + Math.cos(a) * l * .58, cy = ty + Math.sin(a) * l * .95 - l * .08, N = 26;
      const at = (t) => [(1 - t) ** 2 * tx + 2 * t * (1 - t) * cx + t * t * ex, (1 - t) ** 2 * ty + 2 * t * (1 - t) * cy + t * t * ey]; g.beginPath(); g.moveTo(tx, ty); for (let j = 1; j <= N; j++) g.lineTo(...at(j / N));
      for (let j = N; j > 0; j--) { const t = j / N, [px, py] = at(t), s = Math.sin(Math.PI * Math.min(1, t * 1.02)) ** .6 * l * .30; g.lineTo(px - Math.cos(a) * l * .05, py + s * (j % 2 ? 1 : .22)); } g.closePath(); g.fill(); }
  }
  function letters(g, words, x, y, high, { fill, edge = null, wide = 0, weight = 900, slant = 0, width = 0 }) { // as tall as high, from the baseline up
    g.save(); g.translate(x, y); g.transform(1, 0, slant, 1, 0, 0); const k = high / 72; g.scale(k, k); g.font = `${weight} 100px ${FONT}`; g.textAlign = 'center'; const own = g.measureText(words).width; if (width) g.scale(width / k / own, 1); g.lineJoin = 'round'; if (edge) { g.strokeStyle = edge; g.lineWidth = wide / k * 2; g.strokeText(words, 0, 0); } g.fillStyle = fill; g.fillText(words, 0, 0); g.restore();
  }
  function arched(g, words, x, y, radius, high, o) { // round a circle under it
    g.save(); g.font = `900 100px ${FONT}`; const k = high / 72, w = [...words].map((c) => g.measureText(c).width * k * 1.06), all = w.reduce((a, b) => a + b, 0); let at = -all / 2; for (const pass of o.edge ? [{ ...o, fill: o.edge }, { ...o, edge: null }] : [o]) { at = -all / 2; [...words].forEach((c, i) => { const a = (at + w[i] / 2) / radius; g.save(); g.translate(x + Math.sin(a) * radius, y + radius - Math.cos(a) * radius); g.rotate(a); letters(g, c, 0, 0, high, pass); g.restore(); at += w[i]; }); } g.restore();
  }
  function prints(fit, { main, other, ink, number = 1, logo = null }) {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 2048; c.height = 1024; const part = (x, y, w, h, wide, high, f) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); g.scale(w / wide, h / high); f(); g.restore(); }, back = (w, h, f) => part(0, 0, 1024, 1024, w, h, f), chest = (w, h, f) => part(1024, 0, 512, 512, w, h, f), wide = (w, h, f) => part(1024, 512, 1024, 512, w, h, f);
    if (fit === 1) { back(.33, .185, () => { if (logo?.complete && logo.naturalWidth) { const w = .312, h = w * logo.naturalHeight / logo.naturalWidth, x = (.33 - w) / 2, y = (.185 - h) / 2, rim = document.createElement('canvas'); rim.width = 780; rim.height = Math.round(780 * h / w); const k = rim.getContext('2d'); k.drawImage(logo, 0, 0, rim.width, rim.height); k.globalCompositeOperation = 'source-in'; k.fillStyle = ink; k.fillRect(0, 0, 780, 780); for (let i = 0; i < 28; i++) g.drawImage(rim, x + Math.cos(i * Math.PI / 14) * .0052, y + Math.sin(i * Math.PI / 14) * .0052, w, h); g.drawImage(logo, x, y, w, h); } else { letters(g, 'SNOW', .155, .085, .072, { fill: ink, slant: -.2 }); letters(g, 'BODY', .165, .17, .072, { fill: ink, slant: -.2 }); } }); chest(.075, .075, () => lens(g, .0375, .041, .031)); wide(.30, .052, () => letters(g, 'SNOWBODY', .15, .044, .036, { fill: '#fff', slant: -.2, width: .285 })); }
    if (fit === 2) { const cream = '#e9dfc6', edge = '#15161b'; back(.34, .30, () => { arched(g, 'SNOWBODY', .17, .082, .27, .036, { fill: cream, edge, wide: .0036 }); letters(g, String(number), .17, .268, .150, { fill: cream, edge, wide: .0060 }); }); chest(.112, .112, () => letters(g, 'S', .054, .100, .088, { fill: cream, edge, wide: .0055 })); }
    if (fit === 4) { chest(.062, .062, () => lens(g, .031, .034, .0255)); wide(.30, .052, () => letters(g, 'SNOWBODY', .15, .044, .036, { fill: '#fff', slant: -.2, width: .285 })); }
    if (fit === 5) { g.fillStyle = '#120d24'; back(.38, .30, () => { palm(g, .055, .30, .235, .12, 3); palm(g, .105, .30, .165, -.05, 8); palm(g, .325, .30, .205, -.14, 5); for (const [x, y, k] of [[.215, .055, 1], [.245, .075, .75], [.19, .085, .6]]) { g.beginPath(); g.moveTo(x - .012 * k, y - .003 * k); g.quadraticCurveTo(x - .005 * k, y - .008 * k, x, y); g.quadraticCurveTo(x + .005 * k, y - .008 * k, x + .012 * k, y - .003 * k); g.quadraticCurveTo(x + .005 * k, y - .005 * k, x, y + .003 * k); g.quadraticCurveTo(x - .005 * k, y - .005 * k, x - .012 * k, y - .003 * k); g.fill(); } }); chest(.15, .33, () => palm(g, .066, .33, .25, .10, 11)); }
    return c;
  }
  // What each outfit is painted with
  function paints(fit, colour, own = null) { const main = own ?? MAIN[colour] ?? MAIN[0], other = WITH[colour] ?? '#17181c', light = (() => { const [r, g, b] = rgb(main); return r * .3 + g * .59 + b * .11 > .62; })(), cream = '#ece7db', ink = '#17181c'; return { main, other, ink: fit === 4 ? (light ? ink : '#fbfaf5') : light ? ink : cream, cord: light ? '#2a2b30' : '#f1efe8', thread: fit === 1 ? (light ? '#8b867a' : main === MAIN[7] ? '#5a5c63' : '#e9e4d8') : fit === 3 ? '#d8d2c0' : '#d9d4c6', zip: fit === 4 ? [.94, .94, .92, 0] : fit === 5 ? [.93, .78, .42, 1] : [.70, .71, .74, 1], pants: fit === 5 ? '#dcd5c4' : main === MAIN[7] ? '#3a3f33' : '#1d1e22', sew: fit === 2 ? '#c98a3a' : fit === 3 ? '#e6d3ac' : fit === 5 ? '#b3aa94' : '#55575e' }; }

  // ---- a cap and shades, made to measure: skull(x, y, z) says how far a head is from its middle that way ----
  const MID = [-.015, 1.62, 0], { sin, cos, PI, max, min, abs, hypot, asin, exp, sqrt } = Math;
  const edge = (x) => .013 + .2 * x; // the lower edge of a cap: higher at the brow than at the nape
  class Sheet { // corners and triangles, until they are a geometry
    constructor() { this.p = []; this.uv = []; this.ao = []; this.c = []; this.gloss = []; this.ix = []; }
    add(x, y, z, u = 0, v = 0, ao = 1) { this.p.push(x, y, z); this.uv.push(u, v); this.ao.push(ao); return this.p.length / 3 - 1; }
    grid(rows, cols, at, flip = false) { const first = this.p.length / 3; for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) this.add(...at(i / rows, j / cols, i, j)); for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = first + i * (cols + 1) + j, b = a + 1, c = a + cols + 1, d = c + 1; this.ix.push(...(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c])); } return first; }
    normals() { // corners at the same place turn the same way
      const n = this.p.length / 3, N = new Float32Array(n * 3), { p, ix } = this, at = new Map(), key = (i) => `${Math.round(p[i * 3] * 5e3)},${Math.round(p[i * 3 + 1] * 5e3)},${Math.round(p[i * 3 + 2] * 5e3)}`; for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [ix[i] * 3, ix[i + 1] * 3, ix[i + 2] * 3], u = [0, 1, 2].map((k) => p[b + k] - p[a + k]), v = [0, 1, 2].map((k) => p[c + k] - p[a + k]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const q of [a, b, c]) for (let k = 0; k < 3; k++) N[q + k] += m[k]; }
      const sum = new Map(); for (let i = 0; i < n; i++) { const l = hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1, k = `${key(i)}/${at.get(i) ?? ''}`; let s = sum.get(k); if (!s) sum.set(k, s = []); s.push([i, N[i * 3] / l, N[i * 3 + 1] / l, N[i * 3 + 2] / l]); }
      const out = new Float32Array(n * 3); for (const s of sum.values()) for (const [i, x, y, z] of s) { const t = [0, 0, 0]; for (const [, a, b, c] of s) if (a * x + b * y + c * z > .35) { t[0] += a; t[1] += b; t[2] += c; } const l = hypot(...t) || 1; out.set(t.map((v) => v / l), i * 3); } return out;
    }
  }
  function cap(skull, turned) {
    const s = new Sheet(), way = turned ? PI : 0, dir = (a, e) => [cos(e) * cos(a), sin(e), cos(e) * sin(a)], far = (a, e, off) => skull(...dir(a, e)) + off;
    const front = (a) => { let d = a - way; while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI; return d; }, off = (t, f) => .0065 + .0075 * min(1, t * 2.4) + .009 * exp(-((f / .75) ** 2)) * sin(PI * min(1, t * 1.25)) ** .8;
    const low = (a, up = 0) => { let e = .1; for (let i = 0; i < 9; i++) { const R = far(a, e, .0065); e = asin(max(-.9, min(.95, (edge(R * cos(e) * cos(a)) + up) / R))); } return e; }, put = (a, e, o) => { const R = far(a, e, o), d = dir(a, e); return [MID[0] + d[0] * R, MID[1] + d[1] * R, MID[2] + d[2] * R]; };
    const hole = (f) => { const d = (PI - abs(f)) / .36; return d < 1 ? .034 * sqrt(1 - d * d) : 0; }, COLS = 48; // where it is made narrower: an arch, with a band across
    s.grid(11, COLS, (t, k) => { const a = way + (k * 2 - 1) * PI, f = front(a - 1e-6 + 2e-6 * (k < .5)), e0 = low(a, hole(f)), e = e0 + (PI / 2 - e0) * t ** .92; return [...put(a, e, off(t, f)), k, .62 * (1 - t), .62 + .38 * min(1, t * 6)]; });
    s.grid(1, COLS, (t, k) => { const a = way + (k * 2 - 1) * PI, f = front(a), e = low(a, hole(f)); return [...put(a, e - .02 * t, .0065 - .0045 * t), k, .615, .4]; }, true); // turned in
    s.grid(2, 14, (t, k) => { const f = PI + (k - .5) * .86, a = way + f; return [...put(a, low(a, .0145 * t), .0075), .005 + .01 * k, .985 + .01 * t, .9]; });
    const WIDE = 1.0, brim = (under) => (t, k) => { const f = (k * 2 - 1) * WIDE, a = way + f, i = put(a, low(a, .002), .0045), g = f * .60 + way, L = .074 * sqrt(max(0, 1 - (f / WIDE) ** 4)) * t, x = i[0] + cos(g) * L, z = i[2] + sin(g) * L, side = z / .1; const y = i[1] - L * .10 - (2.0 * z * z * .9 - .0) * min(1, L / .05) * 1.05 + .003 * sin(t * PI) - (under ? .0032 : 0); return [x, y, z, .02 + .96 * k, (under ? .84 : .65) + .15 * t, under ? .55 : .85 + .15 * t]; };
    s.grid(6, 26, brim(false)); s.grid(6, 26, brim(true), true); s.grid(1, 26, (t, k) => { const a = brim(false)(1, k), b = brim(true)(1, k); return t < .5 ? [a[0], a[1], a[2], a[3], .80, .9] : [b[0], b[1], b[2], b[3], .80, .7]; });
    const top = put(0, PI / 2, off(1, 1)); s.grid(3, 12, (t, k) => { const a = k * 2 * PI, b = t * PI / 2; return [top[0] + cos(a) * .0068 * sin(b), top[1] - .0012 + .0050 * cos(b), top[2] - sin(a) * .0068 * sin(b), .5, .004, 1 - .3 * t]; });
    return s;
  }
  function capPictures(crown, visor, thread) { // its cloth, and what stands out on it
    const W = 1024, H = 512, make = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return [c, c.getContext('2d', { willReadFrequently: true })]; }, [c, g] = make(), [h, d] = make(), V = .62 * H; g.fillStyle = crown; g.fillRect(0, 0, W, V); g.fillStyle = visor; g.fillRect(0, V, W, H - V); d.fillStyle = '#808080'; d.fillRect(0, 0, W, H); const sew = (ctx, style, wide, dash, f) => { ctx.strokeStyle = style; ctx.lineWidth = wide; ctx.setLineDash(dash); ctx.beginPath(); f(ctx); ctx.stroke(); ctx.setLineDash([]); };
    for (let i = 0; i <= 6; i++) { const x = i * W / 6, l = (o) => (q) => { q.moveTo(x + o, 6); q.lineTo(x + o, V); }; sew(g, '#0005', 2.4, [], l(0)); sew(d, '#404040', 3, [], l(0)); for (const o of [-7, 7]) { sew(g, thread, 1.6, [5, 3], l(o)); sew(d, '#a4a4a4', 2.2, [5, 3], l(o)); } const m = x + W / 12; g.fillStyle = thread; g.beginPath(); g.ellipse(m, V * .36, 5.5, 8, 0, 0, 7); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.ellipse(m, V * .36, 2.6, 3.8, 0, 0, 7); g.fill(); }
    for (const y of [V - 7, V - 24]) { sew(g, thread, 1.8, [6, 3], (q) => { q.moveTo(0, y); q.lineTo(W, y); }); sew(d, '#a0a0a0', 2, [6, 3], (q) => { q.moveTo(0, y); q.lineTo(W, y); }); } for (let i = 1; i < 6; i++) { const y = (.65 + .15 * i / 6) * H; sew(g, thread, 1.1, [6, 3], (q) => { q.moveTo(0, y); q.lineTo(W, y); }); sew(d, '#a0a0a0', 1.6, [6, 3], (q) => { q.moveTo(0, y); q.lineTo(W, y); }); }
    g.save(); g.translate(W / 2, V * .60); g.scale(1, 1.22); d.save(); d.translate(W / 2, V * .60); d.scale(1, 1.22); d.fillStyle = '#c8c8c8'; d.beginPath(); d.arc(0, 0, 47, 0, 7); d.fill(); lens(g, 0, 0, 44, '#f4f1e8'); g.restore(); d.restore();
    const a = g.getImageData(0, 0, W, H), b = d.getImageData(0, 0, W, H).data, out = d.createImageData(W, H); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, high = new Float32Array(W * H); for (let i = 0; i < W * H; i++) { const x = i % W, y = (i / W) | 0, n = rnd(); high[i] = b[i * 4] / 255 * 3 + ((x + y) % 4 < 2 ? .16 : 0) + n * .14; const k = .94 + .10 * n; for (let j = 0; j < 3; j++) a.data[i * 4 + j] *= k; }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, dx = high[y * W + min(W - 1, x + 1)] - high[y * W + max(0, x - 1)], dy = high[min(H - 1, y + 1) * W + x] - high[max(0, y - 1) * W + x]; out.data[i * 4] = 127.5 - max(-1, min(1, dx * .55)) * 120; out.data[i * 4 + 1] = 127.5 - max(-1, min(1, dy * .55)) * 120; out.data[i * 4 + 2] = max(90, min(255, 215 + (b[i * 4] - 128) * .9)); out.data[i * 4 + 3] = 255; }
    g.putImageData(a, 0, 0); d.putImageData(out, 0, 0); return [c, h];
  }
  function shades(skull, tint) { // relative to the middle of the head; colour and gloss at every corner
    const s = new Sheet(), at = (y, z) => { let x = .09; for (let i = 0; i < 6; i++) { const r = hypot(x, y, z), R = skull(x / r, y / r, z / r); x = sqrt(max(.002, R * R - y * y - z * z)); } return x; }; let brow = 0; for (const y of [-.018, -.010, -.002, .006]) for (const z of [0, .014, .026, .038]) brow = max(brow, at(y, z)); const X = brow + .0085, Y = -.0125;
    const bow = (z) => X - 1.9 * z * z, dark = [.012, .012, .014], put = (y, z, back, c, g) => { s.c.push(...c); s.gloss.push(g); return [bow(z) - back, y, z]; }, ring = (side, w, h) => (k) => { const a = k * 2 * PI, cx = Math.sign(cos(a)) * abs(cos(a)) ** .72, cy = Math.sign(sin(a)) * abs(sin(a)) ** .78; return [Y + cy * h - .002 * cx, side * (.0345 + cx * w * (1 + .10 * cy))]; };
    for (const side of [-1, 1]) {
      const inner = ring(side, .0250, .0185), outer = ring(side, .0296, .0232), N = 40, front = [], f = side < 0; for (const [r1, r2, b1, b2] of [[outer, inner, 0, 0], [inner, inner, 0, .0042], [inner, outer, .0042, .0042], [outer, outer, .0042, 0]]) s.grid(1, N, (t, k) => { const [y, z] = (t < .5 ? r1 : r2)(k); return put(y, z, t < .5 ? b1 : b2, dark, .42); }, f);
      const mid = s.add(...put(Y, side * .0345, .0012, tint[0].map((v, i) => (v + tint[1][i]) / 2), .55)), rim = []; for (let i = 0; i <= N; i++) { const [y, z] = inner(i / N), k = (y - Y) / .037 + .5; rim.push(s.add(...put(y, z, .0020, tint[0].map((v, j) => tint[1][j] + (v - tint[1][j]) * max(0, min(1, k))), .55))); } for (let i = 0; i < N; i++) s.ix.push(...(f ? [mid, rim[i + 1], rim[i]] : [mid, rim[i], rim[i + 1]]));
      const path = [[bow(.063) - .001, Y + .0135, .0640], [bow(.063) - .012, Y + .0140, .0715], [.045, Y + .0150, .0765], [.012, Y + .0145, .0795], [-.006, Y + .0060, .0800], [-.020, Y - .0140, .0790]], tall = [.0065, .0060, .0050, .0045, .0042, .0030]; // round the temples, and down behind the ears
      const out = skull(0, -.01, side) + .0035; s.grid(path.length - 1, 4, (t, k, i, j) => { const [x, y, z] = path[i], q = [[1, 1], [-1, 1], [-1, -1], [1, -1], [1, 1]][j]; s.c.push(...dark); s.gloss.push(.42); return [x, y + q[1] * tall[i] / 1.6, side * (min(z, .064 + (out - .064) * min(1, i / 2)) + q[0] * .0017)]; }, !f);
    }
    s.grid(3, 4, (t, k, i, j) => { const z = (t - .5) * .0165, q = [[0, 1], [1, 1], [1, -1], [0, -1], [0, 1]][j]; return put(Y + .0085 + q[1] * .0026 - 40 * z * z * .3, z, q[0] * .0042, dark, .42); }); // over the nose
    return s;
  }

  // ---- in the game: whoever wears something gets pictures of their own; the same clothes are painted only once ----
  const WORN = ['uColour', 'uDetail', 'uMatter', 'uCloth', 'uInside', 'uLight'], CLOTH = /^(jacket|trousers)$/;
  let game = null, Texture = null, painter = null, broken = false, tries = 0; const plain = {}, made = new Map(), cut = new WeakMap(), whole = new WeakMap(), old = {}, caps = new Map();
  const kids = () => game.rider.group.children[0].children, mesh = (name) => kids().find((m) => m.material?.name === name && m.userData.shapes);
  function snow(m) { // what the game's own clothes are made of, kept before anything is changed
    const n = m.name; if (!CLOTH.test(n) || !m.uniforms?.uFold) return null; if (n === 'trousers') m.uniforms.uDye?.value.set(0, 0, 0, 0); return plain[n] ??= Object.fromEntries(WORN.map((k) => [k, m.uniforms[k].value]));
  }
  const HARD = [[.205, .003, .270, .023], [.218, .030, .284, .050], [.212, .192, .231, .254], [.223, .264, .239, .294], [.342, .003, .356, .027], [.248, .293, .262, .319], [.290, .026, .313, .044], [.320, .026, .335, .052], [.306, .004, .329, .021], [.167, .003, .187, .018]], WELTS = [[.213, .085, .2325, .186], [.2385, .159, .258, .260]], POUCHES = [[.228, .003, .320, .102], [.215, .132, .308, .231], [.232, .650, .337, .690], [.555, .002, .660, .042]]; // straps, flaps and pulls of a snow jacket; its pockets' welts; the bags on the trousers' legs
  function trim(shape, name, fit, eyes = 0) { // the same corners with fewer triangles: what an outfit doesn't have
    const what = name === 'jacket' && fit ? (fit === 2 ? 'j2' : 'j') : name === 'trousers' && fit > 1 && fit < 5 ? 't' : name === 'gear' && eyes ? 'g' : ''; const from = whole.get(shape) ?? shape; if (!what || !from.index) return from; let all = cut.get(from); if (!all) cut.set(from, all = {}); if (all[what]) return all[what];
    const { index, attributes: A } = from, ix = index.array, out = []; let gone;
    if (what === 'g') { const B = game.rider.rig.B.head; gone = (i) => A.skinIndex.getX(i) === B && A.skinWeight.getX(i) > .4; } else { const rects = what === 't' ? POUCHES : what === 'j2' ? HARD : [...HARD, ...WELTS]; gone = (i) => { const u = A.uv.getX(i), v = A.uv.getY(i); return rects.some((q) => u >= q[0] && v >= q[1] && u <= q[2] && v <= q[3]); }; }
    for (let i = 0; i < ix.length; i += 3) if (!(gone(ix[i]) && gone(ix[i + 1]) && gone(ix[i + 2]))) out.push(ix[i], ix[i + 1], ix[i + 2]);
    const g = new from.constructor(); g.attributes = from.attributes; g.setIndex(new index.constructor(ix.constructor.from(out), 1)); whole.set(g, from); return all[what] = g;
  }
  const picture = async (name) => createImageBitmap(await (await fetch(name)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  function table() { const { renderer } = game.light; return painter ??= new Painter(renderer.getContext(), () => renderer.resetState()); }
  function warm(fit) { if (fit) table().warm(fit); } // so that it is ready when the rider is
  async function prepare(name) { // the painter's own copy of the cloth, and what it was before
    const P = table(); if (!P.cloth[name]) { const g = mesh(name).userData.shapes[1] ?? mesh(name).geometry, A = g.attributes, n = A.position.count, list = (a, k, by = 1) => { const f = ['getX', 'getY', 'getZ', 'getW'], out = new Float32Array(n * k); for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) out[i * k + j] = a[f[j]](i) * by; return out; }; P.sew(name, { position: list(A.position, 3, 2), normal: list(A.normal, 3), along: list(A.along, 3), uv: list(A.uv, 2), limbs: list(A.limbs, 4), index: Uint16Array.from(g.index.array), metres: plain[name].uCloth.x * .032 }); }
    old[name] ??= Promise.all([picture(`small-r4-${name}-colour.webp`), picture(`small-r4-${name}-detail.webp`)]); const [a, b] = await old[name]; return { uOld: P.picture(`old ${name}`, a, true), uCrease: P.picture(`crease ${name}`, b, true) };
  }
  function texture(im) { const t = new Texture(im); t.flipY = false; t.generateMipmaps = true; t.minFilter = 1008; t.magFilter = 1006; t.anisotropy = 8; t.wrapS = t.wrapT = 1001; t.premultiplyAlpha = false; t.needsUpdate = true; return t; }
  const pause = (ms) => new Promise((r) => setTimeout(r, ms)), jobs = [], LOOKS = ['uColour', 'uDetail', 'uMatter']; let busy = false, cost = 0; // cost: how long the graphics card had to work for one of them, in milliseconds, at best: while a game starts everything takes longer
  function dyed(t, size) { const x = new Texture(); x.isExternalTexture = true; x.sourceTexture = t; x.image = { width: size, height: size }; return x; } // a picture that is on the graphics card already
  async function make(c) {
    const { name, fit, colour, number, size } = c, w = paints(fit, colour), v = { uMain: rgb(w.main), uOther: rgb(w.other), uInk: rgb(w.ink), uCord: rgb(w.cord), uThread: rgb(name === 'jacket' ? w.thread : w.sew), uPants: rgb(w.pants), uZip: w.zip }; await document.fonts?.load?.('900 20px Hush').catch(() => {});
    const looks = await prepare(name); if (name === 'jacket') { painter.forget('sheet'); looks.uPrint = painter.picture('sheet', prints(fit, { ...w, number, logo: Snow.page?.root.querySelector('.logo') })); }
    const im = await painter.paint(name, fit, size, v, looks), { uCloth, uLight, uInside } = plain[name], jersey = [[uCloth.x, .75, .30, .12], [uCloth.x, .75, .26, .10], [uCloth.x, .55, .30, .14], [uCloth.x, .30, .38, .12], [uCloth.x, .45, .26, .16]][fit - 1], inside = fit === 2 || fit === 3 ? [.42, .43, .45] : rgb(fit === 4 ? w.other : w.main).map((x) => x * x * .62);
    const set = { uCloth: new uCloth.constructor(...(name === 'jacket' ? jersey : [uCloth.x, fit === 4 ? .3 : .8, .26, .08])), uInside: uInside.clone().setRGB(...(name === 'jacket' ? inside : [.05, .05, .055])), uLight: new uLight.constructor(1, 1, 1) };
    LOOKS.forEach((k, i) => { set[k] = dyed(im[i], size); }); c.set = set; Snow.people?.again?.(); painter.lag().then((ms) => { cost = cost ? Math.min(cost, ms) : ms; });
  }
  async function pump() { // what somebody wears already comes first; what is only painted ahead waits until a short stop bothers nobody
    if (busy) return; busy = true; while (jobs.length && !broken) {
      let i = jobs.findIndex((c) => !c.later); if (i < 0) { if (!easy()) { for (const c of jobs.splice(0)) made.delete(c.id); break; } if (!Snow.play?.waits.size) { await pause(500); continue; } i = 0; }
      const [c] = jobs.splice(i, 1); try { await make(c); tidy(); } catch (e) { made.delete(c.id); painter = null; if (++tries > 2) { broken = true; console.warn('street clothes:', e); } else Snow.people?.again?.(); } await pause(c.later ? 200 : 10);
    } busy = false;
  }
  const SLOW = 700, ROOM = [60, 130, 280, 440]; // what counts as slow; megabytes, from the lowest graphics to the highest
  function tidy() { // nobody wears them any more: the oldest go when there are too many
    let all = 0; for (const c of made.values()) if (c.set) all += c.size ** 2 * 16e-6; for (const c of [...made.values()].filter((c) => c.set && !c.worn).sort((a, b) => a.used - b.used)) { if (all < ROOM[Snow.power?.level ?? 1]) return; if (performance.now() - c.used < 4000) continue; made.delete(c.id); for (const k of LOOKS) painter?.gl.deleteTexture(c.set[k].sourceTexture); all -= c.size ** 2 * 16e-6; }
  }
  // name: jacket or trousers; colour: the number of a jacket's colour, or a team's; number: the one on their back; size: of the pictures; later: there is no hurry
  function clothes(name, fit, colour, number, size, later = false) {
    if (name === 'trousers' || fit !== 2) number = 0; if (name === 'trousers' && fit !== 4) colour = fit === 1 && colour === 7 ? 7 : 0; const id = (s) => [name, fit, colour, number, s].join('/'); let c = [2048, 1024].filter((s) => s > size).map((s) => made.get(id(s))).find((c) => c?.set) ?? made.get(id(size)); // a bigger one does as well
    if (!c) { c = { id: id(size), name, fit, colour, number, size, set: null, worn: 0, later }; made.set(c.id, c); jobs.push(c); pump(); } if (!later) c.later = false; c.used = performance.now(); return c;
  }
  const easy = () => !!game && !broken && (Snow.power?.level ?? 0) > 0 && (cost < SLOW || !!Snow.street.brave); // the computer's riders dress up only where that costs next to nothing
  function ahead(list) { if (easy() && mesh('jacket') && mesh('trousers')) for (const [fit, colour, number] of list) if (fit) for (const n of ['jacket', 'trousers']) clothes(n, fit, colour, number, sizes(false), true); } // while there is time, not at the start of a race
  const sizes = (own, crowd = 4) => { const q = Snow.power?.level ?? 1; return own ? [512, 1024, 2048, 2048][q] : crowd <= [0, 0, 3, 5][q] ? 1024 : 512; };
  // Puts it on, jacket and trousers together: us are the uniforms of somebody's own ones. Says which outfit they have on then; null: it isn't painted yet, and they keep what they wear
  const wearing = new WeakMap(), BOTH = ['jacket', 'trousers'];
  function wear(us, fit, colour, number, size) {
    if (broken) fit = 0; if (!BOTH.every((n) => plain[n] && us[n] && (!fit || mesh(n)))) return null; const all = BOTH.map((n) => (fit ? clothes(n, fit, colour, number, size) : null)); if (fit && !all.every((c) => c.set)) return null;
    BOTH.forEach((n, i) => { const u = us[n], c = all[i], was = wearing.get(u); if (was !== c) { if (was) was.worn--; if (c) c.worn++; wearing.set(u, c); } for (const k of WORN) u[k].value = (c?.set ?? plain[n])[k]; }); return fit;
  }
  function headwear(kind, fit, colour) { const w = paints(fit || 1, colour), id = `${w.main}${fit === 3}`; if (!caps.has(id)) { const dark = w.main === MAIN[7]; caps.set(id, capPictures(fit === 3 ? '#b08a57' : dark ? '#e6e0d2' : '#1c1d21', fit === 3 ? '#7d5f38' : w.main, '#cfc8b8').map((c) => { const t = texture(c); return t; })); } return caps.get(id); }
  Snow.street = { FITS, MAIN, WITH, Painter, prints, paints, rgb, cap, capPictures, shades, edge, MID, ahead, warm, snow, get easy() { return easy(); }, get cost() { return cost; }, plain: (group) => { for (const m of group.children) if (!m.userData.person) snow(m.material); return !!plain.jacket && !!plain.trousers; }, trim, wear, sizes, headwear, WORN, CLOTH, of: (g) => whole.get(g) ?? g, get broken() { return broken; }, get made() { return made; }, ready(g, T) { game = g; Texture = T; for (const m of kids()) snow(m.material); warm(Snow.rooms.me.look?.fit); } };
})();
