'use client';

/*
 * From Uiverse.io by CacaceRoberto - https://uiverse.io/CacaceRoberto/horrible-swan-62
 * MIT License, Copyright (c) CacaceRoberto (Roberto)
 */

import React from 'react';
import styles from './ThemeSkySwitch.module.css';

interface ThemeSkySwitchProps {
  theme: 'light' | 'dark';
  onToggle: (next: 'light' | 'dark') => void;
  variant?: 'pill' | 'circle';
}

export function ThemeSkySwitch({ theme, onToggle, variant = 'pill' }: ThemeSkySwitchProps) {
  const isLight = theme === 'light';
  const isCircle = variant === 'circle';

  return (
    <label
      className={`${styles.switch} ${isCircle ? styles.circle : ''}`}
      title={isLight ? 'Switch to Dark Theme' : 'Switch to Light Theme'}
      aria-label="Toggle Light and Dark Theme"
    >
      <input
        type="checkbox"
        className={styles.input}
        checked={isLight}
        onChange={(e) => onToggle(e.target.checked ? 'light' : 'dark')}
      />
      <span className={styles.slider}>
        <div className={styles.moonsHole}>
          <div className={styles.moonHole} />
          <div className={styles.moonHole} />
          <div className={styles.moonHole} />
        </div>
        <div className={styles.blackClouds}>
          <div className={styles.blackCloud} />
          <div className={styles.blackCloud} />
          <div className={styles.blackCloud} />
        </div>
        <div className={styles.clouds}>
          <div className={styles.cloud} />
          <div className={styles.cloud} />
          <div className={styles.cloud} />
          <div className={styles.cloud} />
          <div className={styles.cloud} />
          <div className={styles.cloud} />
          <div className={styles.cloud} />
        </div>
        <div className={styles.stars}>
          {[0, 1, 2, 3, 4].map((idx) => (
            <svg key={idx} className={styles.star} viewBox="0 0 20 20">
              <path d="M 0 10 C 10 10,10 10 ,0 10 C 10 10 , 10 10 , 10 20 C 10 10 , 10 10 , 20 10 C 10 10 , 10 10 , 10 0 C 10 10,10 10 ,0 10 Z" />
            </svg>
          ))}
        </div>
      </span>
    </label>
  );
}

export default ThemeSkySwitch;
