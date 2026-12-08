// ─── STICKY NOTES (edit-aware) ───────────────────────────────────────────────
import React, { useEffect, useRef, useState } from 'react';
import { useEdit, ekGet, EkIconBtn, EkAddBtn, ekBtn, T } from '../context/EditContext.jsx';

export const NOTE_COLORS = {
  yellow: { bg: '#F3E6B3', accent: '#8A6A12', tape: '#E3D08E' },
  pink: { bg: '#F2D3C6', accent: '#A4482A', tape: '#E8B7A3' },
  green: { bg: '#D6DEC3', accent: '#4F6A2E', tape: '#BCC9A0' },
  blue: { bg: '#D3DEE0', accent: '#3B6270', tape: '#B4C8CC' },
  peach: { bg: '#F1D9BC', accent: '#94561E', tape: '#E3BF95' },
  lavender: { bg: '#DDD6E3', accent: '#5E4D78', tape: '#C6BBD1' }
};
export const COLOR_KEYS = Object.keys(NOTE_COLORS);
export const NOTE_ROTATIONS = [-2.5, 1.8, -1.2, 2.3, -2, 1.5, -1.8, 2];

let noteDragFrom = null;

export function newNote() {
  return {
    year: String(new Date().getFullYear()), status: 'ongoing', color: 'yellow',
    title: 'New project', fullTitle: '', subtitle: '', type: 'Working paper',
    role: 'Author', description: 'What this project is about.', tags: [],
    abstract: '', award: '', link: '', media: '', poster: ''
  };
}

export function isVideoSrc(src) {
  return /^data:video\//.test(src) || /\.(mp4|mov|webm|m4v|ogg)(\?|#|$)/i.test(src);
}

// ─── NOTE MEDIA (photo or video shown in the open note) ─────────────────────
function NoteMedia({ base, project, side, onOrient }) {
  const { editing, update, token } = useEdit();
  const fileRef = useRef(null);
  const [warn, setWarn] = useState('');
  const [busy, setBusy] = useState(false);
  const [broken, setBroken] = useState(false);
  const src = project.media || '';
  const vidRef = useRef(null);

  useEffect(() => {
    setBroken(false);
    if (!src || !isVideoSrc(src)) return;
    const t = setTimeout(() => {
      const v = vidRef.current;
      if (!v || v.videoWidth) return;
      if (v.error || v.networkState === 3 || v.readyState >= 1) setBroken(true);
      else setBroken('loading');
    }, 4000);
    return () => clearTimeout(t);
  }, [src]);

  const pick = async (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    if (f.size > 50 * 1024 * 1024) {
      setWarn('That file is over 50MB — drop it into server/uploads yourself and use "path" instead.');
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
      update(`${base}.media`, body.url);
    } catch (err) {
      setWarn(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (!src && !editing) return null;

  const frame = {
    margin: side ? '0' : '0 -16px 26px', flex: side ? '0 0 240px' : undefined,
    background: '#1a1712', position: 'relative',
    boxShadow: '0 6px 18px oklch(0% 0 0 / 0.25)', transform: 'rotate(-0.6deg)'
  };

  return (
    <div style={frame}>
      {src ? (
        isVideoSrc(src) ? (
          <video
            ref={vidRef} src={src} poster={project.poster || undefined} controls playsInline preload="metadata"
            onLoadedMetadata={(e) => {
              const v = e.currentTarget;
              if (!v.videoWidth) { setBroken(true); return; }
              setBroken(false);
              onOrient && onOrient(v.videoHeight > v.videoWidth);
            }}
            onError={() => setBroken(true)}
            onCanPlay={(e) => { if (e.currentTarget.videoWidth) setBroken(false); }}
            style={{
              width: '100%', maxHeight: side ? 'none' : '340px',
              aspectRatio: side && broken ? '9 / 16' : undefined,
              height: 'auto', objectFit: 'contain', display: 'block', background: 'black'
            }} />
        ) : (
          <img
            src={src} alt={project.title}
            onLoad={(e) => onOrient && onOrient(e.currentTarget.naturalHeight > e.currentTarget.naturalWidth)}
            style={{ width: '100%', maxHeight: side ? 'none' : '340px', objectFit: 'cover', display: 'block' }} />
        )
      ) : (
        <div style={{
          height: '180px', display: 'flex', alignItems: 'center', justifyContent: 'center',
          border: '1px dashed oklch(100% 0 0 / 0.3)', fontFamily: 'var(--mono)', fontSize: '10px',
          letterSpacing: '0.15em', textTransform: 'uppercase', color: 'oklch(85% 0 0)'
        }}>add a photo or video of you in this work</div>
      )}
      {broken && (
        <div style={{
          position: 'absolute', left: '10px', right: '10px', top: '50%', transform: 'translateY(-50%)',
          fontFamily: 'var(--mono)', fontSize: '10px', lineHeight: 1.5, textAlign: 'center',
          color: 'oklch(90% 0 0)', pointerEvents: 'none'
        }}>{broken === 'loading' ? 'loading video…' : editing ? 'This video format (likely iPhone HEVC) won’t play in this browser. Re-export as H.264 / “Most Compatible”.' : 'Video can’t play in this browser.'}</div>
      )}
      {editing && (
        <div style={{ position: 'absolute', top: '8px', left: '8px', right: '8px', display: 'flex', flexDirection: 'column', gap: '4px', zIndex: 5 }}>
          <div style={{ display: 'flex', gap: '4px' }}>
            <button onClick={() => fileRef.current.click()} style={ekBtn} disabled={busy}>{busy ? 'uploading…' : 'upload'}</button>
            <button onClick={() => {
              const p = prompt('Photo or video path / URL', src || 'uploads/');
              if (p != null) update(`${base}.media`, p.trim());
            }} style={ekBtn}>path</button>
            {src && isVideoSrc(src) && (
              <button onClick={() => {
                const p = prompt('Cover image path (optional)', project.poster || 'uploads/');
                if (p != null) update(`${base}.poster`, p.trim());
              }} style={ekBtn}>cover</button>
            )}
            {src && <button onClick={() => update(`${base}.mediaOrientation`, side ? 'landscape' : 'portrait')} style={ekBtn}>{side ? 'vertical' : 'horizontal'}</button>}
            {src && <button onClick={() => update(`${base}.media`, '')} style={ekBtn}>remove</button>}
          </div>
          {warn && <div style={{ ...ekBtn, background: '#7a2020', textTransform: 'none', letterSpacing: 0, lineHeight: 1.4, cursor: 'default' }}>{warn}</div>}
        </div>
      )}
      <input ref={fileRef} type="file" accept="image/*,video/*" onChange={pick} style={{ display: 'none' }} />
    </div>
  );
}

// ─── TAG EDITOR ──────────────────────────────────────────────────────────────
export function TagEditor({ path, size = 10 }) {
  const { content, update } = useEdit();
  const tags = ekGet(content, path) || [];
  return (
    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
      {tags.map((t, i) => (
        <span key={i} style={{
          fontFamily: 'var(--mono)', fontSize: `${size}px`, display: 'flex', alignItems: 'center', gap: '5px',
          padding: '3px 6px 3px 9px', background: 'oklch(0% 0 0 / 0.08)',
          color: '#3a3020', borderRadius: '2px', letterSpacing: '0.05em'
        }}>
          {t}
          <button onClick={() => update(path, tags.filter((_, j) => j !== i))} style={{
            background: 'none', border: 'none', cursor: 'pointer', padding: 0,
            fontFamily: 'var(--mono)', fontSize: '11px', color: '#6b5d3f'
          }}>×</button>
        </span>
      ))}
      <button onClick={() => {
        const v = prompt('New tag');
        if (v && v.trim()) update(path, [...tags, v.trim()]);
      }} style={{
        fontFamily: 'var(--mono)', fontSize: `${size}px`, padding: '3px 8px',
        background: 'none', border: '1px dashed oklch(0% 0 0 / 0.3)',
        color: '#6b5d3f', borderRadius: '2px', cursor: 'pointer'
      }}>+ tag</button>
    </div>
  );
}

// ─── STICKY NOTE ─────────────────────────────────────────────────────────────
export function StickyNote({ project, absIndex, rotation }) {
  const { editing, update, listRemove, listMove } = useEdit();
  const [open, setOpen] = useState(false);
  const [portrait, setPortrait] = useState(false);
  const side = !!project.media && (project.mediaOrientation ? project.mediaOrientation === 'portrait' : portrait);
  const [hovered, setHovered] = useState(false);
  const [dropTarget, setDropTarget] = useState(false);
  const color = NOTE_COLORS[project.color] || NOTE_COLORS.yellow;
  const base = `projects.${absIndex}`;

  const cycleColor = () => {
    const i = COLOR_KEYS.indexOf(project.color);
    update(`${base}.color`, COLOR_KEYS[(i + 1) % COLOR_KEYS.length]);
  };

  return (
    <>
      <div
        draggable={editing}
        onDragStart={() => { noteDragFrom = absIndex; }}
        onDragEnd={() => { noteDragFrom = null; setDropTarget(false); }}
        onDragOver={(e) => { if (editing && noteDragFrom != null && noteDragFrom !== absIndex) { e.preventDefault(); setDropTarget(true); } }}
        onDragLeave={() => setDropTarget(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDropTarget(false);
          if (noteDragFrom != null) listMove('projects', noteDragFrom, absIndex);
          noteDragFrom = null;
        }}
        onClick={() => setOpen(true)}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{
          position: 'relative',
          background: color.bg,
          padding: '32px 24px 24px',
          width: '100%',
          minHeight: '200px',
          cursor: editing ? 'grab' : 'pointer',
          transform: `rotate(${hovered ? 0 : rotation}deg) translateY(${hovered ? '-4px' : '0'})`,
          transition: 'transform 0.35s cubic-bezier(0.34,1.56,0.64,1), box-shadow 0.3s',
          boxShadow: dropTarget
            ? '0 0 0 3px var(--accent), var(--note-shadow-hover)'
            : hovered
            ? 'var(--note-shadow-hover)'
            : 'var(--note-shadow)',
          color: '#2a2418',
          fontFamily: 'var(--mono)',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px'
        }}>

        <div style={{
          position: 'absolute', top: '-12px', left: '50%',
          transform: 'translateX(-50%) rotate(-3deg)',
          width: '70px', height: '22px', background: color.tape,
          opacity: 0.85, boxShadow: '0 2px 4px oklch(0% 0 0 / 0.2)'
        }} />

        {editing && hovered && (
          <div style={{ position: 'absolute', top: '6px', right: '6px', display: 'flex', gap: '4px', zIndex: 10 }}>
            <EkIconBtn title="Cycle colour" onClick={cycleColor} style={{ background: color.accent, borderColor: 'oklch(0% 0 0 / 0.25)' }}>◑</EkIconBtn>
            <EkIconBtn title="Delete note" onClick={() => { if (confirm('Delete this note?')) listRemove('projects', absIndex); }}>×</EkIconBtn>
          </div>
        )}
        {editing && hovered && (
          <div style={{
            position: 'absolute', bottom: '6px', right: '8px', zIndex: 10,
            fontFamily: 'var(--mono)', fontSize: '9px', letterSpacing: '0.1em',
            color: '#6b5d3f', textTransform: 'uppercase'
          }}>drag to reorder</div>
        )}

        <div style={{
          display: 'flex', alignItems: 'center', gap: '6px',
          fontSize: '9px', fontFamily: 'var(--mono)',
          letterSpacing: '0.15em', textTransform: 'uppercase',
          color: '#6b5d3f', alignSelf: 'flex-start'
        }}>
          {project.year}
        </div>

        <h3 style={{
          fontSize: '17px', fontWeight: 700, lineHeight: 1.3,
          color: '#2a2418', letterSpacing: '-0.02em',
          fontFamily: 'var(--mono)', textWrap: 'pretty'
        }}>{project.title}</h3>

        <div style={{
          fontFamily: 'var(--mono)', fontSize: '10px',
          letterSpacing: '0.08em', color: color.accent, fontWeight: 700
        }}>{project.role}</div>

        {project.award && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: '5px',
            fontFamily: 'var(--mono)', fontSize: '10px',
            letterSpacing: '0.04em', color: '#6b5d3f', fontStyle: 'italic'
          }}>★ {project.award}</div>
        )}

        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: 'auto', paddingTop: '8px' }}>
          {(project.tags || []).map((t) => (
            <span key={t} style={{
              fontFamily: 'var(--mono)', fontSize: '9px',
              padding: '2px 7px', background: 'oklch(0% 0 0 / 0.08)',
              color: '#3a3020', borderRadius: '2px', letterSpacing: '0.05em'
            }}>{t}</span>
          ))}
        </div>
      </div>

      {open && (
        <div onClick={() => setOpen(false)} style={{
          position: 'fixed', inset: 0, zIndex: 1000,
          background: 'oklch(20% 0.015 60 / 0.55)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: '40px', backdropFilter: 'blur(4px)',
          animation: 'fadeIn 0.25s ease', overflowY: 'auto'
        }}>
          <div onClick={(e) => e.stopPropagation()} style={{
            background: color.bg, maxWidth: side ? '820px' : '560px', width: '100%',
            padding: '48px 40px 36px', position: 'relative',
            color: '#2a2418', fontFamily: 'var(--mono)',
            boxShadow: '0 30px 80px oklch(20% 0.02 50 / 0.35)',
            animation: 'noteIn 0.35s cubic-bezier(0.34,1.56,0.64,1)',
            margin: 'auto'
          }}>
            <div style={{
              position: 'absolute', top: '-14px', left: '50%',
              transform: 'translateX(-50%) rotate(-2deg)',
              width: '110px', height: '26px', background: color.tape, opacity: 0.85,
              boxShadow: '0 2px 6px oklch(0% 0 0 / 0.25)'
            }} />
            <button onClick={() => setOpen(false)} style={{
              position: 'absolute', top: '14px', right: '14px',
              width: '28px', height: '28px', background: 'none', border: 'none',
              fontSize: '20px', cursor: 'pointer', color: '#2a2418', fontFamily: 'var(--mono)'
            }}>×</button>

            {editing && (
              <div style={{
                display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center',
                paddingBottom: '18px', marginBottom: '18px',
                borderBottom: '1px dashed oklch(0% 0 0 / 0.25)'
              }}>
                <T path={`${base}.year`} style={{ ...noteSelect, display: 'inline-block', minWidth: '54px' }} />
                <div style={{ display: 'flex', gap: '5px' }}>
                  {COLOR_KEYS.map((k) => (
                    <button key={k} onClick={() => update(`${base}.color`, k)} title={k} style={{
                      width: '18px', height: '18px', borderRadius: '50%',
                      background: NOTE_COLORS[k].bg, cursor: 'pointer',
                      border: project.color === k ? '2px solid #2a2418' : '1px solid oklch(0% 0 0 / 0.2)'
                    }} />
                  ))}
                </div>
              </div>
            )}

            <div style={{
              display: 'flex', alignItems: 'center', gap: '8px',
              fontSize: '10px', fontFamily: 'var(--mono)',
              letterSpacing: '0.18em', textTransform: 'uppercase',
              color: '#6b5d3f', marginBottom: '14px'
            }}>
              {project.year}
            </div>

            {!side && <NoteMedia base={base} project={project} side={false} onOrient={setPortrait} />}

            {editing ? (
              <>
                {noteField('Short title (on the note)')}
                <T path={`${base}.title`} as="h2" style={noteH2} />
                {noteField('Full title')}
                <T path={`${base}.fullTitle`} as="h2" multiline style={{ ...noteH2, fontSize: '20px' }} placeholder="(same as short title)" />
                {noteField('Subtitle')}
                <T path={`${base}.subtitle`} multiline style={{ fontStyle: 'italic', fontSize: '14px', color: '#5a4a30', marginBottom: '16px', lineHeight: 1.4 }} placeholder="optional" />
              </>
            ) : (
              <h2 style={{ ...noteH2, fontSize: '24px' }}>{project.fullTitle || project.title}</h2>
            )}

            {!editing && project.subtitle && (
              <p style={{ fontStyle: 'italic', fontSize: '14px', color: '#5a4a30', marginBottom: '16px', lineHeight: 1.4 }}>{project.subtitle}</p>
            )}

            {editing && noteField('Role')}
            <T path={`${base}.role`} style={{
              fontFamily: 'var(--mono)', fontSize: '11px', color: color.accent,
              fontWeight: 700, letterSpacing: '0.08em', marginBottom: '6px', display: 'block'
            }} />

            {editing && noteField('Venue / type')}
            <T path={`${base}.type`} style={{
              fontFamily: 'var(--mono)', fontSize: '10px', color: '#6b5d3f',
              letterSpacing: '0.08em', marginBottom: '20px', display: 'block', lineHeight: 1.5
            }} />

            {(project.award || editing) && (
              <div style={{ marginTop: '-12px', marginBottom: '20px' }}>
                {editing && noteField('Award (leave empty for none)')}
                <div style={{
                  display: 'flex', alignItems: 'center', gap: '6px',
                  fontFamily: 'var(--mono)', fontSize: '11px',
                  letterSpacing: '0.04em', color: '#6b5d3f', fontStyle: 'italic'
                }}>
                  <span>★</span>
                  <T path={`${base}.award`} style={{ display: 'inline-block', minWidth: '60px' }} placeholder="award name" />
                </div>
              </div>
            )}

            {editing && noteField('Description')}
            <T path={`${base}.description`} as="p" multiline style={{
              fontSize: '13px', lineHeight: 1.75, color: '#3a3020', marginBottom: '20px'
            }} />

            {(project.abstract || editing || side) && (
              <div style={{ marginBottom: '22px', paddingTop: '16px', borderTop: '1px dashed oklch(0% 0 0 / 0.2)', display: 'flex', flexWrap: 'wrap', gap: '28px', alignItems: 'flex-start' }}>
                <div style={{ flex: '1 1 300px', minWidth: 0 }}>
                  <div style={{
                    fontFamily: 'var(--mono)', fontSize: '9px', letterSpacing: '0.2em',
                    textTransform: 'uppercase', color: '#6b5d3f', marginBottom: '8px'
                  }}>Abstract</div>
                  <T path={`${base}.abstract`} as="p" multiline placeholder="(optional)" style={{
                    fontFamily: 'var(--mono)', fontSize: '12px', lineHeight: 1.75, color: '#3a3020', textWrap: 'pretty'
                  }} />
                </div>
                {side && <NoteMedia base={base} project={project} side={true} onOrient={setPortrait} />}
              </div>
            )}

            {editing && noteField('Tags')}
            <div style={{ marginBottom: '20px' }}>
              {editing ? (
                <TagEditor path={`${base}.tags`} />
              ) : (
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {(project.tags || []).map((t) => (
                    <span key={t} style={{
                      fontFamily: 'var(--mono)', fontSize: '10px',
                      padding: '3px 9px', background: 'oklch(0% 0 0 / 0.08)',
                      color: '#3a3020', borderRadius: '2px', letterSpacing: '0.05em'
                    }}>{t}</span>
                  ))}
                </div>
              )}
            </div>

            <div style={{ paddingTop: '14px', borderTop: '1px dashed oklch(0% 0 0 / 0.2)' }}>
              {editing ? (
                <>
                  {noteField('Link (paper / repo)')}
                  <T path={`${base}.link`} style={{
                    fontFamily: 'var(--mono)', fontSize: '11px', color: color.accent,
                    letterSpacing: '0.05em', wordBreak: 'break-all'
                  }} placeholder="https://" />
                </>
              ) : project.link ? (
                <a href={project.link} target="_blank" rel="noopener noreferrer" style={{
                  fontFamily: 'var(--mono)', fontSize: '11px', color: color.accent,
                  letterSpacing: '0.1em', textTransform: 'uppercase',
                  textDecoration: 'none', fontWeight: 700
                }}>↗ view project / paper</a>
              ) : (
                <span style={{
                  fontFamily: 'var(--mono)', fontSize: '10px', color: '#6b5d3f',
                  letterSpacing: '0.1em', textTransform: 'uppercase', fontStyle: 'italic'
                }}>link coming soon</span>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

const noteH2 = {
  fontSize: '22px', fontWeight: 700, lineHeight: 1.3,
  letterSpacing: '-0.025em', marginBottom: '12px', textWrap: 'pretty',
  color: '#2a2418', fontFamily: 'var(--mono)'
};
const noteSelect = {
  fontFamily: 'var(--mono)', fontSize: '10px', letterSpacing: '0.08em',
  background: 'oklch(0% 0 0 / 0.06)', color: '#2a2418',
  border: '1px solid oklch(0% 0 0 / 0.25)', borderRadius: '2px',
  padding: '5px 8px', cursor: 'pointer'
};
function noteField(label) {
  return (
    <div style={{
      fontFamily: 'var(--mono)', fontSize: '8px', letterSpacing: '0.2em',
      textTransform: 'uppercase', color: '#8a7a55', marginBottom: '5px', marginTop: '4px'
    }}>{label}</div>
  );
}
