import { useEffect, useState, type ReactNode } from 'react';
import type { Stars } from '../types';
import { STAR_LABELS } from '../srs';

export function Header({
  title,
  back,
  right,
  confirmLeave,
}: {
  title: string;
  back?: string;
  right?: ReactNode;
  /** 뒤로 갈 때 확인 문구 (예: 진행 중인 모의고사) */
  confirmLeave?: string;
}) {
  return (
    <header className="top">
      {back !== undefined ? (
        <a
          className="icon-btn"
          href={'#/' + back}
          aria-label="뒤로"
          onClick={(e) => {
            if (confirmLeave && !confirm(confirmLeave)) e.preventDefault();
          }}
        >
          ‹
        </a>
      ) : (
        <span className="icon-btn placeholder" />
      )}
      <h1>{title}</h1>
      <div className="top-right">{right}</div>
    </header>
  );
}

export function StarRating({
  max = 5,
  value,
  onRate,
  showLabels = true,
}: {
  max?: number;
  value?: number;
  onRate: (s: Stars) => void;
  showLabels?: boolean;
}) {
  const [hover, setHover] = useState<number>();
  const shown = hover ?? value ?? 0;
  return (
    <div className="stars-wrap">
      <div className="stars" role="radiogroup" aria-label="이해·암기 수준">
        {([1, 2, 3, 4, 5] as Stars[]).map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={value === s}
            aria-label={`별 ${s}개: ${STAR_LABELS[s]}`}
            className={'star' + (s <= shown ? ' on' : '') + (s > max ? ' locked' : '')}
            disabled={s > max}
            onMouseEnter={() => setHover(s)}
            onMouseLeave={() => setHover(undefined)}
            onClick={() => onRate(s)}
          >
            ★
          </button>
        ))}
      </div>
      {showLabels && (
        <div className="star-label">{shown ? `★${shown} ${STAR_LABELS[shown as Stars]}` : '이해·암기 수준을 골라 주세요'}</div>
      )}
    </div>
  );
}

export function StarBadge({ stars }: { stars?: number }) {
  if (!stars) return <span className="star-badge none">–</span>;
  return <span className={'star-badge s' + stars}>★{stars}</span>;
}

export function ZoomImage({ src, alt }: { src: string; alt: string }) {
  const [open, setOpen] = useState(false);
  const [zoom, setZoom] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  return (
    <>
      <button type="button" className="img-btn" onClick={() => setOpen(true)} aria-label="이미지 크게 보기">
        <img src={src} alt={alt} loading="lazy" />
        <span className="zoom-hint">⤢ 크게</span>
      </button>
      {open && (
        <div className="lightbox" onClick={() => setOpen(false)} role="dialog" aria-label="이미지 크게 보기">
          <div className={'lightbox-inner' + (zoom ? ' zoom' : '')} onClick={(e) => e.stopPropagation()}>
            <img src={src} alt={alt} onClick={() => setZoom((z) => !z)} />
          </div>
          <div className="lightbox-bar">
            <button type="button" onClick={(e) => (e.stopPropagation(), setZoom((z) => !z))}>
              {zoom ? '맞춤' : '확대'}
            </button>
            <button type="button" onClick={() => setOpen(false)}>
              닫기
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function ProgressBar({ value, max, color }: { value: number; max: number; color?: string }) {
  const pct = max ? Math.round((value / max) * 100) : 0;
  return (
    <div className="bar" aria-label={`${value}/${max}`}>
      <div className="bar-fill" style={{ width: pct + '%', background: color }} />
    </div>
  );
}

export function SourceNote({ text, url }: { text: string; url?: string }) {
  return (
    <footer className="source">
      문제 출처: {url ? <a href={url} target="_blank" rel="noreferrer">{text}</a> : text}
    </footer>
  );
}
