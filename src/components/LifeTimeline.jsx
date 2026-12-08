// ─── LIFE TIMELINE: year-anchored bullets that expand to show more ──────────
import React, { useRef, useState } from 'react';
import { useEdit, EkIconBtn, EkAddBtn, ekBtn, T } from '../context/EditContext.jsx';
import { isVideoSrc } from './Notes.jsx';

export function newMoment() {
  return { year: String(new Date().getFullYear()), text: 'New moment', detail: '', media: [] };
}

// ─── MEDIA STRIP (photos/videos attached to one moment) ─────────────────────
function MediaStrip({ base, media, editing }) {
  const { update, listRemove, token } = useEdit();
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [warn, setWarn] = useState('');

  const pick = async (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    if (f.size > 50 * 1024 * 1024) {
      setWarn('That file is over 50MB — drop it into server/uploads yourself and use "+ path" instead.');
      return;
    }
    setWarn('');
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', f);
      const res = await fetch('/api/uploads', { method: 'POST', headers: { 'x-edit-token': token }, body: fd });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Upload failed');
      update(`${base}.media`, [...media, body.url]);
    } catch (err) {
      setWarn(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (media.length === 0 && !editing) return null;

  return (
    <div style={{ marginTop: '10px' }}>
      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
        {media.map((src, i) => (
          <div key={i} style={{ position: 'relative', width: '64px', height: '64px' }}>
            {isVideoSrc(src) ? (
              <video src={src} muted playsInline style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '3px', background: 'black', display: 'block' }} />
            ) : (
              <img src={src} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '3px', display: 'block' }} />
            )}
            {editing && (
              <button onClick={() => listRemove(`${base}.media`, i)} style={{
                position: 'absolute', top: '-6px', right: '-6px', width: '18px', height: '18px',
                borderRadius: '50%', background: 'oklch(0% 0 0 / 0.75)', color: 'white', border: 'none',
                fontSize: '11px', cursor: 'pointer', lineHeight: 1, display: 'flex', alignItems: 'center', justifyContent: 'center'
              }}>×</button>
            )}
          </div>
        ))}
        {editing && (
          <button onClick={() => fileRef.current.click()} disabled={busy} style={{
            width: '64px', height: '64px', border: '1px dashed var(--line)', borderRadius: '3px',
            background: 'none', color: 'var(--ink-light)', fontSize: '9px', letterSpacing: '0.05em',
            textTransform: 'uppercase', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center'
          }}>{busy ? '…' : '+ photo'}</button>
        )}
      </div>
      {editing && (
        <div style={{ display: 'flex', gap: '4px', marginTop: '6px' }}>
          <button onClick={() => {
            const p = prompt('Photo or video path / URL', 'uploads/');
            if (p && p.trim()) update(`${base}.media`, [...media, p.trim()]);
          }} style={ekBtn}>+ path</button>
        </div>
      )}
      {warn && <div style={{ ...ekBtn, marginTop: '6px', background: '#7a2020', textTransform: 'none', letterSpacing: 0, lineHeight: 1.4, cursor: 'default', display: 'inline-block' }}>{warn}</div>}
      <input ref={fileRef} type="file" accept="image/*,video/*" onChange={pick} style={{ display: 'none' }} />
    </div>
  );
}

// ─── ONE MOMENT ──────────────────────────────────────────────────────────────
function Moment({ moment, absIndex }) {
  const { editing, update, listRemove } = useEdit();
  const [open, setOpen] = useState(false);
  const base = `life.items.${absIndex}`;
  const media = moment.media || [];
  const hasExtra = !!moment.detail || media.length > 0 || editing;

  return (
    <div style={{ position: 'relative' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px' }}>
        <button
          type="button"
          onClick={() => hasExtra && setOpen((o) => !o)}
          style={{
            display: 'flex', alignItems: 'baseline', gap: '10px', background: 'none', border: 'none',
            padding: 0, cursor: hasExtra ? 'pointer' : 'default', textAlign: 'left',
            fontFamily: 'var(--mono)', fontSize: '14px', color: 'var(--ink)', flex: 1
          }}>
          <span style={{ width: '14px', flexShrink: 0, color: 'var(--accent)', fontWeight: 700 }}>{hasExtra ? (open ? '−' : '+') : '·'}</span>
          {editing ? (
            <T path={`${base}.text`} style={{ display: 'inline-block' }} />
          ) : (
            <span>{moment.text}</span>
          )}
        </button>
        {editing && (
          <EkIconBtn title="Delete moment" onClick={() => { if (confirm('Delete this moment?')) listRemove('life.items', absIndex); }}>×</EkIconBtn>
        )}
      </div>

      {open && hasExtra && (
        <div style={{
          margin: '10px 0 2px 24px', padding: '14px 16px',
          background: 'var(--bg)', border: '1px solid var(--line)', borderRadius: '4px'
        }}>
          {editing && (
            <div style={{ fontFamily: 'var(--mono)', fontSize: '8px', letterSpacing: '0.2em', textTransform: 'uppercase', color: 'var(--ink-light)', marginBottom: '6px' }}>
              Year
            </div>
          )}
          {editing && (
            <T path={`${base}.year`} style={{
              display: 'inline-block', fontFamily: 'var(--mono)', fontSize: '11px', marginBottom: '12px',
              background: 'oklch(0% 0 0 / 0.04)', border: '1px solid var(--line)', borderRadius: '2px', padding: '4px 7px'
            }} />
          )}
          {(moment.detail || editing) && (
            <T path={`${base}.detail`} as="p" multiline placeholder="(optional — a line or two more)" style={{
              fontFamily: 'var(--mono)', fontSize: '12.5px', lineHeight: 1.6, color: 'var(--ink-mid)'
            }} />
          )}
          <MediaStrip base={base} media={media} editing={editing} />
        </div>
      )}
    </div>
  );
}

// ─── LIFE TIMELINE SECTION ───────────────────────────────────────────────────
export function LifeTimeline() {
  const { content, editing, listAdd } = useEdit();
  const items = content.life.items || [];
  const indexed = items.map((m, i) => ({ m, i }));

  if (items.length === 0 && !editing) {
    return (
      <div style={{
        fontFamily: 'var(--mono)', fontSize: '12px', color: 'var(--ink-light)',
        letterSpacing: '0.1em', border: '1px dashed var(--line)',
        padding: '40px', textAlign: 'center', borderRadius: '2px'
      }}>{content.life.empty}</div>
    );
  }

  const years = Array.from(new Set(indexed.map(({ m }) => m.year || 'Undated'))).sort((a, b) => {
    const na = parseInt(a, 10), nb = parseInt(b, 10);
    const badA = Number.isNaN(na), badB = Number.isNaN(nb);
    if (badA && badB) return String(a).localeCompare(String(b));
    if (badA) return 1;
    if (badB) return -1;
    return na - nb; // oldest first — a life reads forward
  });

  return (
    <>
      <T path="life.hint" style={{
        fontFamily: 'var(--mono)', letterSpacing: '0.08em',
        color: 'var(--ink-light)', marginBottom: '32px', fontSize: '15px'
      }} />

      {years.map((year) => {
        const list = indexed.filter(({ m }) => (m.year || 'Undated') === year);
        return (
          <div key={year} style={{ display: 'flex', gap: '20px', marginBottom: '28px' }}>
            <div style={{ width: '52px', flexShrink: 0, fontWeight: 700, fontSize: '16px', letterSpacing: '-0.02em', paddingTop: '2px' }}>{year}</div>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '12px', borderLeft: '2px solid var(--line)', paddingLeft: '20px' }}>
              {list.map(({ m, i }) => <Moment key={i} moment={m} absIndex={i} />)}
            </div>
          </div>
        );
      })}

      {editing && (
        <EkAddBtn onClick={() => listAdd('life.items', newMoment())}>+ add a moment</EkAddBtn>
      )}
    </>
  );
}
