/* Optional "watch this page build itself" animation.
   Four cursors draw a box over each block, show its size, then wipe it into view.
   Runs only when a visitor asks for it (or ticked "Play on every visit").
   Content is never made inert; Skip, Escape, Tab or a tap/click finishes at once (scrolling does not). */
window.SiteBuild = (() => {
  const root = document.documentElement;
  const SEL = '.brand,.nav a,.tools,.hero h1,.role,.chips,.cta,.ph,.fig,.figfoot,.start a,h2,.lede,.about p,.facts,.tabs,.panel,.case,.doc,.sub,.pubs li,.prep,.exp>div,.langs,.tl>li,.edu li,.talks li,.foot p,.links,.small';
  const AG = [
    { n: 'Spike', c: '#3ee08f', t: '#0d1222' },
    { n: 'Signal', c: '#ff6b3d', t: '#fff' },
    { n: 'Sensor', c: '#ffd23f', t: '#0d1222' },
    { n: 'Agent', c: '#b18cff', t: '#0d1222' },
  ];
  const SPEED = 1.5, TYPE = 1.8;
  const ease = e => e < .5 ? 2 * e * e : 1 - (-2 * e + 2) ** 2 / 2;
  const out = e => 1 - (1 - e) ** 2;
  const inq = e => e * e;
  const lerp = (a, b, t) => a + (b - a) * t;
  const ctl = document.getElementById('bctl');
  const pauseBtn = document.getElementById('bpause');
  const auto = document.getElementById('bauto');
  let running = false;

  try { auto.checked = localStorage.getItem('build') === 'auto'; } catch (e) {}
  auto.addEventListener('change', () => { try { localStorage.setItem('build', auto.checked ? 'auto' : 'off'); } catch (e) {} });

  function start() {
    if (running) return;
    running = true;
    const els = [...document.querySelectorAll(SEL)].filter(e => {
      const r = e.getBoundingClientRect();
      return r.width > 4 && r.height > 4;
    });
    const B = els.map(el => ({ el, seen: false, taken: false, built: false }));
    const map = new Map(B.map(b => [b.el, b]));
    B.forEach(b => {
      for (let p = b.el.parentElement; p && !b.parent; p = p.parentElement) b.parent = map.get(p);
      const k = [...b.el.childNodes], t = b.el.textContent;
      b.text = k.length && k.every(n => n.nodeType === 3) && t.trim().length && t.length <= 60 ? t : null;
      b.el.style.clipPath = 'inset(0 0 100% 0)';
    });
    root.classList.remove('autobuild');

    const tw = new Set();
    let last = 0, done = false, paused = false, raf = 0;
    const tween = (d, fn = () => {}) => new Promise(res => {
      if (done) { fn(1); res(); return; }
      tw.add({ t: 0, d: Math.max(1, d * 1000), fn, res });
      kick();
    });
    const layer = document.createElement('div');
    layer.setAttribute('aria-hidden', 'true');
    Object.assign(layer.style, { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: '9999', overflow: 'hidden' });
    document.body.appendChild(layer);
    const pt = p => {
      if (!p.b) return p;
      const r = p.b.el.getBoundingClientRect();
      return { x: r.left + p.fx * r.width, y: r.top + p.fy * r.height };
    };
    const agents = AG.map((g, i) => {
      const node = document.createElement('div');
      node.style.cssText = 'position:absolute;left:0;top:0;transform-origin:0 0;will-change:transform';
      node.innerHTML = `<svg width="16" height="20" viewBox="0 0 16 20" style="display:block;filter:drop-shadow(0 1px 1px rgb(0 0 0 / .3))"><path d="M1.5 1.5v15l4-4 3 6.2 2.6-1.2-3-6.1h5.6z" fill="${g.c}" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg><span style="position:absolute;left:14px;top:18px;white-space:nowrap;border-radius:999px;padding:2px 8px;font:600 12px/16px 'Source Sans 3',system-ui,sans-serif;background:${g.c};color:${g.t}"></span>`;
      node.lastChild.textContent = g.n;
      layer.appendChild(node);
      const ang = (i / AG.length) * Math.PI * 2 + .5;
      const off = () => {
        const R = .62 * Math.hypot(innerWidth, innerHeight);
        return { x: innerWidth / 2 + Math.cos(ang) * R, y: innerHeight / 2 + Math.sin(ang) * R };
      };
      const s = off();
      return { g, node, label: node.lastChild, off, from: s, to: s, p: 1, e: ease, sc: 1, id: 0, away: true };
    });
    const cur = a => { const f = pt(a.from), t = pt(a.to), k = a.e(a.p); return { x: lerp(f.x, t.x, k), y: lerp(f.y, t.y, k) }; };
    const move = (a, to, d, e = ease, f) => {
      a.from = cur(a); a.to = to; a.e = e; a.p = 0;
      const id = ++a.id;
      return tween(d, k => { if (a.id === id) a.p = k; if (f) f(k); });
    };
    const boxes = new Set();
    const frame = () => {
      for (const a of agents) {
        const q = cur(a);
        a.node.style.transform = `translate3d(${q.x}px,${q.y}px,0) scale(${a.sc})`;
        a.label.style.transform = q.x > innerWidth - a.label.offsetWidth - 28 ? 'translateX(calc(-100% - 16px))' : '';
      }
      for (const x of boxes) {
        const r = x.b.el.getBoundingClientRect();
        Object.assign(x.node.style, { transform: `translate3d(${r.left}px,${r.top}px,0)`, width: x.e * r.width + 'px', height: x.e * r.height + 'px' });
      }
    };
    /* The loop runs only while the animation is playing, not paused and not finished. */
    const loop = now => {
      const dt = last ? Math.min(now - last, 100) * SPEED : 0;
      last = now;
      for (const t of [...tw]) {
        t.t = Math.min(1, t.t + dt / t.d);
        t.fn(t.t);
        if (t.t >= 1) { tw.delete(t); t.res(); }
      }
      frame();
      /* Idle (nothing moving): stop the loop until the next tween or a scroll. */
      raf = done || paused || !tw.size ? 0 : requestAnimationFrame(loop);
    };
    function kick() { if (!raf && !done && !paused) { last = 0; raf = requestAnimationFrame(loop); } }
    const onScroll = () => { if (!raf) frame(); };
    addEventListener('scroll', onScroll, { passive: true });

    let waiters = [];
    const notify = () => { const w = waiters; waiters = []; w.forEach(f => f()); };
    const io = new IntersectionObserver(es => {
      es.forEach(e => { if (e.isIntersecting) { map.get(e.target).seen = true; io.unobserve(e.target); } });
      notify();
    }, { rootMargin: '0px 0px -10% 0px' });
    B.forEach(b => io.observe(b.el));

    const next = async a => {
      for (;;) {
        const b = B.find(b => !b.taken && b.seen && (!b.parent || b.parent.built));
        if (b) { b.taken = true; return b; }
        if (B.every(b => b.taken)) return null;
        const idle = setTimeout(() => { a.away = true; move(a, a.off(), .9, inq); }, 900);
        await new Promise(r => waiters.push(r));
        clearTimeout(idle);
      }
    };
    const reveal = async b => {
      const el = b.el;
      if (!b.text) {
        await tween(.45, k => { const o = out(k); el.style.clipPath = `inset(-40px -40px calc(${(1 - o) * 100}% - ${40 * o}px) -40px)`; });
      } else {
        const txt = b.text, typed = document.createTextNode(''), rest = document.createElement('span'), w = document.createElement('span');
        rest.style.color = 'transparent';
        w.append(typed, rest);
        el.replaceChildren(w);
        el.style.clipPath = '';
        b.restore = () => { el.textContent = txt; };
        await tween(Math.min(1.2, .15 + .03 * txt.length) / TYPE, k => {
          const n = Math.round(k * txt.length);
          typed.data = txt.slice(0, n);
          rest.textContent = txt.slice(n);
        });
        el.textContent = txt;
        b.restore = null;
      }
      el.style.clipPath = '';
    };
    const build = async (a, b) => {
      await move(a, { b, fx: 0, fy: 0 }, a.away ? .8 : .55);
      a.away = false; a.sc = .85;
      const node = document.createElement('div'), lab = document.createElement('span');
      node.style.cssText = `position:absolute;left:0;top:0;border:1.5px solid ${a.g.c};background:rgb(128 128 128 / .1);box-sizing:border-box;border-radius:${getComputedStyle(b.el).borderRadius}`;
      lab.style.cssText = `position:absolute;left:50%;top:100%;margin-top:4px;transform:translateX(-50%);white-space:nowrap;border-radius:3px;padding:1px 5px;font:500 11px/15px system-ui,sans-serif;font-variant-numeric:tabular-nums;background:${a.g.c};color:${a.g.t}`;
      node.appendChild(lab);
      layer.appendChild(node);
      const x = { b, e: 0, node };
      boxes.add(x);
      const W = b.el.offsetWidth, H = b.el.offsetHeight, r = b.el.getBoundingClientRect();
      if (r.bottom > innerHeight - 24) { lab.style.top = 'auto'; lab.style.bottom = '4px'; }
      const area = Math.min(1, r.width * r.height / (innerWidth * innerHeight));
      await move(a, { b, fx: 1, fy: 1 }, .4 + .6 * area, ease, k => { x.e = ease(k); lab.textContent = `${Math.round(x.e * W)} × ${Math.round(x.e * H)}`; });
      a.sc = 1;
      await reveal(b);
      b.built = true;
      notify();
      tween(.25, k => node.style.opacity = String(1 - k)).then(() => { boxes.delete(x); node.remove(); });
    };

    const finish = () => {
      if (done) return;
      done = true; paused = false;
      B.forEach(b => { b.seen = true; if (b.restore) b.restore(); b.el.style.clipPath = ''; });
      for (const t of [...tw]) { tw.delete(t); t.fn(1); t.res(); }
      notify();
    };
    const onKey = e => { if (e.key === 'Escape' || e.key === 'Tab') finish(); };
    /* A completed tap or click skips; a swipe to scroll does not (browsers send no click after a scroll). */
    const onPoint = e => { if (!ctl.contains(e.target)) finish(); };
    const onPause = () => {
      paused = !paused;
      pauseBtn.textContent = paused ? 'Resume' : 'Pause';
      if (!paused) kick();
    };
    const onSkip = () => finish();
    addEventListener('keydown', onKey);
    addEventListener('click', onPoint, { capture: true });
    pauseBtn.addEventListener('click', onPause);
    document.getElementById('bskip').addEventListener('click', onSkip);
    pauseBtn.textContent = 'Pause';
    ctl.hidden = false;
    kick();

    Promise.all(agents.map(async (a, i) => {
      await tween(.2 * i);
      for (let b = await next(a); b; b = await next(a)) await build(a, b);
      await move(a, a.off(), .9, inq);
    })).then(() => {
      done = true;
      cancelAnimationFrame(raf);
      io.disconnect();
      layer.remove();
      ctl.hidden = true;
      removeEventListener('keydown', onKey);
      removeEventListener('scroll', onScroll);
      removeEventListener('click', onPoint, { capture: true });
      pauseBtn.removeEventListener('click', onPause);
      document.getElementById('bskip').removeEventListener('click', onSkip);
      B.forEach(b => { b.el.style.clipPath = ''; });
      running = false;
    });
  }
  return { start };
})();
