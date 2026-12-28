'use client';

/*
 * From Uiverse.io by chase2k25 - https://uiverse.io/chase2k25/plastic-kangaroo-51
 * MIT License, Copyright (c) chase2k25 (chandu.exe)
 */

import React from 'react';
import styles from './GstClawSwitch.module.css';

interface GstClawSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  sizePx?: number;
  ariaLabel?: string;
}

export function GstClawSwitch({
  checked,
  onChange,
  sizePx = 5,
  ariaLabel = 'Toggle GST Mode',
}: GstClawSwitchProps) {
  return (
    <label
      className={styles.wrapper}
      style={{ fontSize: `${sizePx}px` }}
      aria-label={ariaLabel}
      title={ariaLabel}
    >
      <input
        type="checkbox"
        className={styles.input}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <div className={styles.track}>
        <div className={styles.slot}>
          <div className={styles.slotFill} />
        </div>

        <div className={styles.core}>
          <div className={styles.coreGear} />
          <div className={styles.coreInner} />
        </div>

        <div className={styles.machineWrapper}>
          <div className={styles.machineArm}>
            <div className={styles.machineArmDetail} />
          </div>
          <div className={`${styles.pincer} ${styles.pincerTop}`} />
          <div className={`${styles.pincer} ${styles.pincerBottom}`} />
          <div className={styles.machineJoint}>
            <div className={styles.machineJointPin} />
          </div>
        </div>
      </div>
    </label>
  );
}

export default GstClawSwitch;
