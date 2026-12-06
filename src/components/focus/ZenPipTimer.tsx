import React, { useEffect, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Pause, Play, Square, Maximize2, X } from 'lucide-react';
import { formatFocusTime, FocusMode } from '../../lib/FocusContext';

interface ZenPipTimerProps {
  timeLeft: number;
  isRunning: boolean;
  sessionType: FocusMode;
  isFallbackOpen: boolean;
  onCloseFallback: () => void;
  onToggleTimer: () => void;
  onCompleteSession: () => void;
  pipWindow: Window | null;
  onClosePipWindow: () => void;
}

export function useDocumentPip() {
  const [pipWindow, setPipWindow] = useState<Window | null>(null);
  const [isFallbackOpen, setIsFallbackOpen] = useState(false);

  const openOrTogglePip = useCallback(async () => {
    // If real Document PiP window is already open, close it
    if (pipWindow && !pipWindow.closed) {
      pipWindow.close();
      setPipWindow(null);
      return;
    }

    // Try real Document Picture-in-Picture API (Chrome / Edge desktop)
    const docPip = (window as unknown as { documentPictureInPicture?: { requestWindow: (opts: { width: number; height: number }) => Promise<Window> } })
      .documentPictureInPicture;

    if (docPip && typeof docPip.requestWindow === 'function') {
      try {
        const win = await docPip.requestWindow({ width: 296, height: 112 });
        // Minimal dark styling for the standalone OS PiP window
        const style = win.document.createElement('style');
        style.textContent = `
          * { box-sizing: border-box; margin: 0; padding: 0; }
          html, body {
            width: 100%; height: 100%;
            background: #0d100e;
            color: #f8fafc;
            font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
            overflow: hidden;
            user-select: none;
          }
          .pip-wrap {
            width: 100%; height: 100%;
            padding: 12px 16px;
            display: flex; flex-direction: column; justify-content: space-between;
            border: 1px solid rgba(255,255,255,0.08);
          }
          .pip-head {
            display: flex; align-items: center; justify-content: space-between;
            font-size: 11px; color: #94a3b8;
          }
          .pip-body {
            display: flex; align-items: center; justify-content: space-between; gap: 12px;
          }
          .pip-btn {
            width: 38px; height: 38px; border-radius: 9999px;
            display: flex; align-items: center; justify-content: center;
            cursor: pointer; transition: background 150ms ease;
          }
          .pip-play {
            border: 1px solid rgba(16,185,129,0.6);
            background: rgba(16,185,129,0.16);
            color: #34d399;
          }
          .pip-play:hover { background: rgba(16,185,129,0.28); }
          .pip-stop {
            border: 1px solid rgba(255,255,255,0.16);
            background: rgba(255,255,255,0.06);
            color: #e2e8f0;
          }
          .pip-stop:hover { background: rgba(255,255,255,0.14); }
          .pip-center { display: flex; flex-direction: column; align-items: center; }
          .pip-time {
            font-size: 26px; font-weight: 700; line-height: 1;
            font-variant-numeric: tabular-nums; letter-spacing: -0.02em; color: #fff;
          }
          .pip-mode {
            margin-top: 4px; font-size: 11px; font-weight: 500; color: #34d399;
          }
        `;
        win.document.head.appendChild(style);
        win.document.title = 'VOX Odaklan';
        win.addEventListener('pagehide', () => {
          setPipWindow(null);
        });
        setPipWindow(win);
        setIsFallbackOpen(false);
        return;
      } catch {
        // Fall through to in-app floating widget
      }
    }

    setIsFallbackOpen((prev) => !prev);
  }, [pipWindow]);

  const closePipWindow = useCallback(() => {
    if (pipWindow && !pipWindow.closed) {
      pipWindow.close();
    }
    setPipWindow(null);
  }, [pipWindow]);

  useEffect(() => {
    return () => {
      if (pipWindow && !pipWindow.closed) {
        pipWindow.close();
      }
    };
  }, [pipWindow]);

  return {
    pipWindow,
    isPipActive: Boolean(pipWindow && !pipWindow.closed) || isFallbackOpen,
    isFallbackOpen,
    setIsFallbackOpen,
    openOrTogglePip,
    closePipWindow,
  };
}

export const ZenPipTimer: React.FC<ZenPipTimerProps> = ({
  timeLeft,
  isRunning,
  sessionType,
  isFallbackOpen,
  onCloseFallback,
  onToggleTimer,
  onCompleteSession,
  pipWindow,
  onClosePipWindow,
}) => {
  const modeLabel =
    sessionType === 'work' ? 'Odak' : sessionType === 'longBreak' ? 'Uzun Mola' : 'Kısa Mola';
  const formatted = formatFocusTime(timeLeft);

  // 1. Real OS-level Always-on-Top Document PiP Window Portal
  if (pipWindow && !pipWindow.closed && pipWindow.document.body) {
    return createPortal(
      <div className="pip-wrap">
        <div className="pip-head">
          <span>voxozet.com</span>
          <span>{isRunning ? 'Çalışıyor' : 'Duraklatıldı'}</span>
        </div>
        <div className="pip-body">
          <button
            type="button"
            onClick={onToggleTimer}
            className="pip-btn pip-play"
            title={isRunning ? 'Duraklat' : 'Başlat'}
          >
            {isRunning ? <Pause size={17} /> : <Play size={17} style={{ marginLeft: 2 }} />}
          </button>
          <div className="pip-center">
            <div className="pip-time">{formatted}</div>
            <div className="pip-mode">{modeLabel}</div>
          </div>
          <button
            type="button"
            onClick={onCompleteSession}
            className="pip-btn pip-stop"
            title="Seansı Tamamla"
          >
            <Square size={14} />
          </button>
        </div>
      </div>,
      pipWindow.document.body
    );
  }

  // 2. Fallback In-App Floating Mini Timer (280px x 96px matching Stitch design)
  if (!isFallbackOpen) return null;

  return (
    <div
      className="fixed bottom-6 right-6 z-50 rounded-2xl border border-white/10 px-4 py-2.5 flex flex-col justify-between shadow-2xl"
      style={{ width: 280, minHeight: 96, background: '#0d100e' }}
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium text-slate-400 tracking-tight">voxozet.com</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            title="Ana Ekrana Dön"
            onClick={() => {
              onCloseFallback();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="w-5 h-5 rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Maximize2 className="w-3 h-3" />
          </button>
          <button
            type="button"
            title="Kapat"
            onClick={() => {
              onCloseFallback();
              onClosePipWindow();
            }}
            className="w-5 h-5 rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 pt-1">
        <button
          type="button"
          onClick={onToggleTimer}
          title={isRunning ? 'Duraklat' : 'Başlat'}
          className="w-9 h-9 rounded-full border border-emerald-500/60 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
        >
          {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
        </button>

        <div className="flex flex-col items-center">
          <span className="text-2xl font-bold text-white tabular-nums-strict leading-none">
            {formatted}
          </span>
          <span className="mt-1 text-[11px] font-medium text-emerald-400 leading-none">
            {modeLabel}
          </span>
        </div>

        <button
          type="button"
          onClick={onCompleteSession}
          title="Seansı Tamamla"
          className="w-9 h-9 rounded-full border border-white/15 bg-white/5 hover:bg-white/10 text-white/80 hover:text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
        >
          <Square className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
