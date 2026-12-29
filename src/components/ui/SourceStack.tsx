'use client';

import { useState, useId, useRef, useEffect, type CSSProperties, type ReactNode } from 'react';
import Link from 'next/link';
import { motion, useReducedMotion, AnimatePresence } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowDown01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  ArrowUpRight01Icon,
  ReactIcon,
} from '@hugeicons/core-free-icons';
import styles from './SourceStack.module.css';

export interface Citation {
  id?: string;
  title: string;
  href: string;
  publisher: string;
  excerpt?: string;
  meta?: string;
  isRead?: boolean;
  icon?: ReactNode;
  color?: string;
}

export interface SourceStackProps {
  sources?: readonly Citation[];
  defaultOpen?: boolean;
  defaultIndex?: number;
  collapseOnOutsideClick?: boolean;
  onOpenChange?: (open: boolean) => void;
  onSourceChange?: (index: number, source: Citation) => void;
  onSourceClick?: (source: Citation) => void;
  label?: string;
  showExcerpt?: boolean;
  newTab?: boolean;
  iconSize?: number;
  overlap?: number;
  width?: number | string;
  radius?: number;
  duration?: number;
  surfaceColor?: string;
  color?: string;
  className?: string;
  style?: CSSProperties;
}

const examples: Citation[] = [
  {
    publisher: 'Print Farm',
    title: 'All printers nominal',
    href: '/printers',
    excerpt: 'No unacknowledged machine warnings detected across studio racks.',
    color: '#059669',
    icon: <HugeiconsIcon icon={ReactIcon} size="72%" color="#ffffff" strokeWidth={1.75} aria-hidden="true" />,
  },
];

export default function SourceStack({
  sources = examples,
  defaultOpen = false,
  defaultIndex = 0,
  collapseOnOutsideClick = true,
  onOpenChange,
  onSourceChange,
  onSourceClick,
  label = 'Alerts',
  showExcerpt = true,
  newTab = false,
  iconSize = 30,
  overlap = 9,
  width = 360,
  radius = 20,
  duration = 340,
  surfaceColor = 'var(--bg-surface-elevated)',
  color = 'var(--text-primary)',
  className = '',
  style,
}: SourceStackProps = {}) {
  const [expanded, setExpanded] = useState(defaultOpen);
  const [active, setActive] = useState(defaultIndex);
  const [direction, setDirection] = useState(1);
  const ref = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const count = sources.length;
  const index = Math.max(0, Math.min(active, count - 1));
  const selected = sources[index];
  const open = expanded && count > 0;
  const limit = Math.min(3, count);
  const first = Math.max(0, Math.min(index - 1, count - limit));
  const size = Math.max(22, Math.min(iconSize, 40));
  const step = size - Math.min(size * 0.6, Math.max(0, overlap));
  const reduce = useReducedMotion();
  const time = reduce ? 0 : Math.max(duration, 0) / 1000;
  const spring = time ? { type: 'spring' as const, duration: time, bounce: 0 } : { duration: 0 };
  const fade = { duration: time * 0.55 };

  const toggle = (next: boolean) => {
    setExpanded(next);
    onOpenChange?.(next);
  };

  const select = (next: number, dir: number, focus = false) => {
    const target = (count + next) % count;
    if (target === index) return;
    setDirection(dir);
    setActive(target);
    onSourceChange?.(target, sources[target]);
    if (focus)
      requestAnimationFrame(() =>
        ref.current?.querySelector<HTMLButtonElement>(`[data-source="${target}"]`)?.focus({ preventScroll: true })
      );
  };

  useEffect(() => {
    if (!open || !collapseOnOutsideClick) return;
    const node = ref.current;
    if (!node) return;
    const outside = (e: PointerEvent) => {
      if (!node.contains(e.target as Node)) {
        setExpanded(false);
        onOpenChange?.(false);
      }
    };
    const doc = node.ownerDocument;
    doc.addEventListener('pointerdown', outside);
    return () => doc.removeEventListener('pointerdown', outside);
  }, [open, collapseOnOutsideClick, onOpenChange]);

  if (!selected) return null;
  const closedWidth = size + step * (limit - 1);
  const href = /^(?:https?:\/\/|\/(?!\/)|#|\.\.?\/)/i.test(selected.href.trim()) ? selected.href : undefined;

  return (
    <div
      ref={ref}
      className={`${styles.root} ${className}`}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.preventDefault();
          toggle(false);
          trigger.current?.focus();
          return;
        }
        if (!open || !['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
        e.preventDefault();
        const dir = e.key === 'ArrowRight' || e.key === 'End' ? 1 : -1;
        select(
          e.key === 'Home' ? 0 : e.key === 'End' ? count - 1 : index + dir,
          dir,
          (e.target as HTMLElement).hasAttribute('data-source')
        );
      }}
      style={
        {
          '--ss-bg': surfaceColor,
          '--ss-ink': color,
          '--ss-size': `${size}px`,
          '--ss-radius': `${radius}px`,
          width,
          ...style,
        } as CSSProperties
      }
    >
      <motion.div
        className={styles.shell}
        initial={false}
        animate={{
          width: open ? '100%' : `${closedWidth + 148}px`,
          borderRadius: open ? radius : Math.min(radius, (size + 20) / 2),
        }}
        transition={spring}
      >
        <div className={styles.headerRow}>
          <button
            type="button"
            ref={trigger}
            className={styles.trigger}
            aria-expanded={open}
            aria-controls={id}
            aria-label={open ? 'Collapse alerts' : `${count} ${label}`}
            onClick={() => toggle(!open)}
          >
            <motion.span
              className={styles.countLabel}
              aria-hidden="true"
              style={{ paddingLeft: closedWidth + 12 }}
              initial={false}
              animate={{ opacity: open ? 0 : 1, x: open ? 10 : 0 }}
              transition={{ duration: time * 0.28, delay: open ? 0 : time * 0.32 }}
            >
              {count} {label}
            </motion.span>
            <motion.span
              className={styles.chevronWrap}
              initial={false}
              animate={{ rotate: open ? 180 : 0 }}
              transition={spring}
            >
              <HugeiconsIcon icon={ArrowDown01Icon} size={17} strokeWidth={1.9} aria-hidden="true" />
            </motion.span>
          </button>

          {sources.slice(first, first + limit).map((source, i) => {
            const n = first + i;
            const chosen = n === index;
            return (
              <motion.button
                type="button"
                key={source.href + n}
                className={styles.sourceDotBtn}
                data-source={n}
                aria-label={source.publisher}
                aria-hidden={!open}
                disabled={!open}
                tabIndex={chosen && open ? 0 : -1}
                aria-pressed={chosen}
                style={{ zIndex: limit - i, pointerEvents: open ? 'auto' : 'none' }}
                initial={false}
                animate={{
                  x: i * (open ? size + 8 : step),
                  scale: open && !chosen ? 0.9 : 1,
                  opacity: open && !chosen ? 0.65 : 1,
                }}
                whileHover={!reduce && open ? { scale: 1.04, opacity: 1 } : undefined}
                whileTap={reduce ? undefined : { scale: 0.92 }}
                transition={spring}
                onClick={() => select(n, Math.sign(n - index))}
              >
                <span
                  className={styles.sourceDotInner}
                  style={{ background: source.color ?? '#DC143C' }}
                  aria-hidden="true"
                >
                  {source.icon ?? source.publisher.slice(0, 1).toUpperCase()}
                </span>
                <motion.span
                  className={styles.activeBar}
                  aria-hidden="true"
                  initial={false}
                  animate={{ scaleX: open && chosen ? 1 : 0 }}
                  transition={spring}
                />
              </motion.button>
            );
          })}

          <motion.div
            className={styles.navGroup}
            aria-hidden={!open || count === 1}
            initial={false}
            inert={!open || count === 1}
            animate={{ opacity: open && count > 1 ? 1 : 0, x: open ? 0 : 10 }}
            transition={{ duration: time * 0.32, delay: open ? time * 0.26 : 0 }}
          >
            <button
              type="button"
              className={styles.navBtn}
              aria-label="Previous alert"
              onClick={() => select(index - 1, -1)}
            >
              <HugeiconsIcon icon={ArrowLeft01Icon} size={17} strokeWidth={1.9} aria-hidden="true" />
            </button>
            <button
              type="button"
              className={styles.navBtn}
              aria-label="Next alert"
              onClick={() => select(index + 1, 1)}
            >
              <HugeiconsIcon icon={ArrowRight01Icon} size={17} strokeWidth={1.9} aria-hidden="true" />
            </button>
          </motion.div>
        </div>

        <motion.div
          id={id}
          className={styles.collapseGrid}
          aria-hidden={!open}
          initial={false}
          animate={{ gridTemplateRows: open ? '1fr' : '0fr', opacity: open ? 1 : 0 }}
          transition={{ ...spring, opacity: fade }}
          inert={!open}
        >
          <div className={styles.collapseInner}>
            <div className={styles.previewCard}>
              {href && href.startsWith('/') && !newTab ? (
                <Link
                  className={styles.previewLink}
                  href={href}
                  aria-live="polite"
                  onClick={() => onSourceClick?.(selected)}
                >
                  <AnimatePresence mode="popLayout" initial={false} custom={direction}>
                    <motion.span
                      key={index}
                      className={styles.previewContent}
                      custom={direction}
                      initial={{ opacity: 0, x: reduce ? 0 : direction * 26 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit="leave"
                      variants={{
                        leave: (dir: number) => ({
                          opacity: 0,
                          x: reduce ? 0 : -dir * 22,
                          pointerEvents: 'none',
                          transition: { duration: time * 0.36 },
                        }),
                      }}
                      transition={{ ...spring, opacity: fade }}
                    >
                      <span className={styles.metaRow}>
                        <span>{selected.publisher}</span>
                        <span>
                          {selected.meta ? `${selected.meta} · ` : ''}
                          {index + 1} / {count}
                        </span>
                      </span>
                      <span className={styles.titleRow}>
                        <span>{selected.title}</span>
                        <span className={styles.arrowIcon}>
                          <HugeiconsIcon icon={ArrowUpRight01Icon} size={17} strokeWidth={1.9} aria-hidden="true" />
                        </span>
                      </span>
                      {showExcerpt && selected.excerpt && (
                        <span className={styles.excerpt}>{selected.excerpt}</span>
                      )}
                    </motion.span>
                  </AnimatePresence>
                </Link>
              ) : (
                <a
                  className={styles.previewLink}
                  href={href}
                  target={newTab ? '_blank' : undefined}
                  rel={newTab ? 'noopener noreferrer' : undefined}
                  aria-live="polite"
                  onClick={() => onSourceClick?.(selected)}
                >
                  <AnimatePresence mode="popLayout" initial={false} custom={direction}>
                    <motion.span
                      key={index}
                      className={styles.previewContent}
                      custom={direction}
                      initial={{ opacity: 0, x: reduce ? 0 : direction * 26 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit="leave"
                      variants={{
                        leave: (dir: number) => ({
                          opacity: 0,
                          x: reduce ? 0 : -dir * 22,
                          pointerEvents: 'none',
                          transition: { duration: time * 0.36 },
                        }),
                      }}
                      transition={{ ...spring, opacity: fade }}
                    >
                      <span className={styles.metaRow}>
                        <span>{selected.publisher}</span>
                        <span>
                          {selected.meta ? `${selected.meta} · ` : ''}
                          {index + 1} / {count}
                        </span>
                      </span>
                      <span className={styles.titleRow}>
                        <span>{selected.title}</span>
                        <span className={styles.arrowIcon}>
                          <HugeiconsIcon icon={ArrowUpRight01Icon} size={17} strokeWidth={1.9} aria-hidden="true" />
                        </span>
                      </span>
                      {showExcerpt && selected.excerpt && (
                        <span className={styles.excerpt}>{selected.excerpt}</span>
                      )}
                    </motion.span>
                  </AnimatePresence>
                </a>
              )}
            </div>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
