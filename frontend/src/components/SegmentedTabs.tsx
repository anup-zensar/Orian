// Full-width segmented switch: equal segments, the active one filled with the brand colour.
// A tablist (arrow keys move between segments); the panel it controls is named by `panelId`.
import { useRef, type KeyboardEvent } from 'react';
import { makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { cardRadius } from '../theme/orionTheme';

const useStyles = makeStyles({
  bar: {
    display: 'flex',
    width: '100%',
    minWidth: 0,
    padding: '4px',
    gap: '4px',
    boxSizing: 'border-box',
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: cardRadius,
    backgroundColor: tokens.colorNeutralBackground1,
  },
  tab: {
    flexBasis: 0,
    flexGrow: 1,
    minWidth: 0,
    minHeight: '36px',
    padding: '6px 8px',
    border: 'none',
    borderRadius: '8px',
    backgroundColor: 'transparent',
    color: tokens.colorNeutralForeground2,
    fontFamily: 'inherit',
    fontSize: tokens.fontSizeBase300,
    fontWeight: tokens.fontWeightSemibold,
    cursor: 'pointer',
    ':hover': { backgroundColor: tokens.colorNeutralBackground1Hover },
    ':focus-visible': { outline: `2px solid ${tokens.colorStrokeFocus2}`, outlineOffset: '1px' },
  },
  active: {
    backgroundColor: tokens.colorBrandBackground,
    color: tokens.colorNeutralForegroundOnBrand,
    ':hover': { backgroundColor: tokens.colorBrandBackgroundHover },
  },
  long: { '@media (max-width: 560px)': { display: 'none' } },
  short: { display: 'none', '@media (max-width: 560px)': { display: 'inline' } },
});

export interface Segment {
  value: string;
  /** Full label; `shortLabel` replaces it on narrow screens. */
  label: string;
  shortLabel?: string;
  count?: number;
}

interface Props {
  segments: Segment[];
  value: string;
  onChange: (value: string) => void;
  label: string;
  panelId?: string;
}

export function SegmentedTabs({ segments, value, onChange, label, panelId }: Props) {
  const s = useStyles();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (e: KeyboardEvent, index: number) => {
    const last = segments.length - 1;
    const next =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? index === last
          ? 0
          : index + 1
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? index === 0
            ? last
            : index - 1
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? last
              : -1;
    if (next < 0) return;
    e.preventDefault();
    onChange(segments[next].value);
    refs.current[next]?.focus();
  };

  return (
    <div className={s.bar} role="tablist" aria-label={label}>
      {segments.map((seg, i) => {
        const active = seg.value === value;
        const count = seg.count === undefined ? '' : ` (${seg.count})`;
        return (
          <button
            key={seg.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={panelId}
            tabIndex={active ? 0 : -1}
            className={mergeClasses(s.tab, active && s.active)}
            onClick={() => onChange(seg.value)}
            onKeyDown={(e) => onKeyDown(e, i)}
          >
            <span className={seg.shortLabel ? s.long : undefined}>
              {seg.label}
              {count}
            </span>
            {seg.shortLabel && (
              <span className={s.short}>
                {seg.shortLabel}
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
