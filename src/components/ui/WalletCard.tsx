'use client';

/*
 * From Uiverse.io by byllzz - https://uiverse.io/byllzz/rude-bat-50
 * MIT License, Copyright (c) byllzz (Bilal Malik)
 */

import React from 'react';
import styles from './WalletCard.module.css';

interface WalletCardProps {
  totalBalance?: string;
  balanceLabel?: string;
  billedDisplay?: string;
  collectedDisplay?: string;
  receivableDisplay?: string;
  holderName?: string;
  businessName?: string;
  email?: string;
}

export function WalletCard({
  totalBalance = '₹0',
  balanceLabel = 'Net Operating Balance',
  billedDisplay = '₹0',
  collectedDisplay = '₹0',
  receivableDisplay = '₹0',
  holderName = 'LAYERS 3D',
  businessName = 'STUDIO TREASURY',
  email = 'accounts@layers3d',
}: WalletCardProps) {
  return (
    <div className={styles.wrapper}>
      <div className={styles.wallet}>
        <div className={styles.walletBack} />

        {/* Card 1: Billed Revenue */}
        <div className={`${styles.card} ${styles.stripe}`}>
          <div className={styles.cardInner}>
            <div className={styles.cardTop}>
              <span>Invoiced</span>
              <div className={styles.chip} />
            </div>
            <div className={styles.cardBottom}>
              <div className={styles.cardInfo}>
                <span className={styles.label}>Account</span>
                <span className={styles.value}>{holderName}</span>
              </div>
              <div className={styles.cardNumberWrapper}>
                <span className={styles.hiddenStars}>**** BILLED</span>
                <span className={styles.cardNumber}>{billedDisplay}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Card 2: Collected Payments */}
        <div className={`${styles.card} ${styles.wise}`}>
          <div className={styles.cardInner}>
            <div className={styles.cardTop}>
              <span>Collected</span>
              <div className={styles.chip} />
            </div>
            <div className={styles.cardBottom}>
              <div className={styles.cardInfo}>
                <span className={styles.label}>Business</span>
                <span className={styles.value}>{businessName}</span>
              </div>
              <div className={styles.cardNumberWrapper}>
                <span className={styles.hiddenStars}>**** PAID</span>
                <span className={styles.cardNumber}>{collectedDisplay}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Card 3: Receivables */}
        <div className={`${styles.card} ${styles.paypal}`}>
          <div className={styles.cardInner}>
            <div className={styles.cardTop}>
              <span>
                Receivable<b style={{ color: '#0079C1' }}>s</b>
              </span>
              <div className={styles.chip} />
            </div>
            <div className={styles.cardBottom}>
              <div className={styles.cardInfo}>
                <span className={styles.label}>Ledger</span>
                <span className={styles.value}>{email}</span>
              </div>
              <div className={styles.cardNumberWrapper}>
                <span className={styles.hiddenStars}>**** DUE</span>
                <span className={styles.cardNumber}>{receivableDisplay}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Front Stitched Saddle-Tan Leather Pocket */}
        <div className={styles.pocket}>
          <svg className={styles.pocketSvg} viewBox="0 0 280 160" fill="none">
            <defs>
              <linearGradient id="tanLeatherGrad" x1="0" y1="0" x2="280" y2="160" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#BC8148" />
                <stop offset="52%" stopColor="#9E622E" />
                <stop offset="100%" stopColor="#7A481D" />
              </linearGradient>
              <linearGradient id="tanLeatherSheen" x1="0" y1="10" x2="0" y2="160" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="rgba(255,235,205,0.28)" />
                <stop offset="30%" stopColor="rgba(255,235,205,0)" />
                <stop offset="100%" stopColor="rgba(38,18,4,0.34)" />
              </linearGradient>
              <filter id="leatherGrain" x="0%" y="0%" width="100%" height="100%">
                <feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves="3" seed="11" result="noise" />
                <feColorMatrix
                  type="matrix"
                  values="1 0 0 0 0  0 0.78 0 0 0  0 0 0.52 0 0  0 0 0 0.14 0"
                  in="noise"
                  result="coloredNoise"
                />
                <feComposite operator="in" in2="SourceGraphic" />
              </filter>
            </defs>
            <path
              d="M 0 20 C 0 10, 5 10, 10 10 C 20 10, 25 25, 40 25 L 240 25 C 255 25, 260 10, 270 10 C 275 10, 280 10, 280 20 L 280 120 C 280 155, 260 160, 240 160 L 40 160 C 20 160, 0 155, 0 120 Z"
              fill="url(#tanLeatherGrad)"
            />
            <path
              d="M 0 20 C 0 10, 5 10, 10 10 C 20 10, 25 25, 40 25 L 240 25 C 255 25, 260 10, 270 10 C 275 10, 280 10, 280 20 L 280 120 C 280 155, 260 160, 240 160 L 40 160 C 20 160, 0 155, 0 120 Z"
              fill="#5D3310"
              filter="url(#leatherGrain)"
            />
            <path
              d="M 0 20 C 0 10, 5 10, 10 10 C 20 10, 25 25, 40 25 L 240 25 C 255 25, 260 10, 270 10 C 275 10, 280 10, 280 20 L 280 120 C 280 155, 260 160, 240 160 L 40 160 C 20 160, 0 155, 0 120 Z"
              fill="url(#tanLeatherSheen)"
            />
            <path
              d="M 8 22 C 8 16, 12 16, 15 16 C 23 16, 27 29, 40 29 L 240 29 C 253 29, 257 16, 265 16 C 268 16, 272 16, 272 22 L 272 120 C 272 150, 255 152, 240 152 L 40 152 C 25 152, 8 152, 8 120 Z"
              stroke="#EAD0A8"
              strokeWidth="1.6"
              strokeDasharray="6 4"
              strokeLinecap="round"
            />
          </svg>
          <div className={styles.pocketContent}>
            <div className={styles.balanceWrap}>
              <div className={styles.balanceStars}>******</div>
              <div className={styles.balanceReal}>{totalBalance}</div>
            </div>
            <div className={styles.balanceSub}>{balanceLabel}</div>
            <div className={styles.eyeIconWrapper}>
              <svg
                className={`${styles.eyeIcon} ${styles.eyeSlash}`}
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
                <line x1="3" y1="3" x2="21" y2="21" />
              </svg>
              <svg
                className={`${styles.eyeIcon} ${styles.eyeOpen}`}
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
