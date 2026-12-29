'use client';

/*
 * Adapted from React Bits <PinCluster /> component
 * Pure CSS Modules variant styled for LAYERS 3D BOS Light & Dark themes
 */

import { useId, useRef, useState, type ReactNode, type KeyboardEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Camera01Icon,
  Coffee02Icon,
  Restaurant01Icon,
  BookOpen01Icon,
  FlowerIcon,
  Location01Icon,
  Cancel01Icon,
  Tick02Icon,
} from '@hugeicons/core-free-icons';
import { ArrowRight } from 'lucide-react';
import styles from './PinCluster.module.css';

export interface ClusterPin {
  id: string;
  title: string;
  detail?: string;
  color?: string;
  icon?: ReactNode;
}

export interface PinClusterProps {
  pins?: readonly ClusterPin[];
  children?: ReactNode;
  value?: string;
  defaultValue?: string;
  onChange?: (id: string) => void;
  onConfirmAction?: (id: string) => void;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  radius?: number;
  pinSize?: number;
  rotation?: number;
  stagger?: number;
  bounce?: number;
  surfaceColor?: string;
  inkColor?: string;
  showLines?: boolean;
  showDetails?: boolean;
  disabled?: boolean;
  moreLabel?: string;
  ariaLabel?: string;
  className?: string;
}

const places: ClusterPin[] = [
  { id: 'cafe', title: 'Sunroom Coffee', detail: 'Café', color: '#ff9c6a', icon: <HugeiconsIcon icon={Coffee02Icon} size={19} /> },
  { id: 'garden', title: 'Rose Garden', detail: 'Park', color: '#77d5a5', icon: <HugeiconsIcon icon={FlowerIcon} size={19} /> },
  { id: 'gallery', title: 'Northlight', detail: 'Gallery', color: '#96c5ff', icon: <HugeiconsIcon icon={Camera01Icon} size={19} /> },
  { id: 'dinner', title: 'Marlow', detail: 'Restaurant', color: '#ff93ae', icon: <HugeiconsIcon icon={Restaurant01Icon} size={19} /> },
  { id: 'books', title: 'Paper Street', detail: 'Bookshop', color: '#ffcf69', icon: <HugeiconsIcon icon={BookOpen01Icon} size={19} /> },
];

const symbol = (p: ClusterPin) => p.icon ?? <HugeiconsIcon icon={Location01Icon} size={18} />;
const paint = (p: ClusterPin) => p.color ?? '#96c5ff';

export default function PinCluster({
  pins = places,
  children,
  value,
  defaultValue,
  onChange,
  onConfirmAction,
  open,
  defaultOpen = false,
  onOpenChange,
  radius = 78,
  pinSize = 40,
  rotation = 0,
  stagger = 0.024,
  bounce = 0.2,
  surfaceColor = 'var(--bg-card)',
  inkColor = 'var(--text-primary)',
  showLines = true,
  showDetails = true,
  disabled = false,
  moreLabel = 'More actions',
  ariaLabel = 'Quick actions cluster',
  className = '',
}: PinClusterProps) {
  const uid = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(defaultOpen);
  const [local, setLocal] = useState(defaultValue);
  const [peek, setPeek] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const reduced = useReducedMotion();
  const active = open ?? expanded;
  const selected = value ?? local;
  const chosen = pins.find((p) => p.id === selected);
  const stack = chosen ? [chosen, ...pins.filter((pin) => pin.id !== selected)] : pins;
  const size = Math.min(7, pins.length);
  const pages = Math.ceil(pins.length / 7);
  const start = pages > 1 ? (page % pages) * 7 : 0;
  const visible = pins.slice(start, start + size);
  const preview = visible.find((p) => p.id === peek) ?? visible.find((p) => p.id === selected) ?? visible[0];
  const spring = reduced ? { duration: 0 } : { type: 'spring' as const, duration: 0.42, bounce };

  const shift = (next: boolean) => {
    if (disabled || next === active) return;
    setPeek(null);
    if (open === undefined) setExpanded(next);
    onOpenChange?.(next);
    if (!next) trigger.current?.focus({ preventScroll: true });
  };

  const keyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (disabled || !active) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      shift(false);
      return;
    }
    const buttons = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('button[data-place]'));
    const current = buttons.indexOf(e.target as HTMLButtonElement);
    const next: Record<string, number> = {
      ArrowRight: current + 1,
      ArrowDown: current + 1,
      ArrowLeft: current <= 0 ? buttons.length - 1 : current - 1,
      ArrowUp: current <= 0 ? buttons.length - 1 : current - 1,
      Home: 0,
      End: buttons.length - 1,
    };
    if (!Object.prototype.hasOwnProperty.call(next, e.key)) return;
    e.preventDefault();
    buttons[next[e.key] % buttons.length]?.focus();
  };

  return (
    <div
      className={`${styles.root} ${className}`.trim()}
      role="group"
      aria-label={ariaLabel}
      onKeyDown={keyDown}
      style={{ color: inkColor, background: surfaceColor, opacity: disabled ? 0.55 : 1 }}
      onClick={(e) => {
        if (!(e.target as HTMLElement).closest('button')) shift(false);
      }}
    >
      <div className={styles.backdrop}>{children ?? <WorkshopGridBackdrop />}</div>

      {pins.length > 0 && (
        <div className={styles.clusterAnchor}>
          <motion.button
            type="button"
            className={styles.trigger}
            disabled={disabled}
            aria-label={active ? 'Close cluster' : `Show ${pins.length} actions`}
            aria-expanded={active}
            aria-controls={uid}
            ref={trigger}
            onClick={() => shift(!active)}
            initial={false}
            animate={{ width: active ? 34 : 68 + Math.min(3, pins.length) * 17, height: active ? 34 : 46 }}
            whileTap={disabled || reduced ? undefined : { scale: 0.93 }}
            transition={spring}
            style={{ background: surfaceColor }}
          >
            <AnimatePresence initial={false}>
              {active ? (
                <motion.span
                  className={styles.triggerInner}
                  key="close"
                  initial={{ opacity: 0, rotate: reduced ? 0 : -45 }}
                  animate={{ opacity: 1, rotate: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: reduced ? 0 : 0.14 }}
                >
                  <HugeiconsIcon icon={Cancel01Icon} size={17} strokeWidth={2} />
                </motion.span>
              ) : (
                <motion.span
                  className={styles.triggerInner}
                  key="count"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: reduced ? 0 : 0.14 }}
                >
                  <span className={styles.stackRow}>
                    {stack.slice(0, 3).map((p) => (
                      <span
                        className={styles.stackBadge}
                        key={p.id}
                        style={{ background: paint(p), boxShadow: `0 0 0 2px ${surfaceColor}` }}
                      >
                        {symbol(p)}
                      </span>
                    ))}
                  </span>
                  <span className={styles.countText}>{pins.length}</span>
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>

          <div id={uid}>
            {visible.map((pin, i) => {
              const angle = ((rotation - 90) / 180) * Math.PI + (i * Math.PI * 2) / visible.length;
              const x = Math.cos(angle) * radius;
              const y = Math.sin(angle) * radius;
              const hot = preview?.id === pin.id;
              const isChosen = selected === pin.id;
              const transition = { ...spring, delay: active && !reduced ? stagger * i : 0 };
              return (
                <div key={pin.id}>
                  {showLines && (
                    <motion.span
                      className={styles.spoke}
                      aria-hidden="true"
                      style={{ width: radius, rotate: `${angle}rad`, background: 'var(--border-strong, #52525b)' }}
                      initial={false}
                      animate={{ scaleX: active ? 1 : 0, opacity: active ? (hot ? 0.95 : 0.45) : 0 }}
                      transition={transition}
                    />
                  )}
                  <motion.button
                    type="button"
                    data-place={pin.id}
                    className={styles.pinBtn}
                    aria-label={pin.title}
                    aria-pressed={isChosen}
                    aria-hidden={!active}
                    disabled={disabled || !active}
                    initial={false}
                    animate={{
                      x: active ? x : 0,
                      y: active ? y : 0,
                      opacity: active ? 1 : 0,
                      scale: !active ? 0.5 : hot ? 1.14 : 1,
                    }}
                    transition={{ ...transition, scale: spring }}
                    whileTap={reduced || disabled ? undefined : { scale: 0.94 }}
                    style={{
                      background: paint(pin),
                      width: pinSize,
                      height: pinSize,
                      pointerEvents: active ? 'auto' : 'none',
                      zIndex: hot ? 3 : 2,
                    }}
                    onPointerEnter={(e) => {
                      if (!disabled && e.pointerType !== 'touch') setPeek(pin.id);
                    }}
                    onPointerLeave={() => setPeek(null)}
                    onFocus={() => setPeek(pin.id)}
                    onBlur={() => setPeek(null)}
                    onClick={() => {
                      const alreadySelected = selected === pin.id;
                      if (value === undefined) setLocal(pin.id);
                      onChange?.(pin.id);
                      setPeek(pin.id);
                      if (alreadySelected && onConfirmAction) {
                        onConfirmAction(pin.id);
                      }
                    }}
                  >
                    {symbol(pin)}
                    {isChosen && (
                      <span className={styles.chosenTick} style={{ background: surfaceColor, color: inkColor }}>
                        <HugeiconsIcon icon={Tick02Icon} size={12} strokeWidth={2.5} />
                      </span>
                    )}
                  </motion.button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {active && pages > 1 && (
        <button
          type="button"
          className={styles.moreBtn}
          style={{ background: surfaceColor }}
          disabled={disabled}
          onClick={() => {
            setPage((page + 1) % pages);
            setPeek(null);
          }}
        >
          {moreLabel} ({(page % pages) + 1}/{pages})
        </button>
      )}

      <AnimatePresence>
        {active && showDetails && preview && (
          <motion.button
            type="button"
            key="detail"
            className={`${styles.detailCard} ${onConfirmAction ? styles.detailClickable : ''}`}
            style={{ background: surfaceColor, color: inkColor }}
            onClick={() => onConfirmAction?.(preview.id)}
            initial={{ opacity: 0, y: reduced ? 0 : 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reduced ? 0 : 8 }}
            transition={{ duration: reduced ? 0 : 0.16 }}
          >
            <span className={styles.detailIcon} style={{ background: paint(preview) }}>
              {symbol(preview)}
            </span>
            <motion.div
              key={preview.id}
              className={styles.detailCopy}
              initial={{ opacity: reduced ? 1 : 0.45, x: reduced ? 0 : 4 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: reduced ? 0 : 0.14 }}
            >
              <span className={styles.detailTitle}>{preview.title}</span>
              {preview.detail && <span className={styles.detailSub}>{preview.detail}</span>}
            </motion.div>
            {onConfirmAction && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 26,
                  height: 26,
                  borderRadius: '50%',
                  backgroundColor: 'var(--accent-red)',
                  color: '#FFFFFF',
                  flexShrink: 0,
                }}
              >
                <ArrowRight size={13} />
              </span>
            )}
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}

function WorkshopGridBackdrop() {
  const pattern = useId();
  return (
    <svg viewBox="0 0 360 280" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <pattern id={pattern} width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M 24 0 L 0 0 0 24" fill="none" stroke="var(--border-subtle)" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="360" height="280" fill="var(--bg-surface-elevated)" />
      <rect width="360" height="280" fill={`url(#${pattern})`} />
      <circle cx="180" cy="115" r="78" fill="none" stroke="var(--accent-red-border)" strokeWidth="1.2" strokeDasharray="4 4" />
      <circle cx="180" cy="115" r="118" fill="none" stroke="var(--border-subtle)" strokeWidth="1" />
    </svg>
  );
}
