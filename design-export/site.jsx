const { useState, useEffect, useRef } = React;

// ─── TWEAK DEFAULTS ──────────────────────────────────────────────────────────
const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "accentColor": "#D97757",
  "theme": "light",
  "showFilmBorder": true,
  "nameSize": 72
} /*EDITMODE-END*/;

// ─── CURSOR BLINK ─────────────────────────────────────────────────────────────
function BlinkingCursor() {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const t = setInterval(() => setVisible((v) => !v), 530);
    return () => clearInterval(t);
  }, []);
  return (
    <span style={{
      display: 'inline-block', width: '3px', height: '0.75em',
      background: 'var(--accent)', verticalAlign: 'middle', marginLeft: '4px',
      opacity: visible ? 1 : 0, transition: 'opacity 0.05s'
    }} />);

}

// ─── CRUMPLE CANVAS ─────────────────────────────────────────────────────────
function CrumpleCanvas({ src, width, height, progress, style }) {
  const canvasRef = useRef(null);
  const imgRef = useRef(null);

  const seeds = useRef(
    Array.from({ length: 20 }, (_, i) => ({
      offsetX: Math.sin(i * 7.3 + 1.1) * 0.5 + 0.5,
      offsetY: Math.sin(i * 3.7 + 2.4) * 0.5 + 0.5,
      freq1: 2 + Math.abs(Math.sin(i * 1.7)) * 6,
      freq2: 1.5 + Math.abs(Math.cos(i * 2.3)) * 5,
      amp1: Math.abs(Math.sin(i * 5.1)) * 0.6 + 0.2,
      amp2: Math.abs(Math.cos(i * 4.2)) * 0.5 + 0.2,
      twist: Math.sin(i * 8.1) * 0.5
    }))
  );

  useEffect(() => {
    const img = new Image();
    img.src = src;
    img.onload = () => {imgRef.current = img;draw();};
  }, [src]);

  useEffect(() => {draw();}, [progress, width, height]);

  const draw = () => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    if (progress <= 0) {
      ctx.drawImage(img, 0, 0, W, H);
      return;
    }

    const frameCount = 14;
    const frame = Math.floor(progress * frameCount);
    const s = seeds.current[frame % seeds.current.length];
    const p = progress;

    const gridX = Math.max(4, Math.round(18 * (1 - p * 0.6)));
    const gridY = Math.max(4, Math.round(22 * (1 - p * 0.6)));
    const cellW = W / gridX;
    const cellH = H / gridY;

    for (let gy = 0; gy < gridY; gy++) {
      for (let gx = 0; gx < gridX; gx++) {
        const nx = gx / gridX;
        const ny = gy / gridY;

        const fold1 = Math.sin(nx * s.freq1 * Math.PI + s.offsetX * Math.PI * 2 + frame * 0.8) * p * s.amp1;
        const fold2 = Math.cos(ny * s.freq2 * Math.PI + s.offsetY * Math.PI * 2 + frame * 0.6) * p * s.amp2;
        const twist = Math.sin((nx + ny) * 4 + frame * 0.4) * p * s.twist * 0.5;

        const dx = (fold1 + twist) * cellW * 2.5;
        const dy = (fold2 + twist) * cellH * 2.5;

        const srcX = gx / gridX * img.width;
        const srcY = gy / gridY * img.height;
        const srcW = img.width / gridX;
        const srcH = img.height / gridY;

        const dstX = gx * cellW + dx;
        const dstY = gy * cellH + dy;
        const dstW = cellW + Math.abs(dx) * 0.2;
        const dstH = cellH + Math.abs(dy) * 0.2;

        ctx.save();
        ctx.globalAlpha = 1 - Math.min(0.85, p * Math.abs(fold1 + fold2) * 1.8);
        ctx.drawImage(img, srcX, srcY, srcW, srcH, dstX, dstY, dstW, dstH);
        ctx.restore();

        if (p > 0.2 && Math.abs(fold1 + fold2) > 0.3) {
          ctx.save();
          ctx.fillStyle = `oklch(0% 0 0 / ${Math.min(0.6, p * Math.abs(fold1 + fold2) * 0.9)})`;
          ctx.fillRect(dstX, dstY, dstW * 0.5, dstH);
          ctx.restore();
        }
      }
    }

    ctx.fillStyle = `oklch(0% 0 0 / ${p * 0.4})`;
    ctx.fillRect(0, 0, W, H);
  };

  return <canvas ref={canvasRef} width={width} height={height} style={{ display: 'block', ...style }} />;
}

// ─── DRAGGABLE PHOTO ─────────────────────────────────────────────────────────
function DraggablePhoto({ onThrow, filmBorder }) {
  const { content, editing } = useEdit();
  const photo = content.home.photo;
  const ref = useRef(null);
  const dragState = useRef(null);
  const animRef = useRef(null);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [rot, setRot] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [thrown, setThrown] = useState(false);
  const [crumple, setCrumple] = useState('idle');
  const [crumpleProgress, setCrumpleProgress] = useState(0);
  const [imgSize, setImgSize] = useState({ w: 320, h: 480 });

  const onImgLoad = (e) => {
    const maxH = Math.min(520, window.innerHeight * 0.55);
    const ratio = e.target.naturalWidth / e.target.naturalHeight;
    setImgSize({ w: Math.round(maxH * ratio), h: maxH });
  };

  const animateCrumple = () => {
    const totalFrames = 10;
    const frameInterval = 90;
    let frame = 0;
    const step = () => {
      frame++;
      const t = frame / totalFrames;
      setCrumpleProgress(t * t * (3 - 2 * t));
      if (frame < totalFrames) {
        animRef.current = setTimeout(step, frameInterval);
      } else {
        setCrumpleProgress(1);
        setCrumple('crumpled');
      }
    };
    animRef.current = setTimeout(step, frameInterval);
  };

  useEffect(() => () => {if (animRef.current) clearTimeout(animRef.current);}, []);

  const handleClick = () => {
    if (editing || crumple !== 'idle') return;
    setCrumple('crumpling');
    animateCrumple();
  };

  const onPointerDown = (e) => {
    if (editing || crumple !== 'crumpled') return;
    e.preventDefault();
    setDragging(true);
    dragState.current = {
      startX: e.clientX - pos.x, startY: e.clientY - pos.y,
      originX: e.clientX, originY: e.clientY,
      samples: [{ x: e.clientX, y: e.clientY, t: performance.now() }]
    };
    try { ref.current.setPointerCapture(e.pointerId); } catch (_) {}
  };

  const onPointerMove = (e) => {
    if (!dragState.current) return;
    const ds = dragState.current;
    const now = performance.now();
    ds.samples.push({ x: e.clientX, y: e.clientY, t: now });
    while (ds.samples.length > 2 && now - ds.samples[0].t > 120) ds.samples.shift();
    const first = ds.samples[0];
    const dt = Math.max(now - first.t, 1);
    const vx = (e.clientX - first.x) / dt * 16;
    setPos({ x: e.clientX - ds.startX, y: e.clientY - ds.startY });
    setRot(Math.max(-30, Math.min(30, vx * 1.2)));
  };

  const throwAway = (velX, velY) => {
    setThrown(true);
    const dir = velX >= 0 ? 1 : -1;
    const mag = Math.max(Math.hypot(velX, velY), 12);
    const nx = Math.hypot(velX, velY) > 0.5 ? velX / Math.hypot(velX, velY) : dir;
    const ny = Math.hypot(velX, velY) > 0.5 ? velY / Math.hypot(velX, velY) : -0.3;
    setPos({ x: nx * mag * 90, y: ny * mag * 50 });
    setRot(dir * 50);
    setTimeout(() => onThrow(), 450);
  };

  const onPointerUp = (e) => {
    const ds = dragState.current;
    if (!ds) return;
    setDragging(false);
    dragState.current = null;
    const now = performance.now();
    const recent = ds.samples.filter((s) => now - s.t < 150);
    const a = recent[0] || ds.samples[ds.samples.length - 1];
    const dt = Math.max(now - a.t, 16);
    const velX = (e.clientX - a.x) / dt * 16;
    const velY = (e.clientY - a.y) / dt * 16;
    const speed = Math.hypot(velX, velY);
    const dist = Math.hypot(e.clientX - ds.originX, e.clientY - ds.originY);
    // throw on a flick, a long drag, or a simple click on the crumpled ball
    if (speed > 3 || dist > 120 || dist < 6) {
      throwAway(velX, velY);
    } else {
      setPos({ x: 0, y: 0 });
      setRot(0);
    }
  };

  const isCrumpled = crumple === 'crumpled';
  const isCrumpling = crumple === 'crumpling';
  const scaleDown = 1 - crumpleProgress * 0.42;

  return (
    <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px' }}>
      <div
        ref={ref}
        onClick={!isCrumpled && !isCrumpling ? handleClick : undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerCancel={onPointerUp}
        onLostPointerCapture={(e) => dragState.current && onPointerUp(e)}
        onPointerUp={onPointerUp}
        style={{
          position: 'relative',
          transform: `translate(${pos.x}px, ${pos.y}px) rotate(${rot + (dragging ? 0 : isCrumpled ? 3 : -2)}deg) scale(${scaleDown})`,
          transition: dragging || thrown || isCrumpling ? 'none' : 'transform 0.5s cubic-bezier(0.34,1.56,0.64,1)',
          cursor: editing ? 'default' : isCrumpled ? dragging ? 'grabbing' : 'grab' : isCrumpling ? 'default' : 'pointer',
          userSelect: 'none', touchAction: 'none',
          opacity: thrown ? 0 : 1, transformOrigin: 'center center'
        }}>

        {filmBorder && crumpleProgress < 0.5 &&
        <div style={{
          position: 'absolute', inset: '-16px -8px',
          background: 'oklch(15% 0 0)', borderRadius: '2px', zIndex: 0,
          boxShadow: '0 8px 40px oklch(0% 0 0 / 0.5)',
          opacity: 1 - crumpleProgress * 2
        }}>
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) =>
          <div key={`t${i}`} style={{
            position: 'absolute', top: '4px', left: `calc(${i * 12.5}% + 6px)`,
            width: '10px', height: '7px', borderRadius: '2px', background: 'oklch(18% 0 0)'
          }} />
          )}
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) =>
          <div key={`b${i}`} style={{
            position: 'absolute', bottom: '4px', left: `calc(${i * 12.5}% + 6px)`,
            width: '10px', height: '7px', borderRadius: '2px', background: 'oklch(18% 0 0)'
          }} />
          )}
          </div>
        }

        {crumple !== 'idle' ?
        <CrumpleCanvas
          src={photo}
          width={imgSize.w}
          height={imgSize.h}
          progress={crumpleProgress}
          style={{ position: 'relative', zIndex: 1 }} /> :


        <EditableImg
          path="home.photo"
          alt={content.home.nameFirst}
          draggable={false}
          onLoad={onImgLoad}
          wrapStyle={{ position: 'relative', zIndex: 1 }}
          style={{
            position: 'relative', zIndex: 1, display: 'block',
            width: 'auto', maxWidth: '100%',
            height: 'min(520px, 50vw, 62vh)',
            objectFit: 'contain', filter: 'contrast(1.03)'
          }} />

        }

        {filmBorder && crumpleProgress < 0.5 &&
        <div style={{
          position: 'absolute', bottom: '18px', right: '12px', zIndex: 2,
          fontFamily: 'var(--mono)', fontSize: '9px', letterSpacing: '0.15em',
          color: 'oklch(65% 0.08 80)', userSelect: 'none',
          opacity: 1 - crumpleProgress * 3
        }}>26 ▶ YJ</div>
        }
      </div>

      {!isCrumpled &&
      <div style={{
        fontFamily: 'var(--mono)', letterSpacing: '0.18em', textTransform: 'uppercase',
        transition: 'color 0.4s', display: 'flex', alignItems: 'center', gap: '8px',
        minHeight: '20px', fontSize: '13px', color: 'var(--ink)'
      }}>
          {crumple === 'idle' && <><span style={{ fontSize: '14px' }}>✦</span> <T path="home.hint" /></>}
          {isCrumpling && <><span style={{ fontSize: '14px', display: 'inline-block', animation: 'spin 0.4s steps(6) infinite' }}>◌</span> {content.home.hintCrumpling}</>}
        </div>
      }
      {isCrumpled &&
      <div style={{
        fontFamily: 'var(--serif)', fontSize: '36px', fontWeight: 700,
        letterSpacing: '-0.04em', color: 'var(--accent)', textAlign: 'center',
        lineHeight: 1, display: 'flex', alignItems: 'center', gap: '14px',
        animation: 'pulseScale 1.4s ease-in-out infinite'
      }}>
          <span style={{ fontSize: '34px' }}>↔</span>
          {content.home.hintThrow}
        </div>
      }

      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes pulseScale { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.05); } }
      `}</style>
    </div>);

}

// ─── HOMEPAGE ────────────────────────────────────────────────────────────────
function HomePage({ onEnter, tweaks }) {
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setLoaded(true), 80);
    return () => clearTimeout(t);
  }, []);

  return (
    <div style={{
      width: '100vw', height: '100vh',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      opacity: loaded ? 1 : 0, transition: 'opacity 0.7s ease'
    }}>
      <div style={{
        display: 'grid', gridTemplateColumns: '1fr 1fr',
        width: '100%', height: '100%', maxWidth: '1400px', margin: '0 auto'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '60px' }}>
          <DraggablePhoto onThrow={onEnter} filmBorder={tweaks.showFilmBorder} />
        </div>

        <div style={{
          display: 'flex', flexDirection: 'column',
          justifyContent: 'center', padding: '60px 60px 60px 20px'
        }}>
          <h1 style={{
            fontFamily: 'var(--serif)', fontSize: `${tweaks.nameSize}px`,
            lineHeight: 1, color: 'var(--ink)', fontWeight: 700,
            letterSpacing: '-0.05em', marginBottom: '20px'
          }}>
            <T path="home.nameFirst" style={{ color: 'var(--accent)', display: 'block' }} />
            <span style={{ fontStyle: 'italic', display: 'flex', alignItems: 'center' }}>
              <T path="home.nameLast" />
              <BlinkingCursor />
            </span>
          </h1>

          <div style={{ width: '40px', height: '2px', background: 'var(--accent)', borderRadius: '1px', marginBottom: '20px' }} />

          <T path="home.line1" style={{
            fontFamily: 'var(--mono)', fontSize: '13px',
            color: 'var(--ink-mid)', letterSpacing: '0.05em', marginBottom: '6px'
          }} />
          <T path="home.line2" style={{
            fontFamily: 'var(--mono)', fontSize: '13px',
            color: 'var(--ink-light)', marginBottom: '6px'
          }} />
          <T path="home.location" style={{
            fontFamily: 'var(--mono)', fontSize: '11px', letterSpacing: '0.2em',
            color: 'var(--ink-light)', textTransform: 'uppercase', marginTop: '10px'
          }} />
        </div>
      </div>
    </div>);

}

// ─── NAV ──────────────────────────────────────────────────────────────────────
function Nav({ onBack, active, setActive, links }) {
  const { content } = useEdit();
  return (
    <nav style={{
      position: 'fixed', top: 0, left: 0, right: 0,
      height: '56px', display: 'flex', alignItems: 'center',
      justifyContent: 'space-between', padding: '0 48px',
      background: 'var(--bg)', borderBottom: '1px solid var(--line)', zIndex: 100
    }}>
      <button onClick={onBack} style={{
        background: 'none', border: 'none', cursor: 'pointer',
        fontFamily: 'var(--serif)', fontSize: '15px', fontWeight: 700,
        color: 'var(--ink)', letterSpacing: '-0.03em',
        display: 'flex', alignItems: 'center', gap: '8px', padding: 0
      }}>
        <span style={{ fontSize: '13px', fontFamily: 'var(--mono)' }}>←</span>
        {content.home.nameFirst} {content.home.nameLast}
      </button>
      <div style={{ display: 'flex', gap: '32px', alignItems: 'center' }}>
        {links.map((l) =>
        <button key={l} onClick={() => setActive(l)} style={{
          background: 'none', border: 'none', cursor: 'pointer',
          fontFamily: 'var(--mono)', fontSize: '11px',
          letterSpacing: '0.15em', textTransform: 'uppercase',
          color: active === l ? 'var(--accent)' : 'var(--ink-light)',
          padding: '4px 0',
          borderBottom: active === l ? '1.5px solid var(--accent)' : '1.5px solid transparent',
          transition: 'color 0.2s, border-color 0.2s'
        }}>{l}</button>
        )}
      </div>
    </nav>);

}

// ─── SECTION WRAPPER ──────────────────────────────────────────────────────────
function Section({ id, children, style }) {
  return (
    <section id={id} style={{ padding: '80px 0', borderBottom: '1px solid var(--line)', ...style }}>
      {children}
    </section>);

}

function SectionLabel({ path, index, count }) {
  const { editing, listMove } = useEdit();
  return (
    <div style={{
      letterSpacing: '-0.04em', fontWeight: 700, marginBottom: '40px',
      display: 'flex', alignItems: 'center', gap: '16px',
      color: 'var(--ink)', fontFamily: 'var(--serif)', fontSize: '32px'
    }}>
      <T path={path} style={{ display: 'inline-block' }} />
      {editing &&
      <span style={{ display: 'flex', gap: '4px' }}>
          <EkIconBtn title="Move section up" onClick={() => listMove('sections', index, index - 1)} style={{ opacity: index === 0 ? 0.3 : 1 }}>↑</EkIconBtn>
          <EkIconBtn title="Move section down" onClick={() => listMove('sections', index, index + 1)} style={{ opacity: index === count - 1 ? 0.3 : 1 }}>↓</EkIconBtn>
        </span>
      }
      <div style={{ flex: 1, height: '1px', background: 'var(--line)' }} />
    </div>);

}

// ─── RESEARCH BOARD ───────────────────────────────────────────────────────────
function ResearchBoard() {
  const { content, editing, listAdd } = useEdit();
  const projects = content.projects;
  const indexed = projects.map((p, i) => ({ p, i }));
  return (
    <>
      <T path="research.hint" style={{
        fontFamily: 'var(--mono)', letterSpacing: '0.08em',
        color: 'var(--ink-light)', marginTop: '-28px', marginBottom: '32px', fontSize: '15px'
      }} />
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
        gap: '40px 32px', paddingTop: '12px', alignItems: 'start'
      }}>
        {indexed.map(({ p, i }) =>
        <StickyNote key={i} project={p} absIndex={i} rotation={NOTE_ROTATIONS[i % NOTE_ROTATIONS.length]} />
        )}
        {editing &&
        <div style={{ minHeight: '200px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <EkAddBtn onClick={() => listAdd('projects', newNote())}>+ add note</EkAddBtn>
          </div>
        }
      </div>
    </>);

}

// ─── PRESS ────────────────────────────────────────────────────────────────────
function PressList() {
  const { content, editing, update, listAdd, listRemove } = useEdit();
  const items = content.press.items || [];

  if (items.length === 0 && !editing) {
    return (
      <div style={{
        fontFamily: 'var(--mono)', fontSize: '12px', color: 'var(--ink-light)',
        letterSpacing: '0.1em', border: '1px dashed var(--line)',
        padding: '40px', textAlign: 'center', borderRadius: '2px'
      }}>{content.press.empty}</div>);

  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', alignItems: 'flex-start' }}>
      {items.map((it, i) =>
      <div key={i} style={{
        display: 'flex', gap: '18px', alignItems: 'baseline', width: '100%',
        padding: '16px 18px', border: '1px solid var(--line)', borderRadius: '2px'
      }}>
          <T path={`press.items.${i}.date`} style={{
          fontFamily: 'var(--mono)', fontSize: '10px', letterSpacing: '0.15em',
          color: 'var(--ink-light)', textTransform: 'uppercase', minWidth: '80px'
        }} />
          <div style={{ flex: 1 }}>
            <T path={`press.items.${i}.title`} style={{
            fontFamily: 'var(--mono)', fontWeight: 700, fontSize: '16px', letterSpacing: '-0.02em', color: 'var(--ink)', lineHeight: 1.35
          }} />
            <T path={`press.items.${i}.outlet`} style={{
            fontFamily: 'var(--mono)', fontSize: '11px', color: 'var(--ink-mid)',
            letterSpacing: '0.08em', marginTop: '4px'
          }} />
          </div>
          {editing ?
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
              <button onClick={() => {
            const p = prompt('Link URL', it.url || '');
            if (p != null) update(`press.items.${i}.url`, p.trim());
          }} style={ekBtn}>url</button>
              <EkIconBtn title="Delete" onClick={() => listRemove('press.items', i)}>×</EkIconBtn>
            </div> :
        it.url ?
        <a href={it.url} target="_blank" rel="noopener noreferrer" style={{
          fontFamily: 'var(--mono)', fontSize: '10px', color: 'var(--accent)',
          letterSpacing: '0.1em', textTransform: 'uppercase', textDecoration: 'none'
        }}>↗ read</a> : null
        }
        </div>
      )}
      {editing &&
      <EkAddBtn onClick={() => listAdd('press.items', { date: '2026', title: 'Headline', outlet: 'Outlet name', url: '' })}>+ add press item</EkAddBtn>
      }
    </div>);

}

// ─── ABOUT ────────────────────────────────────────────────────────────────────
function AboutBlock() {
  const { content, editing, listAdd, listRemove } = useEdit();
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '40px', alignItems: 'start' }}>
      <EditableImg
        path="about.photo"
        alt="Portrait"
        style={{ width: '100%', objectFit: 'contain', filter: 'contrast(1.03)', borderRadius: '1px', display: 'block' }} />

      <div>
        <T path="about.heading" as="h2" style={{
          fontFamily: 'var(--serif)', fontSize: '30px', fontWeight: 700, letterSpacing: '-0.04em',
          lineHeight: 1.15, marginBottom: '24px', color: 'var(--ink)'
        }} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', alignItems: 'flex-start' }}>
          {(content.about.paragraphs || []).map((_, i) =>
          <div key={i} style={{ display: 'flex', gap: '10px', width: '100%', alignItems: 'flex-start' }}>
              <T path={`about.paragraphs.${i}`} as="p" multiline style={{
              fontFamily: 'var(--mono)', fontSize: '14px', lineHeight: 1.8,
              color: 'var(--ink-mid)', flex: 1
            }} />
              {editing && <EkIconBtn title="Delete paragraph" onClick={() => listRemove('about.paragraphs', i)}>×</EkIconBtn>}
            </div>
          )}
          {editing && <EkAddBtn onClick={() => listAdd('about.paragraphs', 'New paragraph.')}>+ add paragraph</EkAddBtn>}
        </div>
      </div>
    </div>);

}

// ─── CONTACT ──────────────────────────────────────────────────────────────────
function ContactBlock() {
  const { content, editing, update, listAdd, listRemove } = useEdit();
  const c = content.contact;
  const boxStyle = {
    display: 'inline-flex', alignItems: 'center', gap: '16px',
    textDecoration: 'none', fontFamily: 'var(--mono)', fontSize: '14px',
    color: 'var(--ink)', padding: '16px 20px',
    border: '1px solid var(--line)', borderRadius: '2px',
    width: 'fit-content', transition: 'border-color 0.2s, color 0.2s'
  };
  const hoverIn = (e) => {e.currentTarget.style.borderColor = 'var(--accent)';e.currentTarget.style.color = 'var(--accent)';};
  const hoverOut = (e) => {e.currentTarget.style.borderColor = 'var(--line)';e.currentTarget.style.color = 'var(--ink)';};

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', alignItems: 'flex-start' }}>
      {editing ?
      <div style={boxStyle}>
          <span style={{ fontSize: '16px' }}>✉</span>
          <T path="contact.email" style={{ display: 'inline-block' }} />
        </div> :

      <a href={`mailto:${c.email}`} style={boxStyle} onMouseEnter={hoverIn} onMouseLeave={hoverOut}>
          <span style={{ fontSize: '16px' }}>✉</span>
          {c.email}
        </a>
      }

      {(c.links || []).map((l, i) =>
      <div key={i} style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          {editing ?
        <>
              <div style={boxStyle}>
                <span style={{ fontSize: '13px' }}>↗</span>
                <T path={`contact.links.${i}.label`} style={{ display: 'inline-block' }} />
              </div>
              <button onClick={() => {
            const p = prompt('URL', l.url || '');
            if (p != null) update(`contact.links.${i}.url`, p.trim());
          }} style={ekBtn}>url</button>
              <EkIconBtn title="Delete" onClick={() => listRemove('contact.links', i)}>×</EkIconBtn>
            </> :

        <a href={l.url} target="_blank" rel="noopener noreferrer" style={boxStyle} onMouseEnter={hoverIn} onMouseLeave={hoverOut}>
              <span style={{ fontSize: '13px' }}>↗</span>
              {l.label}
            </a>
        }
        </div>
      )}

      {editing && <EkAddBtn onClick={() => listAdd('contact.links', { label: 'Google Scholar', url: '' })}>+ add link</EkAddBtn>}

      <T path="contact.note" as="p" multiline style={{
        fontFamily: 'var(--sans)', fontSize: '13px', color: 'var(--ink-light)', marginTop: '8px'
      }} />
    </div>);

}

// ─── INNER PAGE ───────────────────────────────────────────────────────────────
function InnerPage({ onBack }) {
  const { content } = useEdit();
  const sections = content.sections;
  const [active, setActive] = useState(sections[0]);
  const containerRef = useRef(null);

  const scrollTo = (id) => {
    setActive(id);
    const el = document.getElementById(id);
    if (el && containerRef.current) {
      containerRef.current.scrollTo({ top: el.offsetTop - 56, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const handler = () => {
      for (const id of sections) {
        const el = document.getElementById(id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= 100 && rect.bottom > 100) {setActive(id);break;}
      }
    };
    container.addEventListener('scroll', handler, { passive: true });
    return () => container.removeEventListener('scroll', handler);
  }, [sections]);

  const body = {
    research: <ResearchBoard />,
    press: <PressList />,
    about: <AboutBlock />,
    contact: <ContactBlock />
  };
  const labelPath = {
    research: 'research.label', press: 'press.label',
    about: 'about.label', contact: 'contact.label'
  };

  return (
    <div style={{ width: '100vw', height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Nav onBack={onBack} active={active} setActive={scrollTo} links={sections} />
      <div ref={containerRef} style={{ flex: 1, overflowY: 'auto', paddingTop: '56px' }}>
        <div style={{ maxWidth: '1080px', margin: '0 auto', padding: '0 40px 120px' }}>
          {sections.map((id, i) =>
          <Section key={id} id={id} style={i === sections.length - 1 ? { borderBottom: 'none' } : undefined}>
              <SectionLabel path={labelPath[id]} index={i} count={sections.length} />
              {body[id]}
            </Section>
          )}
        </div>
      </div>
    </div>);

}

// ─── SITE ────────────────────────────────────────────────────────────────────
function Site() {
  const [tweaks, setTweak] = useTweaks(TWEAK_DEFAULTS);
  const { editing } = useEdit();
  const [page, setPage] = useState(() => editing ? 'inner' : 'home');
  const [opacity, setOpacity] = useState(1);

  useEffect(() => {
    document.documentElement.style.setProperty('--accent', tweaks.accentColor);
    document.documentElement.dataset.theme = tweaks.theme;
  }, [tweaks.accentColor, tweaks.theme]);

  const navigate = (to) => {
    setOpacity(0);
    setTimeout(() => {setPage(to);setOpacity(1);}, 380);
  };

  const pageBtn = (id, label) =>
  <button key={id} onClick={() => setPage(id)} style={{
    ...ekBtn,
    background: page === id ? 'oklch(100% 0 0 / 0.18)' : 'oklch(0% 0 0 / 0.5)'
  }}>{label}</button>;


  return (
    <>
      <div style={{ opacity, transition: 'opacity 0.38s ease', width: '100%', height: '100%' }}>
        {page === 'home' && <HomePage onEnter={() => navigate('inner')} tweaks={tweaks} />}
        {page === 'inner' && <InnerPage onBack={() => navigate('home')} />}
      </div>

      <EditBar>
        <span style={{ width: '1px', height: '18px', background: 'oklch(30% 0.01 60)' }} />
        <span style={{ display: 'flex', gap: '4px' }}>
          {pageBtn('home', 'home')}
          {pageBtn('inner', 'sections')}
        </span>
      </EditBar>

      <TweaksPanel>
        <TweakSection label="Colors">
          <TweakColor label="Accent Color" value={tweaks.accentColor} options={['#D97757', '#C15F3C', '#E8A87C']} onChange={(v) => setTweak('accentColor', v)} />
          <TweakRadio label="Theme" value={tweaks.theme} options={['light', 'dark']} onChange={(v) => setTweak('theme', v)} />
        </TweakSection>
        <TweakSection label="Home">
          <TweakToggle label="Film Border" value={tweaks.showFilmBorder} onChange={(v) => setTweak('showFilmBorder', v)} />
          <TweakSlider label="Name Size" min={48} max={120} step={2} value={tweaks.nameSize} onChange={(v) => setTweak('nameSize', v)} />
        </TweakSection>
      </TweaksPanel>
    </>);

}

function App() {
  return (
    <ContentProvider>
      <Site />
    </ContentProvider>);

}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
