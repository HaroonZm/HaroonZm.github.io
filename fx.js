/* Portfolio effects. Config: window.FX_CFG (written by tools/site_gen.py from portfolio.json "fx").
   FX.apply(cfg) tears everything down and rebuilds it: the Site Studio uses it for live preview. */
(() => {
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const on = (el, ev, fn, opt) => { el.addEventListener(ev, fn, opt); return () => el.removeEventListener(ev, fn, opt); };
  const hex = h => { const n = parseInt(String(h).replace('#', ''), 16) || 0; return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  const M = { x: innerWidth / 2, y: innerHeight / 3, down: false };
  addEventListener('pointermove', e => { M.x = e.clientX; M.y = e.clientY; }, { passive: true });

  /* ------------------------------------------------------------ WebGL hero shader */
  const FRAG = `precision mediump float;
uniform vec2 R;uniform float T,S,MI,ST;uniform vec2 MS;uniform vec3 C1,C2,C3;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
void main(){
 vec2 p=(gl_FragCoord.xy-.5*R)/R.y, m=(MS-.5*R)/R.y; float t=T*S; vec3 col;
 if(ST<.5){
  vec2 q=vec2(fbm(p*1.5+t*.1),fbm(p*1.5-t*.12+3.1));
  q+=(m-p)*MI*.9*exp(-2.5*length(m-p));
  float f=fbm(p*1.7+2.2*q+t*.06);
  col=mix(C1,C2,smoothstep(.3,.75,f));
  col=mix(col,C3,smoothstep(.5,1.,f*length(q)*1.6));
  col+=.06*smoothstep(.62,.7,f)-.03;
 } else if(ST<1.5){
  float v=0.;
  for(int i=0;i<7;i++){float fi=float(i);
   vec2 c=vec2(sin(t*.45+fi*1.7)*.75+.2*sin(t*.31+fi*2.),cos(t*.37+fi*2.3)*.38);
   vec2 d=p-c; v+=.011/(dot(d,d)+.002);}
  vec2 d=p-m; v+=MI*.02/(dot(d,d)+.002);
  col=mix(C1,C2,smoothstep(.95,1.05,v));
  col=mix(col,C3,smoothstep(2.2,2.6,v));
  col=mix(col,C1*1.06,.35*smoothstep(1.05,1.6,v)*(1.-smoothstep(2.,2.4,v)));
 } else {
  float hy=-.22+.04*MI*m.y;
  col=mix(C1,C2,smoothstep(.6,-.1,p.y));
  vec2 sc=vec2(.25*MI*m.x,.12); float r=length(p-sc);
  float stripes=step(.5,fract((p.y-sc.y)*22.+t*.6))+step(.06,p.y-hy+.05);
  col=mix(col,mix(C3,C1,smoothstep(-.1,.45,p.y)),(1.-smoothstep(.27,.28,r))*min(stripes,1.));
  float d=hy-p.y;
  if(d>0.){
   float z=.4/d; vec2 g=vec2((p.x-.2*MI*m.x)*z,z+t*1.4);
   vec2 a=abs(fract(g)-.5); float w=.02*z;
   float l=smoothstep(.46-w,.5,max(a.x,a.y));
   col=mix(mix(C2,C3,.55),C3*.55,smoothstep(0.,.5,d));
   col=mix(col,C1,l*exp(-z*.06));
  }
 }
 gl_FragColor=vec4(col,1.);}`;

  function shader(c) {
    const cv = $('#fx-shader'); if (!cv) return;
    const gl = cv.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false });
    if (!gl) return;
    root.classList.add('fx-shader');
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const u = n => gl.getUniformLocation(pr, n);
    const U = { R: u('R'), T: u('T'), S: u('S'), MI: u('MI'), ST: u('ST'), MS: u('MS'), C1: u('C1'), C2: u('C2'), C3: u('C3') };
    gl.uniform3fv(U.C1, hex(c.c1)); gl.uniform3fv(U.C2, hex(c.c2)); gl.uniform3fv(U.C3, hex(c.c3));
    gl.uniform1f(U.S, +c.speed); gl.uniform1f(U.MI, +c.mouse);
    gl.uniform1f(U.ST, { liquid: 0, blobs: 1, grid: 2 }[c.style] ?? 0);
    const dpr = Math.min(devicePixelRatio || 1, 1.5) * (innerWidth > 1400 ? .75 : 1);
    let raf = 0, visible = true, t0 = performance.now(), sm = { x: 0, y: 0 }, first = true;
    const size = () => { const r = cv.getBoundingClientRect(); cv.width = Math.max(1, r.width * dpr | 0); cv.height = Math.max(1, r.height * dpr | 0);
      gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(U.R, cv.width, cv.height); };
    size();
    const frame = now => {
      raf = 0;
      const r = cv.getBoundingClientRect();
      const tx = (M.x - r.left) * dpr, ty = (r.bottom - M.y) * dpr;
      if (first) { sm.x = tx; sm.y = ty; first = false; }
      sm.x += (tx - sm.x) * .06; sm.y += (ty - sm.y) * .06;
      gl.uniform2f(U.MS, sm.x, sm.y);
      gl.uniform1f(U.T, (now - t0) / 1000 + 7);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (visible && !reduce && !document.hidden) raf = requestAnimationFrame(frame);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
    const io = new IntersectionObserver(e => { visible = e[0].isIntersecting; if (visible) kick(); });
    io.observe(cv);
    const off = [on(window, 'resize', () => { size(); kick(); }), on(document, 'visibilitychange', kick)];
    kick();
    return () => { cancelAnimationFrame(raf); io.disconnect(); off.forEach(f => f()); root.classList.remove('fx-shader');
      gl.getExtension('WEBGL_lose_context')?.loseContext(); const n = cv.cloneNode(); cv.replaceWith(n); };
  }

  /* ------------------------------------------------------------ grain */
  function grain(c) {
    root.classList.add('fx-grain'); root.style.setProperty('--fx-grain', c.amount);
    return () => root.classList.remove('fx-grain');
  }

  /* ------------------------------------------------------------ cursor */
  function cursor(c) {
    if (!fine || reduce) return;
    root.classList.add('fx-cursor');
    root.style.setProperty('--fx-cs', c.size + 'px'); root.style.setProperty('--fx-cc', c.color);
    const blend = c.style === 'blend';
    const ring = document.createElement('div'); ring.className = 'fx-cur ' + (blend ? 'blend' : 'ring');
    const dot = document.createElement('div'); dot.className = 'fx-cur dot';
    document.body.append(ring); if (!blend) document.body.append(dot);
    const p = { x: M.x, y: M.y }; let raf;
    const loop = () => {
      p.x += (M.x - p.x) * .2; p.y += (M.y - p.y) * .2;
      ring.style.transform = `translate(${p.x}px,${p.y}px)`;
      dot.style.transform = `translate(${M.x}px,${M.y}px)`;
      raf = requestAnimationFrame(loop);
    };
    loop();
    const hot = 'a,button,.poster,[role=button],input,select,textarea,label';
    const off = [
      on(document, 'pointerover', e => {
        const t = e.target; const isFrame = t.tagName === 'IFRAME';
        ring.classList.toggle('hot', !!t.closest?.(hot)); ring.classList.toggle('off', isFrame); dot.classList.toggle('off', isFrame);
      }),
      on(document, 'pointerleave', () => { ring.classList.add('off'); dot.classList.add('off'); }),
      on(document, 'pointerenter', () => { ring.classList.remove('off'); dot.classList.remove('off'); }),
      on(window, 'blur', () => { ring.classList.add('off'); dot.classList.add('off'); }),
    ];
    return () => { cancelAnimationFrame(raf); off.forEach(f => f()); ring.remove(); dot.remove(); root.classList.remove('fx-cursor'); };
  }

  /* ------------------------------------------------------------ particles (sparks + confetti) */
  const P = { list: [], cv: null, g: null, raf: 0 };
  function particlesLayer() {
    if (P.cv) return;
    P.cv = document.createElement('canvas'); P.cv.id = 'fx-sparks'; document.body.append(P.cv); P.g = P.cv.getContext('2d');
    const size = () => { const d = Math.min(devicePixelRatio || 1, 2); P.cv.width = innerWidth * d; P.cv.height = innerHeight * d; P.g.setTransform(d, 0, 0, d, 0, 0); };
    size(); addEventListener('resize', size);
  }
  function emit(x, y, n, colors, o = {}) {
    particlesLayer();
    for (let i = 0; i < n; i++) {
      const a = (o.angle ?? 0) + (Math.random() - .5) * (o.spread ?? Math.PI * 2), s = (o.speed ?? 6) * (.4 + Math.random() * .8);
      P.list.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, decay: o.decay ?? (.02 + Math.random() * .02),
        size: (o.size ?? 5) * (.5 + Math.random()), col: colors[i % colors.length], rot: Math.random() * 6, vr: (Math.random() - .5) * .4,
        g: o.gravity ?? .18, rect: o.rect ?? Math.random() < .5 });
    }
    if (!P.raf) P.raf = requestAnimationFrame(tick);
  }
  function tick() {
    const g = P.g; g.clearRect(0, 0, innerWidth, innerHeight);
    P.list = P.list.filter(p => p.life > 0);
    for (const p of P.list) {
      p.x += p.vx; p.y += p.vy; p.vy += p.g; p.vx *= .97; p.life -= p.decay; p.rot += p.vr;
      g.globalAlpha = Math.max(0, Math.min(1, p.life * 1.5)); g.fillStyle = p.col;
      g.save(); g.translate(p.x, p.y); g.rotate(p.rot);
      if (p.rect) g.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); else { g.beginPath(); g.arc(0, 0, p.size / 2, 0, 7); g.fill(); }
      g.restore();
    }
    P.raf = P.list.length ? requestAnimationFrame(tick) : 0;
  }
  function sparks(c) {
    if (reduce) return;
    const cols = String(c.colors).split(',').map(s => s.trim()).filter(Boolean);
    return on(document, 'pointerdown', e => emit(e.clientX, e.clientY, +c.count, cols, { speed: 7, decay: .035, size: 6 }));
  }

  /* ------------------------------------------------------------ magnetic buttons */
  function magnetic(c) {
    if (!fine || reduce) return;
    const els = $$('.btn, nav a, nav button');
    els.forEach(el => el.classList.add('fx-mag'));
    const off = els.flatMap(el => [
      on(el, 'pointermove', e => { const r = el.getBoundingClientRect(); el.classList.add('live');
        el.style.setProperty('--mx', (e.clientX - r.left - r.width / 2) * c.strength + 'px');
        el.style.setProperty('--my', (e.clientY - r.top - r.height / 2) * c.strength + 'px'); }),
      on(el, 'pointerleave', () => { el.classList.remove('live'); el.style.setProperty('--mx', '0px'); el.style.setProperty('--my', '0px'); }),
    ]);
    return () => { off.forEach(f => f()); els.forEach(el => { el.classList.remove('fx-mag', 'live'); el.style.removeProperty('--mx'); el.style.removeProperty('--my'); }); };
  }

  /* ------------------------------------------------------------ 3D tilt */
  function tilt(c) {
    if (reduce) return;
    root.classList.add('fx-tilt');
    const inner = $('.stack-in'), offs = [];
    if (inner) {
      const hero = $('.hero');
      offs.push(on(hero, 'pointermove', e => { const r = hero.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width - .5, ny = (e.clientY - r.top) / r.height - .5;
        inner.style.setProperty('--ry', nx * c.max * 1.6 + 'deg'); inner.style.setProperty('--rx', -ny * c.max + 'deg'); }));
      offs.push(on(hero, 'pointerleave', () => { inner.style.setProperty('--ry', '0deg'); inner.style.setProperty('--rx', '0deg'); }));
    }
    if (fine) for (const ph of $$('.card .phone')) {
      offs.push(on(ph, 'pointermove', e => { const r = ph.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width, ny = (e.clientY - r.top) / r.height;
        ph.style.setProperty('--ry', (nx - .5) * c.max * 2 + 'deg'); ph.style.setProperty('--rx', -(ny - .5) * c.max * 2 + 'deg');
        ph.style.setProperty('--gx', nx * 100 + '%'); ph.style.setProperty('--gy', ny * 100 + '%'); }));
      offs.push(on(ph, 'pointerleave', () => { ph.style.setProperty('--ry', '0deg'); ph.style.setProperty('--rx', '0deg'); }));
    }
    return () => { offs.forEach(f => f()); root.classList.remove('fx-tilt'); inner?.style.removeProperty('--rx'); inner?.style.removeProperty('--ry'); };
  }

  /* ------------------------------------------------------------ text helpers */
  const saved = new Map();
  const keep = el => { if (!saved.has(el)) saved.set(el, el.innerHTML); };
  const restore = els => els.forEach(el => { if (saved.has(el)) { el.innerHTML = saved.get(el); saved.delete(el); } });

  /* ------------------------------------------------------------ scroll reveal */
  let revealIO = null;
  function reveal(c) {
    if (reduce) return;
    root.dataset.fxReveal = c.style;
    root.style.setProperty('--fx-rd', c.duration + 's');
    const groups = [['section h2'], ['.lead:not(.hero .lead)'], ['.card'], ['.steps li'], ['.facts > div'], ['.ticks li'], ['.fx-term'], ['#contact .row > *']];
    const els = [];
    for (const [sel] of groups) $$(sel).forEach((el, i) => { el.classList.add('fx-r'); el.style.setProperty('--fx-delay', (i * c.stagger).toFixed(2) + 's'); els.push(el); });
    revealIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); revealIO.unobserve(e.target); e.target.dispatchEvent(new Event('fx:in')); } }),
      { rootMargin: '0px 0px -8% 0px', threshold: .12 });
    els.forEach(el => revealIO.observe(el));
    return () => { revealIO.disconnect(); revealIO = null; delete root.dataset.fxReveal;
      els.forEach(el => { el.classList.remove('fx-r', 'in'); el.style.removeProperty('--fx-delay'); }); };
  }
  // run fn when el enters the viewport (once)
  const whenSeen = (el, fn) => { const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { io.disconnect(); fn(); } }, { threshold: .3 }); io.observe(el); return () => io.disconnect(); };

  /* ------------------------------------------------------------ kinetic type */
  function type(c) {
    const offs = [], touched = [];
    if (c.h1 !== 'none' && !reduce) {
      const h1 = $('h1'); keep(h1); touched.push(h1);
      for (const sp of $$('[lang]', h1)) {
        let i = 0;
        sp.innerHTML = sp.textContent.split(' ').map(w => `<span class="fx-w">${[...w].map(ch => `<span class="fx-c" style="--i:${i++}">${ch.replace(/[<&]/g, '')}</span>`).join('')}</span>`).join(' ');
      }
      if (c.h1 === 'wave') offs.push(on(h1, 'pointerover', e => { const ch = e.target.closest('.fx-c'); if (!ch || ch.classList.contains('jump')) return;
        ch.style.animationDelay = '0s'; ch.classList.add('jump'); ch.addEventListener('animationend', () => ch.classList.remove('jump'), { once: true }); }));
    }
    if (c.scramble && !reduce) {
      const glyphs = '!<>-_\\/[]{}—=+*^?#01ABCDEFX';
      for (const h2 of $$('section h2')) {
        keep(h2); touched.push(h2);
        offs.push(whenSeen(h2, () => {
          for (const sp of $$('[lang]', h2).concat($$('[lang]', h2).length ? [] : [h2])) {
            const final = sp.textContent; let f = 0; const total = 26;
            const step = () => {
              f++; sp.textContent = [...final].map((ch, i) => ch === ' ' || i < (f / total) * final.length ? ch : glyphs[Math.random() * glyphs.length | 0]).join('');
              if (f < total) requestAnimationFrame(step); else sp.textContent = final;
            };
            step();
          }
        }));
      }
    }
    return () => { offs.forEach(f => f()); restore(touched); };
  }

  /* ------------------------------------------------------------ marquee */
  function marquee(c) {
    const m = $('.fx-marquee'); if (!m) return;
    m.hidden = false;
    m.style.setProperty('--fx-mbg', c.bg); m.style.setProperty('--fx-mink', c.ink);
    m.style.setProperty('--fx-ms', c.speed + 's'); m.style.setProperty('--fx-ma', c.angle + 'deg');
    const txt = String(c.text).replace(/[<&]/g, '');
    const half = Array.from({ length: 4 }, () => `<span>${txt}</span>`).join('');
    $('.fx-track', m).innerHTML = half + half;
    return () => { m.hidden = true; };
  }

  /* ------------------------------------------------------------ terminal */
  function terminal(c) {
    const box = $('.fx-term'); if (!box) return;
    box.hidden = false;
    const pre = $('pre', box); let lines = [];
    try { lines = JSON.parse(box.dataset.lines || '[]'); } catch (e) { }
    const esc = s => s.replace(/[<&]/g, ch => ch === '<' ? '&lt;' : '&amp;');
    let dead = false, timer = 0;
    const wait = ms => new Promise(r => { timer = setTimeout(r, ms / c.speed); });
    const render = (done, cur) => { pre.innerHTML = done.join('\n') + (cur != null ? '\n' + cur : '') + '<span class="caret"></span>'; pre.scrollTop = pre.scrollHeight; };
    async function play() {
      do {
        const done = [];
        for (const l of lines) {
          if (dead) return;
          if (l.c != null) {
            if (reduce) { done.push(`<span class="p">$</span> ${esc(l.c)}`); continue; }
            for (let i = 0; i <= l.c.length; i++) { if (dead) return; render(done, `<span class="p">$</span> ${esc(l.c.slice(0, i))}`); await wait(28 + Math.random() * 40); }
            done.push(`<span class="p">$</span> ${esc(l.c)}`); await wait(260);
          } else {
            done.push(l.k ? `<span class="${l.k}">${esc(l.o)}</span>` : esc(l.o)); render(done); if (!reduce) await wait(70);
          }
        }
        render(done);
        if (c.loop) await wait(3500);
      } while (c.loop && !dead);
    }
    render([]);
    const stop = whenSeen(box, play);
    return () => { dead = true; clearTimeout(timer); stop(); box.hidden = true; pre.textContent = ''; };
  }

  /* ------------------------------------------------------------ counters */
  function counters() {
    if (reduce) return;
    const els = $$('.facts strong'), offs = [];
    els.forEach(el => { keep(el); offs.push(whenSeen(el, () => {
      const nodes = []; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); while (w.nextNode()) nodes.push(w.currentNode);
      for (const n of nodes) {
        const src = n.nodeValue; if (!/\d/.test(src)) continue;
        const t0 = performance.now(), dur = 1400;
        const step = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 4);
          n.nodeValue = src.replace(/\d+/g, d => Math.round(+d * e)); if (k < 1) requestAnimationFrame(step); };
        requestAnimationFrame(step);
      }
    })); });
    return () => { offs.forEach(f => f()); restore(els); };
  }

  /* ------------------------------------------------------------ perf HUD */
  function hud() {
    const el = document.createElement('div'); el.className = 'fx-hud';
    el.innerHTML = '<div>FPS <b>--</b> · <span>--</span> ms</div><canvas width="300" height="56"></canvas><small></small>';
    document.body.append(el);
    const [fpsEl, msEl] = [$('b', el), $('span', el)], small = $('small', el), cv = $('canvas', el), g = cv.getContext('2d');
    const kb = Math.round(performance.getEntriesByType('resource').concat(performance.getEntriesByType('navigation'))
      .reduce((s, r) => s + (r.transferSize || r.encodedBodySize || 0), 0) / 1024);
    const gl2 = !!document.createElement('canvas').getContext('webgl2');
    small.textContent = `${kb ? kb + ' KB loaded · ' : ''}${gl2 ? 'WebGL2' : 'WebGL'} · 0 deps · \` to hide`;
    const hist = []; let last = performance.now(), acc = 0, frames = 0, raf;
    const loop = now => {
      const dt = now - last; last = now; acc += dt; frames++;
      hist.push(dt); if (hist.length > 75) hist.shift();
      if (acc > 500) { fpsEl.textContent = Math.round(frames * 1000 / acc); msEl.textContent = (acc / frames).toFixed(1); acc = 0; frames = 0;
        g.clearRect(0, 0, 300, 56); g.fillStyle = '#5ee08a';
        hist.forEach((d, i) => { const h = Math.min(56, d / 33 * 56); g.globalAlpha = d > 20 ? 1 : .55; g.fillStyle = d > 20 ? '#ffb12e' : '#5ee08a'; g.fillRect(i * 4, 56 - h, 3, h); }); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const off = on(document, 'keydown', e => { if (e.key === '`' || e.key === '²') el.hidden = !el.hidden; });
    return () => { cancelAnimationFrame(raf); off(); el.remove(); };
  }

  /* ------------------------------------------------------------ scroll progress */
  function progress(c) {
    const el = document.createElement('div'); el.className = 'fx-progress'; el.style.setProperty('--fx-pc', c.color);
    document.body.append(el);
    if (CSS.supports('animation-timeline: scroll()')) { el.classList.add('css'); return () => el.remove(); }
    const upd = () => el.style.setProperty('--fx-p', scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight));
    upd(); const off = on(window, 'scroll', upd, { passive: true });
    return () => { off(); el.remove(); };
  }

  /* ------------------------------------------------------------ Konami */
  function toast(msg) {
    const t = document.createElement('div'); t.className = 'fx-toast'; t.textContent = msg; document.body.append(t);
    requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add('show')));
    setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 600); }, 2600);
  }
  function konami() {
    const code = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']; let i = 0;
    return on(document, 'keydown', e => {
      i = e.key.toLowerCase() === code[i].toLowerCase() ? i + 1 : (e.key === code[0] ? 1 : 0);
      if (i < code.length) return;
      i = 0;
      const cheat = root.classList.toggle('fx-cheat');
      toast(cheat ? 'CHEAT MODE ON  ✦  +99 LIVES' : 'CHEAT MODE OFF');
      const cols = ['#ffd23f', '#ff4d5e', '#4dd2ff', '#5ee08a', '#b07cff'];
      for (let k = 0; k < 6; k++) setTimeout(() => emit(innerWidth * (k + .5) / 6, -10, 30, cols, { angle: Math.PI / 2, spread: 1.2, speed: 9, decay: .008, gravity: .12, size: 9, rect: true }), k * 90);
    });
  }

  /* ------------------------------------------------------------ apply */
  const MODS = { shader, grain, cursor, sparks, magnetic, tilt, reveal, type, marquee, terminal, counters, hud, progress, konami };
  let cleanups = [];
  function apply(cfg) {
    cleanups.reverse().forEach(f => { try { f(); } catch (e) { console.warn(e); } });
    cleanups = [];
    cfg = cfg || {};
    // order matters: text splitting before reveal so reveal sees the final DOM
    for (const k of ['shader', 'grain', 'cursor', 'sparks', 'magnetic', 'tilt', 'type', 'marquee', 'terminal', 'reveal', 'counters', 'hud', 'progress', 'konami']) {
      const c = cfg[k]; if (!c || c.on === false) continue;
      try { const f = MODS[k](c); if (typeof f === 'function') cleanups.push(f); } catch (e) { console.warn('fx', k, e); }
    }
  }
  window.FX = { apply, emit };
  const start = () => apply(window.FX_CFG);
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : start();
})();
