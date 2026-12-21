import React, { useState } from 'react';
import { Copy, Trash2, Upload } from 'lucide-react';
import type { MediaAsset, SiteConfig } from '../../types';
import { apiRequest } from '../../lib/api';
import { useToast } from '../Toast';
import { ConfirmModal } from '../ConfirmModal';

interface ThemeMediaTabProps {
  draft: SiteConfig;
  media: MediaAsset[];
  onChange: (next: SiteConfig) => void;
  onRefreshMedia: () => Promise<void>;
}

export function ThemeMediaTab({
  draft,
  media,
  onChange,
  onRefreshMedia,
}: ThemeMediaTabProps) {
  const { push } = useToast();
  const [uploading, setUploading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<MediaAsset | null>(null);

  const setTheme = (patch: Partial<SiteConfig['theme']>) =>
    onChange({ ...draft, theme: { ...draft.theme, ...patch } });

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('label', file.name);
      await apiRequest('/api/admin/media/upload', { method: 'POST', body: fd });
      push('Asset uploaded to library', 'success');
      await onRefreshMedia();
    } catch (err: any) {
      push(err?.message || 'Upload failed', 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/api/admin/media/${deleteTarget.id}`, { method: 'DELETE' });
      push('Asset deleted', 'success');
      setDeleteTarget(null);
      await onRefreshMedia();
    } catch (err: any) {
      push(err?.message || 'Failed to delete asset', 'error');
    }
  };

  const colorFields: Array<{ key: keyof SiteConfig['theme']; label: string }> = [
    { key: 'bgPrimary', label: 'Void Black Background' },
    { key: 'bgSecondary', label: 'Obsidian Surface' },
    { key: 'neonBlue', label: 'Doom Emerald Aura' },
    { key: 'electricPink', label: 'Sovereign Gold Accent' },
    { key: 'purpleAccent', label: 'Deep Shadow Jade' },
  ];

  const inputCls =
    'w-full rounded-xl border border-white/12 bg-black/50 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#10E86B]/70';
  const labelCls =
    'font-mono-tech mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9aa3b8]';

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-syne text-xl font-bold text-white">
          Theme & Visual Assets
        </h2>
        <p className="text-xs text-[#9aa3b8]">
          Customize accent colors, background effects, hero banners, and uploaded media.
        </p>
      </div>

      {/* Theme Colors */}
      <div className="glass-panel space-y-5 rounded-2xl border border-white/10 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-sm font-bold tracking-wider text-[#10E86B]">
            DOOMSDAY COLOR SYSTEM
          </h3>
          <button
            type="button"
            onClick={() =>
              setTheme({
                bgPrimary: '#000000',
                bgSecondary: '#000000',
                neonBlue: '#10E86B',
                electricPink: '#C9A44C',
                purpleAccent: '#0B8A42',
              })
            }
            className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#9aa3b8] hover:text-white"
          >
            Reset Default Palette
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {colorFields.map(({ key, label }) => {
            const val = String(draft.theme[key]);
            return (
              <div key={key}>
                <label className={labelCls}>{label}</label>
                <div className="flex items-center gap-2.5">
                  <input
                    type="color"
                    value={val}
                    onChange={(e) => setTheme({ [key]: e.target.value } as any)}
                    className="h-10 w-12 cursor-pointer rounded-lg border border-white/15 bg-black/50"
                  />
                  <input
                    value={val}
                    onChange={(e) => setTheme({ [key]: e.target.value } as any)}
                    className={inputCls}
                  />
                </div>
              </div>
            );
          })}

          <div>
            <label className={labelCls}>Background Style</label>
            <select
              value={draft.theme.backgroundStyle}
              onChange={(e) =>
                setTheme({
                  backgroundStyle: e.target.value as SiteConfig['theme']['backgroundStyle'],
                })
              }
              className={inputCls}
            >
              <option value="grid-aurora" className="bg-[#050806]">Grid + Aurora</option>
              <option value="cyber-mesh" className="bg-[#050806]">Cyber Mesh</option>
              <option value="minimal" className="bg-[#050806]">Minimal Pure Black</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-6 pt-2">
          <label className="flex items-center gap-2.5 text-sm text-white/90">
            <input
              type="checkbox"
              checked={draft.theme.enableParticles}
              onChange={(e) => setTheme({ enableParticles: e.target.checked })}
              className="h-4 w-4 accent-[#10E86B]"
            />
            Ambient Background Particles
          </label>
          <label className="flex items-center gap-2.5 text-sm text-white/90">
            <input
              type="checkbox"
              checked={draft.theme.enable3D}
              onChange={(e) => setTheme({ enable3D: e.target.checked })}
              className="h-4 w-4 accent-[#10E86B]"
            />
            Three.js 3D Hero Centerpiece
          </label>
        </div>
      </div>

      {/* Banners Assignment */}
      <div className="glass-panel space-y-4 rounded-2xl border border-white/10 p-6">
        <h3 className="font-display text-sm font-bold tracking-wider text-[#C9A44C]">
          SECTION BANNERS
        </h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelCls}>Hero Background Banner URL</label>
            <input
              value={draft.brand.heroBannerUrl || ''}
              onChange={(e) =>
                onChange({
                  ...draft,
                  brand: { ...draft.brand, heroBannerUrl: e.target.value },
                })
              }
              placeholder="/uploads/... or leave empty for pure 3D"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>About Section Banner URL</label>
            <input
              value={draft.about.bannerUrl || ''}
              onChange={(e) =>
                onChange({
                  ...draft,
                  about: { ...draft.about, bannerUrl: e.target.value },
                })
              }
              placeholder="/uploads/... or leave empty for HUD graphic"
              className={inputCls}
            />
          </div>
        </div>
      </div>

      {/* Media Library */}
      <div className="glass-panel space-y-5 rounded-2xl border border-white/10 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-bold tracking-wider text-[#0B8A42]">
              MEDIA LIBRARY ({media.length})
            </h3>
            <p className="text-xs text-[#9aa3b8]">
              JPG, PNG, WebP, or GIF up to 6 MB. Assign directly to Hero, About, or Event cards.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white transition hover:brightness-110"
            style={{ background: 'linear-gradient(120deg, #10E86B, #0B8A42)' }}
          >
            <Upload className="h-4 w-4" />
            {uploading ? 'Uploading...' : 'Upload Image'}
            <input
              type="file"
              accept="image/*"
              onChange={handleUpload}
              className="hidden"
            />
          </label>
        </div>

        {media.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/15 py-12 text-center text-xs text-[#9aa3b8]">
            No media uploaded yet. Upload banners or event graphics above.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {media.map((asset) => (
              <div
                key={asset.id}
                className="overflow-hidden rounded-2xl border border-white/10 bg-black/40"
              >
                <img
                  src={asset.url}
                  alt={asset.label || asset.original_name}
                  className="h-36 w-full object-cover"
                />
                <div className="space-y-2.5 p-3.5">
                  <div className="truncate text-xs font-semibold text-white">
                    {asset.label || asset.original_name}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onChange({
                          ...draft,
                          brand: { ...draft.brand, heroBannerUrl: asset.url },
                        });
                        push('Assigned to Hero Banner (Save/Publish to apply)', 'info');
                      }}
                      className="rounded-lg border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[10px] text-white/80 hover:text-white"
                    >
                      Set Hero
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onChange({
                          ...draft,
                          about: { ...draft.about, bannerUrl: asset.url },
                        });
                        push('Assigned to About Banner (Save/Publish to apply)', 'info');
                      }}
                      className="rounded-lg border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[10px] text-white/80 hover:text-white"
                    >
                      Set About
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(asset.url);
                        push('Image URL copied', 'success');
                      }}
                      className="rounded-lg border border-white/10 bg-white/[0.05] p-1 text-white/70 hover:text-white"
                      title="Copy URL"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(asset)}
                      className="ml-auto rounded-lg border border-[#C9A44C]/25 bg-[#C9A44C]/10 p-1 text-[#C9A44C]"
                      title="Delete asset"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete media asset?"
        description="This permanently removes the file from disk and database."
        confirmLabel="Delete Asset"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
