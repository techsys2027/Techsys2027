import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Film, Upload, Video, X } from 'lucide-react';
import { useToast } from './Toast';

export const REELS_DRIVE_FOLDER_ID = '1bygtOL7JxVQpy0qiv7AZugLalHdlEcfk';

const MAX_VIDEO_SIZE_LABEL = '1.5 GB';
const MAX_VIDEO_SIZE_BYTES = 1.5 * 1024 * 1024 * 1024;

const LOT_SUGGESTIONS = [
  'Vision',
  'Ultron',
  'Optimus',
  'Jarvis',
  'Alexa',
  'Siri',
  'Cursor',
  'DeepSeek',
  'Copilot',
  'ChatGPT',
  'Gemini',
  'Perplexity',
  'Sandbox',
  'Kimi',
  'Skynet',
  'Replit',
  'DeepMind',
  'Quantum',
  'Grok',
  'Watson',
  'Friday',
];

function sanitizeFolderPart(input: string): string {
  return String(input || '')
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '')
    .replace(/\s+/g, '_');
}

function buildFolderName(lotName: string, collegeName: string, studentName: string): string {
  return `${sanitizeFolderPart(lotName)}_${sanitizeFolderPart(collegeName)}_${sanitizeFolderPart(studentName)}`;
}

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read the selected video file.'));
    reader.readAsDataURL(file);
  });
}

interface ReelsUploadModalProps {
  open: boolean;
  onClose: () => void;
}

export function ReelsUploadModal({ open, onClose }: ReelsUploadModalProps) {
  const { push } = useToast();
  const scriptUrl = (import.meta.env.VITE_REELS_SCRIPT_URL || '').trim();

  const [lotName, setLotName] = useState('');
  const [collegeName, setCollegeName] = useState('');
  const [departmentName, setDepartmentName] = useState('');
  const [className, setClassName] = useState('');
  const [studentName, setStudentName] = useState('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadStage, setUploadStage] = useState('');
  const [uploadedInfo, setUploadedInfo] = useState<{
    folderName: string;
    fileName: string;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !uploading) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [open, uploading, onClose]);

  const resetForm = () => {
    setLotName('');
    setCollegeName('');
    setDepartmentName('');
    setClassName('');
    setStudentName('');
    setVideoFile(null);
    setError('');
    setUploadStage('');
    setUploadedInfo(null);
  };

  const handleClose = () => {
    if (uploading) return;
    onClose();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    const isMp4 =
      file.type === 'video/mp4' || file.name.trim().toLowerCase().endsWith('.mp4');
    if (!isMp4) {
      setError('Only MP4 (.mp4) video format is accepted. Please convert your reel to MP4 and try again.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_VIDEO_SIZE_BYTES) {
      setError(
        `Video size is ${formatFileSize(file.size)}. Please upload a video under ${MAX_VIDEO_SIZE_LABEL}.`
      );
      e.target.value = '';
      return;
    }
    setVideoFile(file);
    e.target.value = '';
  };

  const folderPreview =
    lotName.trim() && collegeName.trim() && studentName.trim()
      ? buildFolderName(lotName, collegeName, studentName)
      : '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (lotName.trim().length < 2) {
      return setError('Please enter or select your Team Name.');
    }
    if (collegeName.trim().length < 2) {
      return setError('Please enter your College Name.');
    }
    if (departmentName.trim().length < 2) {
      return setError('Please enter your Department Name.');
    }
    if (className.trim().length < 1) {
      return setError('Please enter your Class / Year.');
    }
    if (studentName.trim().length < 2) {
      return setError('Please enter your Full Name with initial.');
    }
    if (!videoFile) {
      return setError('Please select a reel video file to upload.');
    }
    if (!scriptUrl) {
      return setError(
        'Reels upload endpoint is not configured yet. Please set VITE_REELS_SCRIPT_URL in Cloudflare Pages / .env.'
      );
    }

    const folderName = buildFolderName(lotName, collegeName, studentName);
    setUploading(true);
    try {
      setUploadStage('Preparing video...');
      const base64Data = await fileToBase64(videoFile);

      setUploadStage('Creating Drive folder & uploading reel...');
      const res = await fetch(scriptUrl, {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          parentFolderId: REELS_DRIVE_FOLDER_ID,
          folderName,
          lotName: lotName.trim(),
          teamName: lotName.trim(),
          collegeName: collegeName.trim(),
          departmentName: departmentName.trim(),
          className: className.trim(),
          studentName: studentName.trim(),
          fileName: videoFile.name,
          mimeType: 'video/mp4',
          base64: base64Data,
        }),
      });

      const rawText = await res.text().catch(() => '');
      let parsed: any = null;
      try {
        parsed = rawText ? JSON.parse(rawText) : null;
      } catch {
        parsed = null;
      }

      if (!res.ok) {
        throw new Error(`Upload failed (HTTP ${res.status}).`);
      }
      if (!parsed || parsed.ok !== true) {
        throw new Error(
          parsed?.error ||
            'Upload failed. Please check that the Drive Apps Script is deployed with access "Anyone".'
        );
      }

      setUploadedInfo({
        folderName: parsed.folderName || folderName,
        fileName: videoFile.name,
      });
      push('Reel uploaded to Google Drive successfully!', 'success');
    } catch (err: any) {
      const msg = err?.message || 'Could not upload reel. Please try again.';
      setError(msg);
      push(msg, 'error');
    } finally {
      setUploading(false);
      setUploadStage('');
    }
  };

  const inputCls =
    'w-full rounded-xl border border-white/15 bg-black/75 px-3.5 py-2.5 text-sm text-white placeholder-white/30 outline-none transition focus:border-[#10E86B]/75 focus:ring-2 focus:ring-[#10E86B]/20';
  const labelCls =
    'font-mono-tech mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#98a69e]';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[240] flex items-center justify-center bg-black/85 p-3 backdrop-blur-md sm:p-5"
          onClick={handleClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="glass-panel-strong hud-corners relative flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-white/15 shadow-[0_32px_100px_rgba(0,0,0,0.95)] sm:rounded-3xl"
          >
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-[#040705]/95 px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#C9A44C]/45 bg-[#C9A44C]/15 text-[#C9A44C]">
                  <Film className="h-4.5 w-4.5" />
                </span>
                <div>
                  <div className="font-mono-tech text-[9px] font-semibold uppercase tracking-[0.2em] text-[#C9A44C]">
                    Google Drive Submission
                  </div>
                  <h2 className="font-doomsday text-base font-black tracking-[0.08em] text-white sm:text-lg">
                    UPLOAD REEL
                  </h2>
                </div>
              </div>
              <button
                type="button"
                disabled={uploading}
                onClick={handleClose}
                aria-label="Close reels upload modal"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/12 bg-white/[0.04] text-white/75 transition hover:border-white/30 hover:text-white disabled:opacity-40"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 py-5">
              {uploadedInfo ? (
                <div className="py-4 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#10E86B]/50 bg-[#10E86B]/15 text-[#10E86B]">
                    <CheckCircle2 className="h-7 w-7" />
                  </div>
                  <h3 className="font-syne mt-4 text-lg font-bold text-white">
                    Reel Uploaded Successfully!
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#9aa3b8]">
                    Your video <strong className="text-white">{uploadedInfo.fileName}</strong> has been saved inside your Google Drive folder:
                  </p>
                  <div className="mt-3 rounded-xl border border-[#10E86B]/35 bg-[#10E86B]/10 px-3.5 py-2.5 font-mono-tech text-xs font-semibold text-[#10E86B] break-all">
                    {uploadedInfo.folderName}
                  </div>
                  <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={resetForm}
                      className="rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/10"
                    >
                      Upload Another
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        resetForm();
                        onClose();
                      }}
                      className="rounded-xl px-5 py-2.5 text-xs font-bold uppercase tracking-[0.14em] text-black"
                      style={{ background: 'linear-gradient(120deg, #10E86B, #C9A44C)' }}
                    >
                      Done
                    </button>
                  </div>
                </div>
              ) : (
                <form id="reels-upload-form" onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className={labelCls}>Team Name *</label>
                    <input
                      list="techsys-team-suggestions"
                      value={lotName}
                      onChange={(e) => setLotName(e.target.value)}
                      disabled={uploading}
                      placeholder="e.g. Jarvis"
                      className={inputCls}
                    />
                    <datalist id="techsys-team-suggestions">
                      {LOT_SUGGESTIONS.map((name) => (
                        <option key={name} value={name} />
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label className={labelCls}>College Name *</label>
                    <input
                      value={collegeName}
                      onChange={(e) => setCollegeName(e.target.value)}
                      disabled={uploading}
                      placeholder="e.g. Rajapalayam Rajus' College"
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className={labelCls}>Department Name *</label>
                    <input
                      value={departmentName}
                      onChange={(e) => setDepartmentName(e.target.value)}
                      disabled={uploading}
                      placeholder="e.g. Department of Computer Science"
                      className={inputCls}
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className={labelCls}>Class / Year *</label>
                      <input
                        value={className}
                        onChange={(e) => setClassName(e.target.value)}
                        disabled={uploading}
                        placeholder="e.g. III B.Sc CS"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Full Name (with Initial) *</label>
                      <input
                        value={studentName}
                        onChange={(e) => setStudentName(e.target.value)}
                        disabled={uploading}
                        placeholder="e.g. Arun Kumar S"
                        className={inputCls}
                      />
                    </div>
                  </div>

                  {folderPreview && (
                    <div className="rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-[11px] text-[#98a69e]">
                      Drive Folder:{' '}
                      <span className="font-mono-tech font-semibold text-[#10E86B] break-all">
                        {folderPreview}
                      </span>
                    </div>
                  )}

                  <div>
                    <label className={labelCls}>
                      Upload Video * (ONLY MP4 • Max {MAX_VIDEO_SIZE_LABEL})
                    </label>
                    <div className="mb-2.5 flex items-center gap-2 rounded-xl border border-[#C9A44C]/50 bg-[#C9A44C]/12 px-3 py-2 text-[11px] font-semibold text-[#f5dda0]">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-[#C9A44C]" />
                      <span>
                        <strong>IMPORTANT NOTE:</strong> Upload in{' '}
                        <span className="underline decoration-[#C9A44C] underline-offset-2">
                          ONLY MP4 format (.mp4)
                        </span>
                        . Other formats (MOV, MKV, WebM, AVI) are not accepted.
                      </span>
                    </div>
                    <label
                      className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed px-4 py-6 text-center transition ${
                        videoFile
                          ? 'border-[#10E86B]/55 bg-[#10E86B]/10'
                          : 'border-white/20 bg-white/[0.03] hover:border-[#10E86B]/55 hover:bg-white/[0.05]'
                      } ${uploading ? 'pointer-events-none opacity-60' : ''}`}
                    >
                      {videoFile ? (
                        <>
                          <Video className="h-7 w-7 text-[#10E86B]" />
                          <span className="text-xs font-semibold text-white break-all">
                            {videoFile.name}
                          </span>
                          <span className="font-mono-tech text-[10px] text-[#10E86B]">
                            {formatFileSize(videoFile.size)} • MP4 • Click to change video
                          </span>
                        </>
                      ) : (
                        <>
                          <Upload className="h-7 w-7 text-[#10E86B]" />
                          <span className="text-xs font-semibold text-white">
                            Click to choose your MP4 reel video
                          </span>
                          <span className="text-[11px] text-[#98a69e]">
                            ONLY MP4 (.mp4) format • Under {MAX_VIDEO_SIZE_LABEL}
                          </span>
                        </>
                      )}
                      <input
                        type="file"
                        accept="video/mp4,.mp4"
                        disabled={uploading}
                        onChange={handleFileChange}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl border border-red-500/45 bg-red-950/60 px-3.5 py-2.5 text-xs text-red-100"
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                      <span>{error}</span>
                    </div>
                  )}

                  {uploading && (
                    <div className="space-y-2 rounded-xl border border-[#10E86B]/35 bg-[#10E86B]/10 px-3.5 py-3">
                      <div className="flex items-center justify-between text-xs text-[#d6e8dc]">
                        <span>{uploadStage || 'Uploading...'}</span>
                        <div className="h-4 w-4 animate-spin rounded-full border-2 border-[#10E86B]/25 border-t-[#10E86B]" />
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full w-2/3 rounded-full"
                          style={{
                            background: 'linear-gradient(90deg, #10E86B, #C9A44C, #10E86B)',
                            animation: 'global-loader-slide 1.15s ease-in-out infinite',
                          }}
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={handleClose}
                      className="rounded-xl border border-white/12 px-4 py-2.5 text-xs font-semibold text-[#b8c4be] hover:bg-white/[0.05] disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={uploading}
                      className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 font-display text-xs font-bold uppercase tracking-[0.14em] text-black transition hover:brightness-110 disabled:opacity-60"
                      style={{
                        background: 'linear-gradient(120deg, #10E86B, #C9A44C)',
                      }}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {uploading ? 'Uploading...' : 'Upload Video'}
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Full-modal blocking veil while uploading */}
            {uploading && (
              <div className="pointer-events-auto absolute inset-0 cursor-wait bg-transparent" />
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
