// ─── LIFE TIMELINE: year-anchored bullets that expand to show more ──────────
import React, { useRef, useState } from 'react';
import { useEdit, EkIconBtn, EkAddBtn, ekBtn, T } from '../context/EditContext.jsx';
import { isVideoSrc } from './Notes.jsx';

export const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function newMoment() {
  const now = new Date();
  return {
    year: String(now.getFullYear()), month: String(now.getMonth() + 1),
    endYear: '', endMonth: '',
    text: 'New moment', details: [], media: []
  };
}

// A detail used to be a plain string; it can now optionally carry a link
// and/or a photo. Old string entries still read fine.
export function normalizeDetail(d) {
  if (typeof d === 'string') return { text: d, link: '', photo: '' };
  return { text: d.text || '', link: d.link || '', photo: d.photo || '' };
}

// A moment spans a period once it has an end year or month — otherwise it's
// a single point in time, same as before duration existed.
export function formatRange(m) {
  const sMonth = m.month ? MONTH_NAMES[Number(m.month) - 1] : '';
  if (!m.endYear && !m.endMonth) return sMonth;
  const eMonth = m.endMonth ? MONTH_NAMES[Number(m.endMonth) - 1] : '';
  const sameYear = !m.endYear || m.endYear === m.year;
  if (sameYear) {
    if (sMonth && eMonth) return `${sMonth}–${eMonth}`;
    return sMonth || eMonth;
  }
  const startPart = sMonth ? `${sMonth} ${m.year}` : m.year;
  const endPart = eMonth ? `${eMonth} ${m.endYear}` : (m.endYear || 'present');
  return `${startPart} – ${endPart}`;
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

// ─── ONE DETAIL BULLET (text, plus an optional link and/or photo) ──────────
// Shared between the bullet list below and the year-orbit's expanded card,
// so an attachment added in one place shows up in the other.
export function DetailLine({ base, index, detail, editing }) {
  const { update, listRemove, token } = useEdit();
  const d = normalizeDetail(detail);
  const path = `${base}.details.${index}`;
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);

  const pickPhoto = async (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', f);
      const res = await fetch('/api/uploads', { method: 'POST', headers: { 'x-edit-token': token }, body: fd });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Upload failed');
      update(`${path}.photo`, body.url);
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
      <span style={{ color: 'var(--accent)', fontSize: '12.5px', lineHeight: 1.6, flexShrink: 0 }}>–</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
          <T path={`${path}.text`} as="p" multiline placeholder="(a line about this)" style={{
            fontFamily: 'var(--mono)', fontSize: '12.5px', lineHeight: 1.6, color: 'var(--ink-mid)', flex: 1
          }} />
          {editing && <EkIconBtn title="Delete line" onClick={() => listRemove(`${base}.details`, index)}>×</EkIconBtn>}
        </div>
        {(d.link || d.photo || editing) && (
          <div style={{ display: 'flex', gap: '8px', marginTop: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
            {d.link && (
              <a href={d.link} target="_blank" rel="noopener noreferrer" style={{
                display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '10px', letterSpacing: '0.04em',
                color: 'var(--accent)', background: 'color-mix(in srgb, var(--accent) 12%, transparent)',
                borderRadius: '999px', padding: '4px 10px', textDecoration: 'none', fontWeight: 700, fontFamily: 'var(--mono)'
              }}>visit link ↗</a>
            )}
            {d.photo && (
              isVideoSrc(d.photo) ? (
                <video src={d.photo} muted playsInline style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '6px', background: 'black' }} />
              ) : (
                <img src={d.photo} alt="" style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '6px' }} />
              )
            )}
            {editing && (
              <>
                <button onClick={() => { const p = prompt('Link URL', d.link || ''); if (p != null) update(`${path}.link`, p.trim()); }} style={ekBtn}>{d.link ? 'edit link' : '+ link'}</button>
                {d.link && <EkIconBtn title="Remove link" onClick={() => update(`${path}.link`, '')}>×</EkIconBtn>}
                <button onClick={() => fileRef.current.click()} disabled={busy} style={ekBtn}>{busy ? '…' : (d.photo ? 'replace photo' : '+ photo')}</button>
                {d.photo && <EkIconBtn title="Remove photo" onClick={() => update(`${path}.photo`, '')}>×</EkIconBtn>}
                <input ref={fileRef} type="file" accept="image/*,video/*" onChange={pickPhoto} style={{ display: 'none' }} />
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

const dateFieldStyle = {
  fontFamily: 'var(--mono)', fontSize: '11px',
  background: 'oklch(0% 0 0 / 0.04)', color: 'var(--ink)',
  border: '1px solid var(--line)', borderRadius: '2px', padding: '4px 7px', cursor: 'pointer'
};

// ─── YEAR + MONTH PAIR (reused for a moment's start and, optionally, end) ───
function DateRow({ label, base, yearField, monthField, moment, update }) {
  return (
    <div style={{ display: 'flex', gap: '14px', marginBottom: '10px', alignItems: 'flex-end' }}>
      <div style={{ fontFamily: 'var(--mono)', fontSize: '9px', letterSpacing: '0.15em', textTransform: 'uppercase', color: 'var(--ink-light)', minWidth: '70px' }}>{label}</div>
      <div>
        <div style={{ fontFamily: 'var(--mono)', fontSize: '8px', letterSpacing: '0.2em', textTransform: 'uppercase', color: 'var(--ink-light)', marginBottom: '6px' }}>Year</div>
        <input
          type="number"
          value={moment[yearField] || ''}
          onChange={(e) => update(`${base}.${yearField}`, e.target.value.trim())}
          style={{ ...dateFieldStyle, width: '70px' }} />
      </div>
      <div>
        <div style={{ fontFamily: 'var(--mono)', fontSize: '8px', letterSpacing: '0.2em', textTransform: 'uppercase', color: 'var(--ink-light)', marginBottom: '6px' }}>Month</div>
        <select
          value={moment[monthField] || ''}
          onChange={(e) => update(`${base}.${monthField}`, e.target.value)}
          style={{ ...dateFieldStyle, width: '92px' }}>
          <option value="">— none —</option>
          {MONTH_NAMES.map((name, i) => (
            <option key={name} value={i + 1}>{name}</option>
          ))}
        </select>
      </div>
    </div>
  );
}

// ─── ONE MOMENT ──────────────────────────────────────────────────────────────
// `open` is lifted to LifeTimeline (keyed by absIndex, not DOM position) so
// that changing an item's year/month — which moves it into a different year
// group and would otherwise remount it — doesn't silently collapse the panel
// you're actively editing.
function Moment({ moment, absIndex, open, onToggleOpen }) {
  const { editing, update, listAdd, listRemove } = useEdit();
  const base = `life.items.${absIndex}`;
  const media = moment.media || [];
  const details = moment.details || [];
  const hasExtra = details.length > 0 || media.length > 0 || editing;
  const rangeLabel = formatRange(moment);

  return (
    <div style={{ position: 'relative' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px' }}>
        <button
          type="button"
          onClick={() => hasExtra && onToggleOpen()}
          style={{
            display: 'flex', alignItems: 'baseline', gap: '10px', background: 'none', border: 'none',
            padding: 0, cursor: hasExtra ? 'pointer' : 'default', textAlign: 'left',
            fontFamily: 'var(--mono)', fontSize: '14px', color: 'var(--ink)', flex: 1
          }}>
          <span style={{ width: '14px', flexShrink: 0, color: 'var(--accent)', fontWeight: 700 }}>{hasExtra ? (open ? '−' : '+') : '·'}</span>
          {rangeLabel && (
            <span style={{ fontSize: '10px', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--ink-light)', flexShrink: 0 }}>{rangeLabel}</span>
          )}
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
            <>
              <DateRow label="Start" base={base} yearField="year" monthField="month" moment={moment} update={update} />
              <div style={{ fontFamily: 'var(--mono)', fontSize: '8px', letterSpacing: '0.1em', color: 'var(--ink-light)', margin: '2px 0 10px' }}>
                — for something that spanned a period (a job, a program), set an end below. Leave both blank for a single moment. —
              </div>
              <DateRow label="End (optional)" base={base} yearField="endYear" monthField="endMonth" moment={moment} update={update} />
            </>
          )}

          {(details.length > 0 || editing) && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: editing ? '14px' : 0 }}>
              {details.map((d, di) => (
                <DetailLine key={di} base={base} index={di} detail={d} editing={editing} />
              ))}
              {editing && (
                <EkAddBtn onClick={() => listAdd(`${base}.details`, { text: 'New line.', link: '', photo: '' })}>+ add detail</EkAddBtn>
              )}
            </div>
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
  const [openSet, setOpenSet] = useState(() => new Set());
  const toggleOpen = (i) => setOpenSet((prev) => {
    const next = new Set(prev);
    next.has(i) ? next.delete(i) : next.add(i);
    return next;
  });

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
        const list = indexed.filter(({ m }) => (m.year || 'Undated') === year).sort((a, b) => {
          const ma = a.m.month ? Number(a.m.month) : 13; // undated moments trail the year's dated ones
          const mb = b.m.month ? Number(b.m.month) : 13;
          return ma - mb;
        });
        return (
          <div key={year} style={{ display: 'flex', gap: '20px', marginBottom: '28px' }}>
            <div style={{ width: '52px', flexShrink: 0, fontWeight: 700, fontSize: '16px', letterSpacing: '-0.02em', paddingTop: '2px' }}>{year}</div>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '12px', borderLeft: '2px solid var(--line)', paddingLeft: '20px' }}>
              {list.map(({ m, i }) => (
                <Moment key={i} moment={m} absIndex={i} open={openSet.has(i)} onToggleOpen={() => toggleOpen(i)} />
              ))}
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
