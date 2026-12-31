'use client';

import React, { useState } from 'react';
import { Palette, Sparkles, Check } from 'lucide-react';
import {
  BAMBU_FILAMENT_COLORS,
  BAMBU_FILAMENT_LINES,
  ProductColorConfig,
  ProductColorMode,
  formatBambuColorLabel,
} from '@/lib/bambu-colors';

interface Props {
  value: ProductColorConfig;
  onChange: (next: ProductColorConfig) => void;
}

const DEFAULT_MULTICOLOUR_HEXES = ['#DC143C', '#00AE42', '#0086D6', '#FEC600'];

export function ProductColorConfigField({ value, onChange }: Props) {
  const [selectedLine, setSelectedLine] = useState<string>('PLA Basic');
  const [showBambuQuickPick, setShowBambuQuickPick] = useState(false);

  const setMode = (mode: ProductColorMode) => {
    if (mode === 'SINGLE') {
      onChange({
        mode: 'SINGLE',
        singleColorName: value.singleColorName || 'Jade White',
        singleColorHex: value.singleColorHex || '#FFFFFF',
      });
    } else if (mode === 'MULTICOLOUR') {
      onChange({
        mode: 'MULTICOLOUR',
        multicolourLabel: value.multicolourLabel || 'Multicolour (AMS Multi-Filament)',
        multicolourHexes:
          value.multicolourHexes && value.multicolourHexes.length > 0
            ? value.multicolourHexes
            : DEFAULT_MULTICOLOUR_HEXES,
      });
    } else {
      onChange({ mode: 'CUSTOM' });
    }
  };

  const filteredSwatches = BAMBU_FILAMENT_COLORS.filter((s) => s.line === selectedLine);

  return (
    <div
      style={{
        padding: 14,
        borderRadius: 10,
        border: '1px solid var(--border-subtle)',
        backgroundColor: 'var(--bg-surface)',
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Palette size={14} color="var(--accent-red)" /> Product Colour Configuration
        </span>
        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Syncs directly to Website</span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
        {[
          { id: 'SINGLE' as const, label: 'Single Colour', hint: '1 fixed default colour' },
          { id: 'MULTICOLOUR' as const, label: 'Multicolour', hint: 'AMS / multi-filament print' },
          { id: 'CUSTOM' as const, label: 'Custom Colour', hint: 'Customer picks Bambu Lab' },
        ].map((opt) => {
          const active = value.mode === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setMode(opt.id)}
              style={{
                textAlign: 'left',
                padding: '9px 10px',
                borderRadius: 8,
                border: active ? '1.5px solid var(--accent-red)' : '1px solid var(--border-subtle)',
                backgroundColor: active ? 'rgba(220, 38, 38, 0.08)' : 'var(--bg-card)',
                color: 'var(--text-primary)',
                cursor: 'pointer',
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 700 }}>{opt.label}</div>
              <div style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 2 }}>{opt.hint}</div>
            </button>
          );
        })}
      </div>

      {value.mode === 'SINGLE' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 90px', gap: 10, alignItems: 'end' }}>
            <div>
              <label style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                Default Colour Name *
              </label>
              <input
                type="text"
                required
                className="form-control input"
                value={value.singleColorName || ''}
                onChange={(e) => onChange({ ...value, singleColorName: e.target.value })}
                placeholder="e.g. Jade White, Black, Matte Crimson"
              />
            </div>
            <div>
              <label style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                Swatch Hex
              </label>
              <input
                type="color"
                value={value.singleColorHex || '#000000'}
                onChange={(e) => onChange({ ...value, singleColorHex: e.target.value })}
                style={{ width: '100%', height: 38, padding: 2, borderRadius: 6, border: '1px solid var(--border-subtle)', backgroundColor: 'var(--bg-card)', cursor: 'pointer' }}
              />
            </div>
          </div>

          <div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setShowBambuQuickPick(!showBambuQuickPick)}
              style={{ fontSize: 11 }}
            >
              {showBambuQuickPick ? 'Hide Bambu Lab Quick Chart' : 'Pick from Bambu Lab Colour Chart'}
            </button>
            {showBambuQuickPick && (
              <div style={{ marginTop: 8, padding: 10, borderRadius: 8, border: '1px solid var(--border-subtle)', backgroundColor: 'var(--bg-card)' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                  {BAMBU_FILAMENT_LINES.map((line) => (
                    <button
                      key={line}
                      type="button"
                      onClick={() => setSelectedLine(line)}
                      className={`btn btn-sm ${selectedLine === line ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ fontSize: 10.5, padding: '3px 8px' }}
                    >
                      {line}
                    </button>
                  ))}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, maxHeight: 140, overflowY: 'auto' }}>
                  {filteredSwatches.map((sw) => {
                    const label = formatBambuColorLabel(sw);
                    const isPicked = value.singleColorName === label || value.singleColorName === sw.name;
                    return (
                      <button
                        key={sw.code}
                        type="button"
                        onClick={() =>
                          onChange({
                            mode: 'SINGLE',
                            singleColorName: sw.name,
                            singleColorHex: sw.hex,
                          })
                        }
                        title={`${sw.name} (${sw.code})`}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          padding: '4px 8px',
                          borderRadius: 999,
                          fontSize: 11,
                          border: isPicked ? '1.5px solid var(--accent-red)' : '1px solid var(--border-subtle)',
                          backgroundColor: 'var(--bg-surface)',
                          color: 'var(--text-primary)',
                          cursor: 'pointer',
                        }}
                      >
                        <span style={{ width: 11, height: 11, borderRadius: '50%', backgroundColor: sw.hex, border: '1px solid rgba(0,0,0,0.2)', display: 'inline-block' }} />
                        <span>{sw.name}</span>
                        {isPicked && <Check size={11} color="var(--accent-red)" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {value.mode === 'MULTICOLOUR' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div>
            <label style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
              Multicolour Label Shown to Customers
            </label>
            <input
              type="text"
              className="form-control input"
              value={value.multicolourLabel || 'Multicolour'}
              onChange={(e) => onChange({ ...value, multicolourLabel: e.target.value })}
              placeholder="Multicolour (AMS Multi-Filament)"
            />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, color: 'var(--text-muted)' }}>
            <span style={{ display: 'inline-flex', width: 18, height: 18, borderRadius: '50%', background: 'conic-gradient(#C12E1F, #FF6A13, #FEC600, #00AE42, #0086D6, #5E43B7, #C12E1F)', border: '1px solid rgba(0,0,0,0.15)' }} />
            <span>Website displays a dedicated Multicolour badge instead of single-colour swatches.</span>
          </div>
        </div>
      )}

      {value.mode === 'CUSTOM' && (
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 11.5, color: 'var(--text-secondary)', padding: '8px 10px', borderRadius: 8, backgroundColor: 'var(--bg-card)', border: '1px dashed var(--border-subtle)' }}>
          <Sparkles size={14} color="var(--accent-red)" style={{ marginTop: 2, flexShrink: 0 }} />
          <span>
            No predefined colour stored. Website product card &amp; product page hide any fake colour pills and let customers pick directly from the <strong>official Bambu Lab filament colour chart</strong>.
          </span>
        </div>
      )}
    </div>
  );
}
