'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Plus,
  X,
  Users,
  UserCheck,
  FileText,
  ShoppingBag,
  Cpu,
  Disc,
  ShieldCheck,
  FlaskConical,
  DollarSign,
  CheckSquare,
} from 'lucide-react';
import styles from './RadialQuickAdd.module.css';

export interface RadialQuickAction {
  id: string;
  label: string;
  detail: string;
  color: string;
  icon: React.ReactNode;
}

const ACTIONS: RadialQuickAction[] = [
  { id: 'lead', label: 'CRM Lead', detail: 'Capture lead', color: '#3b82f6', icon: <Users size={17} /> },
  { id: 'customer', label: 'Customer', detail: 'Add B2B client', color: '#10b981', icon: <UserCheck size={17} /> },
  { id: 'quote', label: 'Quotation', detail: 'Build quote PDF', color: '#f59e0b', icon: <FileText size={17} /> },
  { id: 'order', label: 'Order', detail: 'Book production', color: '#8b5cf6', icon: <ShoppingBag size={17} /> },
  { id: 'printjob', label: 'Print Job', detail: 'Queue to printer', color: '#DC143C', icon: <Cpu size={17} /> },
  { id: 'spool', label: 'Spool', detail: 'Add filament', color: '#ec4899', icon: <Disc size={17} /> },
  { id: 'qc', label: 'QC Log', detail: 'Record check', color: '#14b8a6', icon: <ShieldCheck size={17} /> },
  { id: 'rnd', label: 'R&D Trial', detail: 'Log experiment', color: '#a855f7', icon: <FlaskConical size={17} /> },
  { id: 'expense', label: 'Expense', detail: 'Record cost', color: '#eab308', icon: <DollarSign size={17} /> },
  { id: 'task', label: 'Task', detail: 'Assign work', color: '#06b6d4', icon: <CheckSquare size={17} /> },
];

interface RadialQuickAddProps {
  onSelectAction: (actionId: string) => void;
}

export function RadialQuickAdd({ onSelectAction }: RadialQuickAddProps) {
  const [open, setOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const reduced = useReducedMotion();

  const ringRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const movedRef = useRef(false);
  const startPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const downTimeRef = useRef<number>(0);
  const activeIdRef = useRef<string | null>(null);

  useEffect(() => {
    const updateSize = () => setIsMobile(window.innerWidth <= 640);
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  const radius = isMobile ? 100 : 114;
  const pinSize = isMobile ? 38 : 42;

  const getPinCoords = (index: number) => {
    const angle = -Math.PI / 2 + (index * Math.PI * 2) / ACTIONS.length;
    return {
      angle,
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
    };
  };

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      if (!draggingRef.current) return;

      const dxStart = e.clientX - startPosRef.current.x;
      const dyStart = e.clientY - startPosRef.current.y;
      if (Math.hypot(dxStart, dyStart) > 14) {
        movedRef.current = true;
      }

      const ringEl = ringRef.current;
      if (!ringEl) return;
      const rect = ringEl.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const relX = e.clientX - centerX;
      const relY = e.clientY - centerY;
      const distFromRingCenter = Math.hypot(relX, relY);

      // Inside center cancel zone or too far below trigger -> clear selection
      if (distFromRingCenter < 34 || e.clientY > startPosRef.current.y + 12) {
        activeIdRef.current = null;
        setActiveId(null);
        return;
      }

      let bestId: string | null = null;
      let bestDist = Infinity;

      ACTIONS.forEach((act, idx) => {
        const { x, y } = getPinCoords(idx);
        const dist = Math.hypot(relX - x, relY - y);
        if (dist < bestDist) {
          bestDist = dist;
          bestId = act.id;
        }
      });

      const resolved = bestDist < (isMobile ? 54 : 62) ? bestId : null;
      activeIdRef.current = resolved;
      setActiveId(resolved);
    };

    const handlePointerUp = () => {
      if (!draggingRef.current) return;
      draggingRef.current = false;

      const chosen = activeIdRef.current;
      const elapsed = Date.now() - downTimeRef.current;

      if (chosen && (movedRef.current || elapsed > 220)) {
        setOpen(false);
        setActiveId(null);
        activeIdRef.current = null;
        onSelectAction(chosen);
      } else if (movedRef.current) {
        // Released outside all action pins after dragging -> close cleanly
        setOpen(false);
        setActiveId(null);
        activeIdRef.current = null;
      }
      // If it was a short tap without dragging, leave open so user can tap any pin in the circle
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  });

  const handleTriggerPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    if (open) {
      // Tapping X button closes an already-open ring
      draggingRef.current = false;
      setOpen(false);
      setActiveId(null);
      activeIdRef.current = null;
      return;
    }

    draggingRef.current = true;
    movedRef.current = false;
    downTimeRef.current = Date.now();
    startPosRef.current = { x: e.clientX, y: e.clientY };
    activeIdRef.current = null;
    setActiveId(null);
    setOpen(true);
  };

  const activeAction = ACTIONS.find((a) => a.id === activeId);
  const spring = reduced ? { duration: 0 } : { type: 'spring' as const, duration: 0.36, bounce: 0.24 };

  return (
    <div className="floating-quickadd-wrap no-print">
      <AnimatePresence>
        {open && (
          <motion.div
            key="backdrop"
            className={styles.backdrop}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.16 }}
            onClick={() => {
              setOpen(false);
              setActiveId(null);
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && (
          <div ref={ringRef} className={styles.ringStage} role="menu" aria-label="Quick Add Radial Menu">
            <motion.div
              className={styles.ringOrbit}
              style={{ width: radius * 2 + pinSize + 18, height: radius * 2 + pinSize + 18 }}
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.4, opacity: 0 }}
              transition={spring}
            />

            {ACTIONS.map((act, idx) => {
              const { angle, x, y } = getPinCoords(idx);
              const isHot = activeId === act.id;
              return (
                <React.Fragment key={act.id}>
                  <motion.span
                    className={styles.spoke}
                    style={{
                      width: radius,
                      rotate: `${angle}rad`,
                      background: isHot ? act.color : undefined,
                    }}
                    initial={{ scaleX: 0, opacity: 0 }}
                    animate={{ scaleX: 1, opacity: isHot ? 0.95 : 0.4 }}
                    exit={{ scaleX: 0, opacity: 0 }}
                    transition={{ ...spring, delay: reduced ? 0 : idx * 0.015 }}
                  />
                  <motion.button
                    type="button"
                    role="menuitem"
                    aria-label={act.label}
                    className={styles.pinBtn}
                    style={{
                      width: pinSize,
                      height: pinSize,
                      marginLeft: -pinSize / 2,
                      marginTop: -pinSize / 2,
                      background: act.color,
                      zIndex: isHot ? 5 : 2,
                      boxShadow: isHot
                        ? `0 0 0 3px #ffffff, 0 10px 24px ${act.color}88`
                        : undefined,
                    }}
                    initial={{ x: 0, y: 120, scale: 0.35, opacity: 0 }}
                    animate={{
                      x,
                      y,
                      scale: isHot ? 1.24 : 1,
                      opacity: 1,
                    }}
                    exit={{ x: 0, y: 120, scale: 0.35, opacity: 0 }}
                    transition={{ ...spring, delay: reduced ? 0 : idx * 0.016 }}
                    onPointerEnter={(e) => {
                      if (e.pointerType !== 'touch') setActiveId(act.id);
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpen(false);
                      setActiveId(null);
                      onSelectAction(act.id);
                    }}
                  >
                    {act.icon}
                    {isHot && <span className={styles.pinLabel}>{act.label}</span>}
                  </motion.button>
                </React.Fragment>
              );
            })}

            <motion.div
              className={styles.centerHub}
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.7, opacity: 0 }}
              transition={spring}
            >
              <span
                className={styles.centerTitle}
                style={{ color: activeAction ? activeAction.color : 'var(--text-primary)' }}
              >
                {activeAction ? activeAction.label : 'Quick Add'}
              </span>
              <span className={styles.centerHint}>
                {activeAction ? activeAction.detail : 'Drag & release'}
              </span>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className={styles.triggerWrap}>
        <button
          type="button"
          className={`${styles.triggerBtn} ${open ? styles.triggerBtnActive : ''}`}
          onPointerDown={handleTriggerPointerDown}
          title="Press & hold to drag Quick Add, or tap"
          aria-label={open ? 'Close Quick Add menu' : 'Quick Add (Hold & drag or tap)'}
          aria-expanded={open}
        >
          {open ? <X size={21} /> : <Plus size={22} />}
        </button>
      </div>
    </div>
  );
}

export default RadialQuickAdd;
