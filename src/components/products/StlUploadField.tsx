'use client';

import React, { useRef, useState } from 'react';
import { UploadCloud, FileBox, Trash2, ExternalLink, RefreshCw, AlertCircle, CheckCircle2 } from 'lucide-react';

interface StlUploadFieldProps {
  stlFileUrl: string;
  onChange: (nextUrl: string, meta?: { filename?: string; size?: number }) => void;
}

const MAX_STL_BYTES = 25 * 1024 * 1024;

export function StlUploadField({ stlFileUrl, onChange }: StlUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [metaInfo, setMetaInfo] = useState<{ filename?: string; size?: number } | null>(null);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);

    if (!file.name.toLowerCase().endsWith('.stl')) {
      setError('Invalid file format. Please select a valid .stl 3D model file.');
      return;
    }
    if (file.size <= 0) {
      setError('Selected STL file is empty.');
      return;
    }
    if (file.size > MAX_STL_BYTES) {
      setError(`STL file exceeds 25MB limit (${(file.size / (1024 * 1024)).toFixed(1)}MB).`);
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('kind', 'stl');

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to upload STL file');
      }
      setMetaInfo({ filename: data.filename, size: data.size });
      onChange(data.url, { filename: data.filename, size: data.size });
    } catch (err: any) {
      setError(err.message || 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleRemove = async () => {
    setError(null);
    const current = stlFileUrl;
    onChange('');
    setMetaInfo(null);
    if (current && current.startsWith('/api/models/')) {
      fetch(`/api/upload?url=${encodeURIComponent(current)}`, { method: 'DELETE' }).catch(() => {});
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <input
        ref={inputRef}
        type="file"
        accept=".stl"
        style={{ display: 'none' }}
        onChange={(e) => handleFile(e.target.files?.[0])}
      />

      {!stlFileUrl ? (
        <div
          onClick={() => !uploading && inputRef.current?.click()}
          style={{
            border: '1.5px dashed var(--border-subtle)',
            borderRadius: 10,
            padding: '16px 14px',
            backgroundColor: 'var(--bg-surface)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            cursor: uploading ? 'wait' : 'pointer',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <UploadCloud size={20} color="var(--accent-red)" />
            <div>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                {uploading ? 'Uploading STL model...' : 'Upload Product STL File (.stl)'}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                Stored in shared CAD storage &bull; Max 25 MB &bull; Enables live 3D viewer on Website
              </div>
            </div>
          </div>
          <span className="btn btn-secondary btn-sm" style={{ pointerEvents: 'none' }}>
            {uploading ? 'Uploading...' : 'Choose .STL'}
          </span>
        </div>
      ) : (
        <div
          style={{
            border: '1px solid var(--border-subtle)',
            borderRadius: 10,
            padding: '10px 12px',
            backgroundColor: 'var(--bg-surface)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <FileBox size={18} color="var(--accent-red)" />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <CheckCircle2 size={13} color="#22c55e" />
                <span>{metaInfo?.filename || 'Uploaded STL Model'}</span>
                {metaInfo?.size ? (
                  <span style={{ fontSize: 10.5, fontWeight: 500, color: 'var(--text-muted)' }}>
                    ({(metaInfo.size / 1024).toFixed(1)} KB)
                  </span>
                ) : null}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'monospace', wordBreak: 'break-all' }}>
                {stlFileUrl}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <a
              href={stlFileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary btn-sm"
              title="Download / verify STL"
            >
              <ExternalLink size={12} /> Download
            </a>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
              className="btn btn-secondary btn-sm"
            >
              <RefreshCw size={12} className={uploading ? 'animate-spin' : ''} /> Replace
            </button>
            <button
              type="button"
              onClick={handleRemove}
              className="btn btn-secondary btn-sm"
              style={{ color: 'var(--accent-red)' }}
              title="Remove STL file"
            >
              <Trash2 size={12} /> Remove
            </button>
          </div>
        </div>
      )}

      {error && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: 'var(--accent-red)' }}>
          <AlertCircle size={13} />
          <span>{error}</span>
        </div>
      )}

      <div>
        <label style={{ fontSize: 11, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
          Or enter external STL URL / path manually
        </label>
        <input
          type="text"
          className="form-control input"
          value={stlFileUrl}
          onChange={(e) => {
            setError(null);
            onChange(e.target.value);
          }}
          placeholder="/api/models/stl_... or https://.../part.stl"
          style={{ fontSize: 12 }}
        />
      </div>
    </div>
  );
}
