// ─── LIFE ORBIT: a year-ring hero above the bullet timeline ────────────────
// Hover a year to swap the center photo; click a year to unfold a card of
// that year's moments right where you clicked, instead of a separate panel.
import React, { useLayoutEffect, useRef, useState } from 'react';
import { useEdit, EditableImg, ekBtn } from '../context/EditContext.jsx';
import { formatRange, DetailLine, newMoment } from './LifeTimeline.jsx';

const BLOB = 170, LABEL = 84, CARD_W = 460, CARD_H = 340;
const ORBIT_W = 920, ORBIT_H = 760;
const CX = 460, CY = 355, RADIUS = 230;

const PALETTE = [
  { bg: '#F3C77E', accent: '#8A6A12' },
  { bg: '#EF9C82', accent: '#A4482A' },
  { bg: '#AFC98A', accent: '#4F6A2E' },
  { bg: '#8FB7C4', accent: '#3B6270' },
  { bg: '#EFC08E', accent: '#94561E' },
  { bg: '#B9ACCB', accent: '#5E4D78' }
];

export function LifeOrbit() {
  const { content, editing, listAdd } = useEdit();
  const items = content.life.items || [];
  const covers = content.life.covers || {};

  const years = (() => {
    const nums = [];
    items.forEach((m) => {
      if (m.year) nums.push(Number(m.year));
      if (m.endYear) nums.push(Number(m.endYear));
    });
    nums.push(new Date().getFullYear());
    const valid = nums.filter((n) => !Number.isNaN(n));
    const min = Math.min(...valid), max = Math.max(...valid);
    const out = [];
    for (let y = min; y <= max; y++) out.push(String(y));
    return out;
  })();

  const [hoverYear, setHoverYear] = useState(null);
  const [selectedYear, setSelectedYear] = useState(null);
  const activeYear = hoverYear || selectedYear;
  const anyExpanded = !!selectedYear;

  const outerRef = useRef(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const el = outerRef.current;
    if (!el) return;
    const measure = () => { if (el.clientWidth) setScale(el.clientWidth / ORBIT_W); };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (years.length === 0) return null;

  const coverYear = activeYear || years[years.length - 1];
  const coverSrc = covers[coverYear] || '';

  return (
    <div style={{ marginBottom: '44px' }}>
      <div style={{
        fontFamily: 'var(--mono)', fontSize: '12px', color: 'var(--ink-light)',
        letterSpacing: '0.06em', textAlign: 'center', marginBottom: '18px'
      }}>hover a year for that year's photo · click a year to unfold what happened</div>

      <div ref={outerRef} style={{ width: '100%', overflow: 'hidden' }}>
        <div style={{ position: 'relative', width: '100%', height: `${ORBIT_H * scale}px` }}>
          <div style={{
            width: `${ORBIT_W}px`, height: `${ORBIT_H}px`,
            transform: `scale(${scale})`, transformOrigin: 'top left',
            position: 'absolute', top: 0, left: 0
          }}>

            <div style={{
              position: 'absolute', left: `${CX - 85}px`, top: `${CY - 110}px`,
              width: '170px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px',
              zIndex: 2, opacity: anyExpanded ? 0.15 : 1, transition: 'opacity 0.35s ease'
            }}>
              {editing ? (
                <EditableImg
                  path={`life.covers.${coverYear}`}
                  alt={coverYear}
                  style={{ width: '170px', height: '220px', objectFit: 'cover', borderRadius: '2px', display: 'block' }}
                  wrapStyle={{ width: '170px', height: '220px' }}
                />
              ) : coverSrc ? (
                <img src={coverSrc} alt={coverYear} style={{ width: '170px', height: '220px', objectFit: 'cover', borderRadius: '2px', display: 'block' }} />
              ) : (
                <div style={{
                  width: '170px', height: '220px', display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
                  paddingBottom: '10px', fontSize: '11px', letterSpacing: '0.1em', textTransform: 'uppercase',
                  color: 'var(--ink-light)', textAlign: 'center'
                }}>no photo for {coverYear} yet</div>
              )}
              <div style={{ fontSize: '11px', letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--accent)', fontWeight: 700, minHeight: '16px' }}>
                {activeYear || ''}
              </div>
            </div>

            {years.map((y, i) => {
              const angleDeg = -90 + i * (360 / years.length);
              const angleRad = angleDeg * Math.PI / 180;
              const cxPos = CX + RADIUS * Math.cos(angleRad);
              const cyPos = CY + RADIUS * Math.sin(angleRad);
              const col = PALETTE[i % PALETTE.length];
              const isHover = hoverYear === y && !anyExpanded;
              const isExpanded = selectedYear === y;
              const isDimmed = anyExpanded && !isExpanded;

              const cardLeft = Math.min(Math.max(cxPos - CARD_W / 2, 0), ORBIT_W - CARD_W);
              const cardTop = Math.min(Math.max(cyPos - CARD_H / 2, 8), ORBIT_H - CARD_H);

              const panelWidth = isExpanded ? CARD_W : BLOB;
              const panelHeight = isExpanded ? CARD_H : BLOB;
              const panelLeft = isExpanded ? cardLeft : (cxPos - panelWidth / 2);
              const panelTop = isExpanded ? cardTop : (cyPos - panelHeight / 2);

              const yearMoments = items
                .map((m, mi) => ({ m, mi }))
                .filter(({ m }) => (m.year || '') === y)
                .sort((a, b) => {
                  const ma = a.m.month ? Number(a.m.month) : 13;
                  const mb = b.m.month ? Number(b.m.month) : 13;
                  return ma - mb;
                });

              return (
                <React.Fragment key={y}>
                  <div
                    onClick={isExpanded ? undefined : () => setSelectedYear(y)}
                    style={{
                      position: 'absolute', left: `${panelLeft}px`, top: `${panelTop}px`,
                      width: `${panelWidth}px`, height: `${panelHeight}px`,
                      borderRadius: isExpanded ? '20px' : '50%',
                      background: isExpanded ? 'var(--bg)' : (isHover ? col.accent : col.bg),
                      filter: isExpanded ? 'blur(0px)' : (isHover ? 'blur(14px)' : 'blur(26px)'),
                      opacity: isExpanded ? 1 : (isDimmed ? 0.25 : 0.92),
                      boxShadow: isExpanded ? '0 24px 48px oklch(0% 0 0 / 0.22)' : '0 8px 20px oklch(0% 0 0 / 0.08)',
                      overflow: isExpanded ? 'auto' : 'visible',
                      cursor: isExpanded ? 'default' : 'pointer',
                      zIndex: isExpanded ? 50 : (isHover ? 3 : 1),
                      border: isExpanded ? '1px solid var(--line)' : 'none',
                      boxSizing: 'border-box',
                      transition: 'left 0.45s cubic-bezier(.22,.61,.36,1), top 0.45s cubic-bezier(.22,.61,.36,1), width 0.45s cubic-bezier(.22,.61,.36,1), height 0.45s cubic-bezier(.22,.61,.36,1), border-radius 0.4s ease, background 0.4s ease, filter 0.4s ease, box-shadow 0.4s ease, opacity 0.3s ease'
                    }}>
                    {isExpanded && (
                      <div style={{ padding: '22px 24px', fontFamily: 'var(--mono)' }}>
                        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '14px' }}>
                          <div style={{ fontSize: '20px', fontWeight: 700, color: 'var(--accent)', letterSpacing: '-0.02em' }}>{y}</div>
                          <button type="button" onClick={() => setSelectedYear(null)} style={{
                            border: 'none', background: 'none', color: 'var(--ink-light)', fontSize: '18px', lineHeight: 1, cursor: 'pointer', padding: '2px 4px'
                          }}>×</button>
                        </div>

                        {yearMoments.length === 0 && (
                          <div style={{ fontSize: '12px', color: 'var(--ink-light)' }}>
                            {editing ? (
                              <button onClick={() => { listAdd('life.items', { ...newMoment(), year: y, month: '', text: 'New moment' }); setSelectedYear(null); }} style={ekBtn}>+ add a moment for {y}</button>
                            ) : 'nothing added yet'}
                          </div>
                        )}

                        {yearMoments.map(({ m, mi }) => {
                          const details = m.details || [];
                          const base = `life.items.${mi}`;
                          const rangeLabel = formatRange(m);
                          return (
                            <div key={mi} style={{ marginBottom: '16px' }}>
                              <div style={{ display: 'flex', gap: '8px', alignItems: 'baseline', marginBottom: '8px', flexWrap: 'wrap' }}>
                                {rangeLabel && <span style={{ fontSize: '9px', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--ink-light)' }}>{rangeLabel}</span>}
                                <span style={{ fontSize: '14px', fontWeight: 700, letterSpacing: '-0.02em' }}>{m.text}</span>
                              </div>
                              {details.length > 0 ? (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                  {details.map((d, di) => (
                                    <DetailLine key={di} base={base} index={di} detail={d} editing={editing} />
                                  ))}
                                </div>
                              ) : !editing ? null : (
                                <div style={{ fontSize: '11px', color: 'var(--ink-light)' }}>no details yet — add them from the list below</div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={isExpanded ? undefined : () => setSelectedYear(y)}
                    onMouseEnter={() => setHoverYear(y)}
                    onMouseLeave={() => setHoverYear(null)}
                    style={{
                      position: 'absolute', left: `${cxPos - LABEL / 2}px`, top: `${cyPos - LABEL / 2}px`,
                      width: `${LABEL}px`, height: `${LABEL}px`, border: 'none', background: 'transparent',
                      color: isHover ? '#FFFFFF' : 'var(--ink)', fontFamily: 'var(--mono)', fontSize: '15px', fontWeight: 700,
                      cursor: isExpanded ? 'default' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      opacity: isExpanded ? 0 : (isDimmed ? 0.45 : 1), pointerEvents: isExpanded ? 'none' : 'auto',
                      transform: `scale(${isHover ? 1.06 : 1})`, zIndex: isExpanded ? 1 : (isHover ? 4 : 2),
                      transition: 'opacity 0.3s ease, transform 0.25s ease, color 0.25s ease'
                    }}>{y}</button>
                </React.Fragment>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
