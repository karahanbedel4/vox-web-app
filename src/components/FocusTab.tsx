import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Play,
  Pause,
  Square,
  Music2,
  PictureInPicture2,
  ListTodo,
  Trophy,
  Flame,
  Palette,
  Newspaper,
  Settings,
  Maximize2,
  Minimize2,
  ChevronDown,
  RefreshCw,
  Pencil,
  Check,
  X,
  Headphones,
  Bookmark,
  Tv,
  ArrowUpRight,
  ArrowUp,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Article } from '../types';
import { AmbientChannel } from './AmbientMixerSheet';
import {
  useFocus,
  formatFocusTime,
  MOTIVATIONAL_FOCUS_QUOTES,
  FocusMode,
} from '../lib/FocusContext';
import {
  fetchNewsByCategory,
  isDummyArticle,
  sanitizeImageUrl,
  getTopicContextualImage,
} from '../lib/newsService';
import { ZenMusicPopover, useZenMusicPlayer } from './focus/ZenMusicPopover';
import { ZenTasksDrawer } from './focus/ZenTasksDrawer';
import {
  ZenUtilityPopovers,
  ZEN_ATMOSPHERES,
  ZEN_ACCENTS,
  ActiveUtilityPanel,
  TimerVisualStyle,
} from './focus/ZenUtilityPopovers';
import { ZenAmbientCanvas, AmbientEffectType } from './focus/ZenAmbientCanvas';
import { ZenPipTimer, useDocumentPip } from './focus/ZenPipTimer';

export interface FocusTabProps {
  articles: Article[];
  bookmarkedIds?: string[];
  onToggleBookmark?: (id: string) => void;
  onPlayArticle?: (article: Article) => void;
  onSelectArticle: (article: Article) => void;
  onOpenPaywall: (reason?: 'limit_reached' | 'pages_exceeded' | 'not_logged_in') => void;
  ambientChannels?: AmbientChannel[];
  onToggleAmbientChannel?: (id: string) => void;
  onVolumeChange?: (id: string, vol: number) => void;
  onOpenAmbientMixer?: () => void;
  onStartPlaylist?: (shelfId: string, trackId?: string) => void;
  onNextTrack?: () => void;
  onPrevTrack?: () => void;
  activePlaylistShelfId?: string;
  isContinuousPlaylistMode?: boolean;
  onToggleContinuousPlaylistMode?: () => void;
}

const ATMOSPHERE_STORAGE_KEY = 'vox_zen_atmosphere_id_v1';
const DIMNESS_STORAGE_KEY = 'vox_zen_overlay_dimness_v1';
const TIMER_STYLE_STORAGE_KEY = 'vox_zen_timer_style_v1';
const ACCENT_STORAGE_KEY = 'vox_zen_accent_id_v1';
const AMBIENT_EFFECT_STORAGE_KEY = 'vox_zen_ambient_effect_v1';
const CUSTOM_BG_STORAGE_KEY = 'vox_zen_custom_bg_v1';

const NEWS_CATEGORIES = ['Gündem', 'Ekonomi', 'Teknoloji'] as const;
type NewsCategory = (typeof NEWS_CATEGORIES)[number];

export const FocusTab: React.FC<FocusTabProps> = ({
  articles,
  bookmarkedIds = [],
  onToggleBookmark,
  onPlayArticle,
  onSelectArticle,
}) => {
  const {
    sessionType,
    timeLeft,
    isRunning,
    progressPercent,
    focusCount,
    shortBreakCount,
    longBreakCount,
    streakDays,
    justCompletedFocus,
    toggleTimer,
    completeCurrentSession,
    setSessionType,
    tasks,
    activeTaskId,
    setActiveTaskId,
    quoteIndex,
    customQuote,
    setCustomQuote,
    handleNextQuote,
    statusMessage,
    celebrationToast,
    setCelebrationToast,
  } = useFocus();

  // Panels & Overlays
  const [isMusicOpen, setIsMusicOpen] = useState(false);
  const [isTasksOpen, setIsTasksOpen] = useState(false);
  const [utilityPanel, setUtilityPanel] = useState<ActiveUtilityPanel>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Quote inline editing (no window.prompt)
  const [isEditingQuote, setIsEditingQuote] = useState(false);
  const [quoteDraft, setQuoteDraft] = useState('');
  const quoteInputRef = useRef<HTMLInputElement | null>(null);

  // Atmosphere, Custom Photo/GIF, Timer Style, Accent & Ambient Motion Effect
  const [atmosphereId, setAtmosphereId] = useState<string>(() => {
    try {
      return localStorage.getItem(ATMOSPHERE_STORAGE_KEY) || ZEN_ATMOSPHERES[0].id;
    } catch {
      return ZEN_ATMOSPHERES[0].id;
    }
  });

  const [customBgDataUrl, setCustomBgDataUrl] = useState<string | null>(() => {
    try {
      return localStorage.getItem(CUSTOM_BG_STORAGE_KEY) || null;
    } catch {
      return null;
    }
  });

  const [timerStyle, setTimerStyle] = useState<TimerVisualStyle>(() => {
    try {
      const saved = localStorage.getItem(TIMER_STYLE_STORAGE_KEY);
      if (saved === 'numbers' || saved === 'ring') return saved;
    } catch {}
    return 'ring';
  });

  const [accentId, setAccentId] = useState<string>(() => {
    try {
      return localStorage.getItem(ACCENT_STORAGE_KEY) || ZEN_ACCENTS[0].id;
    } catch {
      return ZEN_ACCENTS[0].id;
    }
  });

  const [ambientEffect, setAmbientEffect] = useState<AmbientEffectType>(() => {
    try {
      const saved = localStorage.getItem(AMBIENT_EFFECT_STORAGE_KEY) as AmbientEffectType | null;
      if (saved && ['off', 'motes', 'stars', 'rain', 'bubbles', 'snow'].includes(saved)) {
        return saved;
      }
    } catch {}
    return 'off';
  });

  const [overlayDimness, setOverlayDimness] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(DIMNESS_STORAGE_KEY));
      if (!Number.isNaN(saved) && saved >= 45 && saved <= 92) return saved;
    } catch {}
    return 68;
  });

  useEffect(() => {
    try {
      localStorage.setItem(ATMOSPHERE_STORAGE_KEY, atmosphereId);
    } catch {}
  }, [atmosphereId]);

  useEffect(() => {
    try {
      if (customBgDataUrl) localStorage.setItem(CUSTOM_BG_STORAGE_KEY, customBgDataUrl);
      else localStorage.removeItem(CUSTOM_BG_STORAGE_KEY);
    } catch {}
  }, [customBgDataUrl]);

  useEffect(() => {
    try {
      localStorage.setItem(TIMER_STYLE_STORAGE_KEY, timerStyle);
    } catch {}
  }, [timerStyle]);

  useEffect(() => {
    try {
      localStorage.setItem(ACCENT_STORAGE_KEY, accentId);
    } catch {}
  }, [accentId]);

  useEffect(() => {
    try {
      localStorage.setItem(AMBIENT_EFFECT_STORAGE_KEY, ambientEffect);
    } catch {}
  }, [ambientEffect]);

  useEffect(() => {
    try {
      localStorage.setItem(DIMNESS_STORAGE_KEY, String(overlayDimness));
    } catch {}
  }, [overlayDimness]);

  const handleSelectAtmosphere = (id: string) => {
    setAtmosphereId(id);
    // Gently pair Rainy Window with calm rain motion if effect is currently off
    if (id === 'rainy-window' && ambientEffect === 'off') {
      setAmbientEffect('rain');
    }
  };

  const currentAtmosphere = useMemo(
    () => ZEN_ATMOSPHERES.find((a) => a.id === atmosphereId) || ZEN_ATMOSPHERES[0],
    [atmosphereId]
  );

  const activeAccent = useMemo(
    () => ZEN_ACCENTS.find((a) => a.id === accentId) || ZEN_ACCENTS[0],
    [accentId]
  );

  const activeWallpaperSrc =
    atmosphereId === 'custom' && customBgDataUrl ? customBgDataUrl : currentAtmosphere.image;

  // Music player & Document PiP hooks
  const musicPlayer = useZenMusicPlayer();
  const pip = useDocumentPip();

  // News Feed State (Below the fold)
  const [activeCategory, setActiveCategory] = useState<NewsCategory>('Gündem');
  const [categoryArticles, setCategoryArticles] = useState<Record<string, Article[]>>({});
  const [isLoadingNews, setIsLoadingNews] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const newsSectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (categoryArticles[activeCategory]?.length) return;

    setIsLoadingNews(true);
    fetchNewsByCategory(activeCategory)
      .then((fetched) => {
        if (!cancelled && Array.isArray(fetched) && fetched.length > 0) {
          setCategoryArticles((prev) => ({
            ...prev,
            [activeCategory]: fetched.filter((a) => !isDummyArticle(a)),
          }));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIsLoadingNews(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeCategory, categoryArticles]);

  const displayedArticles = useMemo(() => {
    const fetched = categoryArticles[activeCategory] || [];
    const propFiltered = (articles || []).filter((a) => {
      if (isDummyArticle(a)) return false;
      if (activeCategory === 'Gündem') return true;
      return (a.category || '').toLowerCase() === activeCategory.toLowerCase();
    });

    const seen = new Set<string>();
    const merged: Article[] = [];
    for (const item of [...fetched, ...propFiltered]) {
      const key = item.id || item.title;
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(item);
      }
      if (merged.length >= 9) break;
    }
    return merged;
  }, [activeCategory, categoryArticles, articles]);

  // Fullscreen tracking
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = useCallback(() => {
    try {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    } catch {}
  }, []);

  // Keyboard shortcuts (Space, M, T, F)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement | null)?.isContentEditable) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.code === 'Space') {
        e.preventDefault();
        toggleTimer();
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        setIsMusicOpen((prev) => !prev);
        setUtilityPanel(null);
      } else if (e.key === 't' || e.key === 'T') {
        e.preventDefault();
        setIsTasksOpen((prev) => !prev);
        setUtilityPanel(null);
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleTimer, toggleFullscreen]);

  const scrollToNews = () => {
    setUtilityPanel(null);
    setIsMusicOpen(false);
    setIsTasksOpen(false);
    newsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Active pinned focus task
  const activeTask = useMemo(
    () => tasks.find((t) => t.id === activeTaskId && !t.done) || null,
    [tasks, activeTaskId]
  );
  const pendingTaskCount = useMemo(() => tasks.filter((t) => !t.done).length, [tasks]);

  // Quote resolution
  const activeQuoteText =
    customQuote || MOTIVATIONAL_FOCUS_QUOTES[quoteIndex % MOTIVATIONAL_FOCUS_QUOTES.length].text;

  const startEditingQuote = () => {
    setQuoteDraft(activeQuoteText);
    setIsEditingQuote(true);
    setTimeout(() => quoteInputRef.current?.focus(), 40);
  };

  const saveQuoteDraft = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setCustomQuote(quoteDraft);
    setIsEditingQuote(false);
  };

  // SVG Ring Geometry (r = 128 -> circumference ≈ 804.25)
  const ringRadius = 128;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const remainingFraction = Math.max(0, Math.min(1, 1 - progressPercent / 100));
  const strokeDashoffset = ringCircumference * (1 - remainingFraction);

  const modeTabs: { id: FocusMode; label: string; count: number }[] = [
    { id: 'work', label: 'Odaklan', count: focusCount },
    { id: 'shortBreak', label: 'Kısa Mola', count: shortBreakCount },
    { id: 'longBreak', label: 'Uzun Mola', count: longBreakCount },
  ];

  const modeStatusLabel =
    sessionType === 'work'
      ? 'Odak Seansı'
      : sessionType === 'longBreak'
      ? 'Uzun Mola'
      : 'Kısa Mola';

  const isMusicPlaying = Boolean(musicPlayer.activeAudio?.isPlaying);
  const dimAlpha = (overlayDimness / 100).toFixed(2);
  const dimAlphaBottom = Math.min(0.98, overlayDimness / 100 + 0.16).toFixed(2);

  return (
    <div className="font-zen-sans bg-[#0a0d0b] text-slate-100 min-h-screen w-full selection:bg-emerald-500/30 selection:text-emerald-200">
      {/* ===================================================================== */}
      {/* HERO: 100dvh DISTRACTION-FREE ZEN POMODORO STAGE                      */}
      {/* ===================================================================== */}
      <section className="relative min-h-[100dvh] w-full flex flex-col justify-between overflow-hidden">
        {/* Atmospheric Wallpaper Layer */}
        <div className="absolute inset-0 z-0 pointer-events-none">
          {activeWallpaperSrc ? (
            <img
              src={activeWallpaperSrc}
              alt=""
              aria-hidden="true"
              className="w-full h-full object-cover object-center scale-[1.01] transition-opacity duration-700"
            />
          ) : (
            <div
              className="w-full h-full"
              style={{
                background: `radial-gradient(circle at 50% 38%, ${activeAccent.soft}, #0a0d0b 68%)`,
              }}
            />
          )}
          {/* Customizable Atmospheric Vignette */}
          <div
            className="absolute inset-0 transition-all duration-300"
            style={{
              background: `linear-gradient(180deg, rgba(10, 13, 11, ${dimAlpha}) 0%, rgba(10, 13, 11, ${(
                overlayDimness / 100 -
                0.08
              ).toFixed(2)}) 45%, rgba(10, 13, 11, ${dimAlphaBottom}) 100%)`,
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 44%, transparent 20%, rgba(10, 13, 11, 0.55) 100%)',
            }}
          />
        </div>

        {/* Subtle Animated Ambient Motion Layer (Rain, Motes, Stars, Bubbles, Snow) */}
        <ZenAmbientCanvas effect={ambientEffect} accentHex={activeAccent.hex} />

        {/* TOP NAVIGATION HEADER */}
        <header className="relative z-20 w-full max-w-[1440px] mx-auto px-5 sm:px-8 pt-5 sm:pt-7 flex items-center justify-between gap-4">
          {/* Left: Clean VOX Wordmark */}
          <button
            type="button"
            onClick={scrollToTop}
            className="inline-flex items-center gap-2.5 text-left group cursor-pointer shrink-0 whitespace-nowrap"
          >
            <span
              className="w-2.5 h-2.5 rounded-full"
              style={{
                backgroundColor: activeAccent.hex,
                boxShadow: `0 0 12px ${activeAccent.glow}`,
              }}
            />
            <span className="text-lg sm:text-xl font-bold tracking-tight text-white">VOX</span>
          </button>

          {/* Center (Desktop): Mode Tabs with Dynamic Accent Underline */}
          <nav
            aria-label="Odaklanma Modları"
            className="hidden md:flex items-center gap-8"
          >
            {modeTabs.map((tab) => {
              const isActive = sessionType === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSessionType(tab.id)}
                  className={`relative pb-2.5 text-sm font-medium transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
                    isActive ? 'text-white' : 'text-white/55 hover:text-white/85'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`text-xs tabular-nums-strict ${
                      isActive ? 'font-semibold' : 'text-white/35'
                    }`}
                    style={isActive ? { color: activeAccent.hex } : undefined}
                  >
                    {tab.count}
                  </span>
                  {isActive && (
                    <motion.span
                      layoutId="zenActiveModeBar"
                      className="absolute left-0 right-0 bottom-0 h-[2px] rounded-full"
                      style={{
                        backgroundColor: activeAccent.hex,
                        boxShadow: `0 0 12px ${activeAccent.glow}`,
                      }}
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right (Desktop): Single-line minimal links + Fullscreen */}
          <div className="hidden md:flex items-center gap-5 shrink-0">
            <Link
              to="/haberler"
              className="text-sm font-medium text-white/65 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Haberler
            </Link>
            <Link
              to="/canli-tv"
              className="text-sm font-medium text-white/65 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Canlı TV
            </Link>
            <button
              type="button"
              onClick={toggleFullscreen}
              title={isFullscreen ? 'Tam ekrandan çık (F)' : 'Tam ekran (F)'}
              aria-label={isFullscreen ? 'Tam ekrandan çık' : 'Tam ekran'}
              className="w-9 h-9 rounded-full vox-zen-glass-subtle flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Right (Mobile): Trophy Challenge & Flame Stats triggers */}
          <div className="flex md:hidden items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setUtilityPanel((prev) => (prev === 'challenge' ? null : 'challenge'))}
              aria-label="Günün hedefi"
              className="w-9 h-9 rounded-full vox-zen-glass-subtle flex items-center justify-center text-white/80 hover:text-white cursor-pointer"
            >
              <Trophy className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setUtilityPanel((prev) => (prev === 'stats' ? null : 'stats'))}
              aria-label="İstatistikler ve seri"
              className="h-9 px-3 rounded-full vox-zen-glass-subtle flex items-center gap-1.5 text-white/90 text-xs font-semibold tabular-nums-strict cursor-pointer"
            >
              <Flame className="w-4 h-4" style={{ color: activeAccent.hex }} />
              <span>{streakDays}</span>
            </button>
          </div>
        </header>

        {/* MOBILE SEGMENTED MODE BAR */}
        <div className="relative z-20 md:hidden px-4 pt-3">
          <div className="vox-zen-glass-subtle rounded-2xl p-1 grid grid-cols-3 gap-1">
            {modeTabs.map((tab) => {
              const isActive = sessionType === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSessionType(tab.id)}
                  className={`py-2 px-2 rounded-xl flex flex-col items-center justify-center transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-emerald-500/20 text-white border border-emerald-500/35'
                      : 'text-white/60 hover:text-white/85'
                  }`}
                >
                  <span className="text-xs font-semibold whitespace-nowrap">{tab.label}</span>
                  <span
                    className={`text-[11px] tabular-nums-strict mt-0.5 ${
                      isActive ? 'text-emerald-400' : 'text-white/40'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* DESKTOP LEFT FLOATING UTILITY RAIL */}
        <aside
          aria-label="Hızlı araçlar"
          className="hidden md:flex fixed left-6 top-1/2 -translate-y-1/2 z-30 flex-col items-center gap-2 vox-zen-glass rounded-full py-3 px-2 shadow-2xl"
        >
          <button
            type="button"
            onClick={() => {
              setUtilityPanel((prev) => (prev === 'challenge' ? null : 'challenge'));
              setIsMusicOpen(false);
            }}
            title="Günün Hedefi"
            aria-label="Günün Hedefi"
            className="w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer text-white/65 hover:text-white hover:bg-white/10"
            style={
              utilityPanel === 'challenge'
                ? { backgroundColor: activeAccent.soft, color: activeAccent.hex }
                : undefined
            }
          >
            <Trophy className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => {
              setUtilityPanel((prev) => (prev === 'stats' ? null : 'stats'));
              setIsMusicOpen(false);
            }}
            title={`İstatistikler & Seri (${streakDays} gün)`}
            aria-label="İstatistikler ve Seri"
            className="w-10 py-1.5 rounded-full flex flex-col items-center justify-center gap-0.5 text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            style={
              utilityPanel === 'stats'
                ? { backgroundColor: activeAccent.soft, color: activeAccent.hex }
                : undefined
            }
          >
            <Flame className="w-[18px] h-[18px]" style={{ color: activeAccent.hex }} />
            <span className="text-[10px] font-semibold tabular-nums-strict leading-none">
              {streakDays}
            </span>
          </button>

          <div className="w-5 h-px bg-white/10 my-0.5" />

          <button
            type="button"
            onClick={() => {
              setUtilityPanel((prev) => (prev === 'theme' ? null : 'theme'));
              setIsMusicOpen(false);
            }}
            title="Tasarım & Atmosfer"
            aria-label="Tasarım ve Atmosfer"
            className="w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer text-white/65 hover:text-white hover:bg-white/10"
            style={
              utilityPanel === 'theme'
                ? { backgroundColor: activeAccent.soft, color: activeAccent.hex }
                : undefined
            }
          >
            <Palette className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            onClick={scrollToNews}
            title="Gündem Akışına İn"
            aria-label="Gündem Akışına İn"
            className="w-10 h-10 rounded-full flex items-center justify-center text-white/65 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Newspaper className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => {
              setUtilityPanel((prev) => (prev === 'settings' ? null : 'settings'));
              setIsMusicOpen(false);
            }}
            title="Ayarlar"
            aria-label="Ayarlar"
            className="w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer text-white/65 hover:text-white hover:bg-white/10"
            style={
              utilityPanel === 'settings'
                ? { backgroundColor: activeAccent.soft, color: activeAccent.hex }
                : undefined
            }
          >
            <Settings className="w-[18px] h-[18px]" />
          </button>
        </aside>

        {/* CENTERPIECE: RING OR NUMBERS-ONLY TIMER & SERIF QUOTE */}
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-5 py-6">
          {timerStyle === 'ring' ? (
            <div className="relative w-[256px] h-[256px] sm:w-[296px] sm:h-[296px] flex items-center justify-center">
              <svg
                viewBox="0 0 280 280"
                className="w-full h-full -rotate-90 overflow-visible"
                aria-hidden="true"
              >
                {/* Background Track */}
                <circle
                  cx="140"
                  cy="140"
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(255, 255, 255, 0.12)"
                  strokeWidth="5"
                />
                {/* Dynamic Accent Progress Ring */}
                <circle
                  cx="140"
                  cy="140"
                  r={ringRadius}
                  fill="none"
                  stroke={activeAccent.hex}
                  strokeWidth="5.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={strokeDashoffset}
                  style={{ filter: `drop-shadow(0 0 12px ${activeAccent.glow})` }}
                  className="transition-[stroke-dashoffset] duration-500 ease-out"
                />
              </svg>

              {/* Inner Digital Display */}
              <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
                <div
                  aria-live="off"
                  className="text-[54px] sm:text-[66px] font-bold tracking-tight text-white tabular-nums-strict leading-none select-none"
                >
                  {formatFocusTime(timeLeft)}
                </div>

                {activeTask ? (
                  <div
                    className="mt-3.5 inline-flex items-center gap-1.5 max-w-[205px] text-xs font-medium"
                    style={{ color: activeAccent.hex }}
                  >
                    <span className="truncate">{activeTask.text}</span>
                    <button
                      type="button"
                      onClick={() => setActiveTaskId(null)}
                      title="Sabitlenen görevi kaldır"
                      className="text-white/45 hover:text-white transition-colors shrink-0 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <span className="mt-3.5 text-xs sm:text-sm font-medium text-white/65 tracking-wide">
                    {modeStatusLabel}
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className="py-6 sm:py-10 flex flex-col items-center justify-center text-center">
              <div
                aria-live="off"
                className="text-[84px] sm:text-[118px] font-bold tracking-tight text-white tabular-nums-strict leading-none select-none"
                style={{ textShadow: `0 0 36px ${activeAccent.soft}` }}
              >
                {formatFocusTime(timeLeft)}
              </div>

              {activeTask ? (
                <div
                  className="mt-4 inline-flex items-center gap-1.5 max-w-[300px] text-sm font-medium"
                  style={{ color: activeAccent.hex }}
                >
                  <span className="truncate">{activeTask.text}</span>
                  <button
                    type="button"
                    onClick={() => setActiveTaskId(null)}
                    title="Sabitlenen görevi kaldır"
                    className="text-white/45 hover:text-white transition-colors shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <span className="mt-4 text-sm font-medium text-white/65 tracking-wide">
                  {modeStatusLabel}
                </span>
              )}
            </div>
          )}

          {/* Italic Editorial Quote (with inline edit & refresh) */}
          <div className="mt-8 sm:mt-9 w-full max-w-[420px] flex flex-col items-center text-center min-h-[60px]">
            {isEditingQuote ? (
              <form
                onSubmit={saveQuoteDraft}
                className="w-full flex items-center gap-2 vox-zen-glass rounded-xl px-3 py-2"
              >
                <input
                  ref={quoteInputRef}
                  type="text"
                  value={quoteDraft}
                  onChange={(e) => setQuoteDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setIsEditingQuote(false);
                  }}
                  maxLength={120}
                  placeholder="Kendi odak sözünü yaz..."
                  className="flex-1 bg-transparent text-sm text-white placeholder-slate-400 focus:outline-none"
                />
                <button
                  type="submit"
                  aria-label="Sözü kaydet"
                  className="w-7 h-7 rounded-lg bg-emerald-500 text-black flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingQuote(false)}
                  aria-label="İptal"
                  className="w-7 h-7 rounded-lg text-white/60 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <div className="group flex flex-col items-center gap-2">
                <p className="font-zen-serif italic text-lg sm:text-[21px] leading-snug text-white/90 px-2">
                  “{activeQuoteText}”
                </p>
                <div className="flex items-center gap-2 opacity-50 group-hover:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={handleNextQuote}
                    title="Yeni söz göster"
                    className="inline-flex items-center gap-1 text-[11px] text-white/65 hover:text-emerald-300 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Değiştir</span>
                  </button>
                  <span className="text-white/25" aria-hidden="true">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={startEditingQuote}
                    title="Sözü düzenle"
                    className="inline-flex items-center gap-1 text-[11px] text-white/65 hover:text-emerald-300 transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>Düzenle</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* MOBILE PRIMARY ACTION ROW (Square Stop + Wide Emerald Start/Pause) */}
          <div className="mt-7 w-full max-w-[360px] flex md:hidden items-center gap-3">
            <button
              type="button"
              onClick={completeCurrentSession}
              title="Seansı Tamamla"
              aria-label="Seansı Tamamla"
              className="w-12 h-12 rounded-full vox-zen-glass flex items-center justify-center text-white/80 hover:text-white active:scale-95 transition-all shrink-0 cursor-pointer"
            >
              <Square className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={toggleTimer}
              style={{
                backgroundColor: activeAccent.hex,
                boxShadow: `0 8px 28px ${activeAccent.glow}`,
              }}
              className="flex-1 h-12 rounded-full hover:brightness-110 active:scale-[0.98] text-black font-semibold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              {isRunning ? (
                <>
                  <Pause className="w-4 h-4 fill-current" />
                  <span>Duraklat</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  <span>Başlat</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* BOTTOM CONTROL DOCK (DESKTOP) + SCROLL CUE */}
        <div className="relative z-20 pb-24 md:pb-7 px-4 flex flex-col items-center gap-4">
          {/* Desktop 5-Control Floating Glass Dock */}
          <div className="hidden md:flex items-center gap-2 vox-zen-glass rounded-full p-2 shadow-2xl">
            {/* 1. Müzik */}
            <button
              type="button"
              onClick={() => {
                setIsMusicOpen((prev) => !prev);
                setUtilityPanel(null);
              }}
              title="Müzik ve Odak İstasyonları (M)"
              className={`h-11 px-4 rounded-full flex items-center gap-2.5 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                isMusicOpen || isMusicPlaying
                  ? 'bg-emerald-500/18 text-emerald-300 border border-emerald-500/35'
                  : 'text-white/80 hover:text-white hover:bg-white/[0.08]'
              }`}
            >
              <Music2 className="w-4 h-4" />
              <span>Müzik</span>
              {isMusicPlaying && (
                <span className="flex items-end gap-0.5 h-3" aria-hidden="true">
                  <span className="w-0.5 bg-emerald-400 rounded-full animate-eq-1" />
                  <span className="w-0.5 bg-emerald-400 rounded-full animate-eq-2" />
                  <span className="w-0.5 bg-emerald-400 rounded-full animate-eq-3" />
                </span>
              )}
            </button>

            {/* 2. Seansı Tamamla */}
            <button
              type="button"
              onClick={completeCurrentSession}
              title="Seansı Tamamla / Sıfırla"
              aria-label="Seansı Tamamla"
              className="w-11 h-11 rounded-full flex items-center justify-center text-white/75 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
            >
              <Square className="w-4 h-4" />
            </button>

            {/* 3. Başlat / Duraklat Primary CTA */}
            <button
              type="button"
              onClick={toggleTimer}
              title={isRunning ? 'Duraklat (Space)' : 'Başlat (Space)'}
              style={{
                backgroundColor: activeAccent.hex,
                boxShadow: `0 8px 28px ${activeAccent.glow}`,
              }}
              className="h-11 px-10 rounded-full hover:brightness-110 active:scale-[0.98] text-black font-semibold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
            >
              {isRunning ? (
                <>
                  <Pause className="w-4 h-4 fill-current" />
                  <span>Duraklat</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  <span>Başlat</span>
                </>
              )}
            </button>

            {/* 4. Pop-up Sayaç (Document PiP) */}
            <button
              type="button"
              onClick={pip.openOrTogglePip}
              title="Pop-up Mini Sayaç (Her zaman üstte)"
              aria-label="Pop-up Mini Sayaç"
              className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                pip.isPipActive
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                  : 'text-white/75 hover:text-white hover:bg-white/[0.08]'
              }`}
            >
              <PictureInPicture2 className="w-4 h-4" />
            </button>

            {/* 5. Görevler */}
            <button
              type="button"
              onClick={() => {
                setIsTasksOpen((prev) => !prev);
                setUtilityPanel(null);
              }}
              title="Görevler Çekmecesi (T)"
              className={`h-11 px-4 rounded-full flex items-center gap-2 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                isTasksOpen
                  ? 'bg-emerald-500/18 text-emerald-300 border border-emerald-500/35'
                  : 'text-white/80 hover:text-white hover:bg-white/[0.08]'
              }`}
            >
              <ListTodo className="w-4 h-4" />
              <span>Görevler</span>
              {pendingTaskCount > 0 && (
                <span className="text-xs text-emerald-400 font-semibold tabular-nums-strict">
                  {pendingTaskCount}
                </span>
              )}
            </button>
          </div>

          {/* Subtle Scroll-Down Cue to VOX Agenda */}
          <button
            type="button"
            onClick={scrollToNews}
            className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer ${
              justCompletedFocus
                ? 'text-emerald-300 hover:text-emerald-200'
                : 'text-white/45 hover:text-white/80'
            }`}
          >
            <span>
              {justCompletedFocus
                ? 'Mola zamanı — Gündem özetleri hazır'
                : 'Gündem & Haber Akışı'}
            </span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* MOBILE FIXED 5-ICON BOTTOM DOCK */}
        <nav
          aria-label="Mobil hızlı menü"
          className="md:hidden fixed bottom-3 inset-x-3 z-40 vox-zen-glass rounded-2xl px-2 py-2 grid grid-cols-5 gap-1 shadow-2xl"
        >
          <button
            type="button"
            onClick={() => {
              setIsTasksOpen((prev) => !prev);
              setIsMusicOpen(false);
              setUtilityPanel(null);
            }}
            className={`flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl text-[11px] font-medium transition-colors cursor-pointer ${
              isTasksOpen ? 'text-emerald-400 bg-emerald-500/15' : 'text-white/70'
            }`}
          >
            <ListTodo className="w-4 h-4" />
            <span>Görevler</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsMusicOpen((prev) => !prev);
              setIsTasksOpen(false);
              setUtilityPanel(null);
            }}
            className={`flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl text-[11px] font-medium transition-colors cursor-pointer ${
              isMusicOpen || isMusicPlaying
                ? 'text-emerald-400 bg-emerald-500/15'
                : 'text-white/70'
            }`}
          >
            <Music2 className="w-4 h-4" />
            <span>Müzik</span>
          </button>

          <button
            type="button"
            onClick={scrollToNews}
            className="flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl text-[11px] font-medium text-white/70 hover:text-white transition-colors cursor-pointer"
          >
            <Newspaper className="w-4 h-4" />
            <span>Haberler</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setUtilityPanel((prev) => (prev === 'theme' ? null : 'theme'));
              setIsMusicOpen(false);
              setIsTasksOpen(false);
            }}
            className={`flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl text-[11px] font-medium transition-colors cursor-pointer ${
              utilityPanel === 'theme' ? 'text-emerald-400 bg-emerald-500/15' : 'text-white/70'
            }`}
          >
            <Palette className="w-4 h-4" />
            <span>Temalar</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setUtilityPanel((prev) => (prev === 'settings' ? null : 'settings'));
              setIsMusicOpen(false);
              setIsTasksOpen(false);
            }}
            className={`flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl text-[11px] font-medium transition-colors cursor-pointer ${
              utilityPanel === 'settings'
                ? 'text-emerald-400 bg-emerald-500/15'
                : 'text-white/70'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>Ayarlar</span>
          </button>
        </nav>
      </section>

      {/* ===================================================================== */}
      {/* BELOW THE FOLD: VOX AKILLI GÜNDEM ÖZETİ                               */}
      {/* ===================================================================== */}
      <section
        id="news-feed"
        ref={newsSectionRef}
        className="relative z-10 bg-[#0a0d0b] border-t border-white/10 pb-28 md:pb-16"
      >
        {/* Sticky Glass Mini-Timer & Category Bar */}
        <div className="sticky top-0 z-30 border-b border-white/10 bg-[#0a0d0b]/90 backdrop-blur-xl">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            {/* Left: Sticky Live Mini Timer */}
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={toggleTimer}
                aria-label={isRunning ? 'Zamanlayıcıyı duraklat' : 'Zamanlayıcıyı başlat'}
                className="w-8 h-8 rounded-full bg-emerald-500 hover:bg-emerald-400 text-black flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                {isRunning ? (
                  <Pause className="w-3.5 h-3.5 fill-current" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                )}
              </button>
              <button
                type="button"
                onClick={scrollToTop}
                className="flex items-baseline gap-2 text-left cursor-pointer group"
                title="Odak ekranına dön"
              >
                <span className="text-base font-bold text-white tabular-nums-strict group-hover:text-emerald-400 transition-colors">
                  {formatFocusTime(timeLeft)}
                </span>
                <span className="hidden sm:inline text-xs text-slate-400">
                  {modeStatusLabel}
                </span>
              </button>
            </div>

            {/* Center/Right: Category Filters & Quick Links */}
            <div className="flex items-center gap-2 sm:gap-5 overflow-x-auto scrollbar-none">
              <div className="flex items-center gap-1">
                {NEWS_CATEGORIES.map((cat) => {
                  const isActive = activeCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setActiveCategory(cat)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'bg-emerald-500/18 text-emerald-300 border border-emerald-500/35'
                          : 'text-slate-400 hover:text-white hover:bg-white/[0.06]'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              <div className="hidden md:flex items-center gap-4 pl-3 border-l border-white/10 shrink-0">
                <Link
                  to="/canli-tv"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0"
                >
                  <Tv className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Canlı TV</span>
                </Link>
                <Link
                  to="/haberler"
                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Tüm Haberler</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Agenda Content */}
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 sm:pt-12">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Akıllı Gündem Özeti
              </h2>
              <p className="mt-1.5 text-sm text-slate-400">
                Molalarında gürültüsüz, doğrulanmış ve 1 dakikalık özetlerle güncel kal.
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <Link
                to="/haberler"
                className="inline-flex items-center gap-1 font-medium text-emerald-400 hover:text-emerald-300 transition-colors whitespace-nowrap"
              >
                <span>Haber Akışını Aç</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
              <button
                type="button"
                onClick={scrollToTop}
                className="inline-flex items-center gap-1 font-medium text-slate-400 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <ArrowUp className="w-3.5 h-3.5" />
                <span>Odağa Dön</span>
              </button>
            </div>
          </div>

          {/* 3-Column Editorial News Grid */}
          {isLoadingNews && displayedArticles.length === 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[0, 1, 2, 3, 4, 5].map((idx) => (
                <div
                  key={idx}
                  className="rounded-2xl bg-[#111714] border border-white/[0.07] overflow-hidden animate-pulse"
                >
                  <div className="aspect-[16/10] bg-white/[0.04]" />
                  <div className="p-5 space-y-3">
                    <div className="h-3 w-28 bg-white/10 rounded" />
                    <div className="h-4 w-full bg-white/10 rounded" />
                    <div className="h-4 w-3/4 bg-white/10 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : displayedArticles.length === 0 ? (
            <div className="rounded-2xl bg-[#111714] border border-white/[0.07] p-10 text-center">
              <p className="text-sm text-slate-300">
                Bu kategoride henüz özet yüklenmedi.
              </p>
              <Link
                to="/haberler"
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 hover:text-emerald-300"
              >
                <span>Tüm Gündem Akışına Git</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {displayedArticles.map((article) => {
                const isBookmarked = bookmarkedIds.includes(article.id);
                const readMinutes = Math.max(
                  1,
                  Math.round((article.durationSeconds || 90) / 60)
                );
                const imageSrc =
                  !failedImages[article.id]
                    ? sanitizeImageUrl(article.imageUrl) ||
                      getTopicContextualImage(article.title, article.category)
                    : '';

                return (
                  <article
                    key={article.id}
                    className="group rounded-2xl bg-[#111714] hover:bg-[#151d19] border border-white/[0.07] hover:border-white/15 transition-all overflow-hidden flex flex-col"
                  >
                    {/* Cover Image */}
                    <button
                      type="button"
                      onClick={() => onSelectArticle(article)}
                      className="relative aspect-[16/10] w-full overflow-hidden bg-[#151e19] text-left cursor-pointer"
                    >
                      {imageSrc ? (
                        <img
                          src={imageSrc}
                          alt={article.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [article.id]: true }))
                          }
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                        />
                      ) : (
                        <div
                          className="w-full h-full flex items-end p-4"
                          style={{
                            background:
                              'linear-gradient(135deg, #102019 0%, #0d1411 60%, #14271e 100%)',
                          }}
                        >
                          <span className="text-xs font-medium text-emerald-400/75">
                            VOX {article.category || activeCategory}
                          </span>
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#111714]/80 via-transparent to-transparent pointer-events-none" />
                    </button>

                    {/* Body */}
                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div>
                        {/* Unboxed Metadata */}
                        <div className="flex items-center gap-1.5 text-xs text-slate-400">
                          <span className="text-emerald-400 font-medium">
                            {article.category || activeCategory}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{readMinutes} dk okuma</span>
                          {article.author && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{article.author}</span>
                            </>
                          )}
                        </div>

                        <h3 className="mt-2.5">
                          <button
                            type="button"
                            onClick={() => onSelectArticle(article)}
                            className="text-left text-[15px] font-semibold leading-snug text-white group-hover:text-emerald-300 transition-colors line-clamp-2 cursor-pointer"
                          >
                            {article.title}
                          </button>
                        </h3>

                        {article.summary && (
                          <p className="mt-2 text-xs leading-relaxed text-slate-400 line-clamp-2">
                            {article.summary}
                          </p>
                        )}
                      </div>

                      {/* Clean Action Row */}
                      <div className="pt-3 border-t border-white/[0.07] flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectArticle(article)}
                          className="text-xs font-medium text-white/80 hover:text-emerald-300 transition-colors cursor-pointer"
                        >
                          Özeti Oku
                        </button>

                        <div className="flex items-center gap-1">
                          {onPlayArticle && (
                            <button
                              type="button"
                              onClick={() => onPlayArticle(article)}
                              title="Sesli Dinle"
                              className="h-8 px-2.5 rounded-lg text-xs font-medium text-slate-300 hover:text-emerald-300 hover:bg-white/[0.06] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <Headphones className="w-3.5 h-3.5" />
                              <span>Dinle</span>
                            </button>
                          )}
                          {onToggleBookmark && (
                            <button
                              type="button"
                              onClick={() => onToggleBookmark(article.id)}
                              title={isBookmarked ? 'Kaydedilenlerden çıkar' : 'Kaydet'}
                              aria-label={isBookmarked ? 'Kaydedilenlerden çıkar' : 'Kaydet'}
                              className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                                isBookmarked
                                  ? 'text-emerald-400 bg-emerald-500/15'
                                  : 'text-slate-400 hover:text-white hover:bg-white/[0.06]'
                              }`}
                            >
                              <Bookmark
                                className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`}
                              />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Minimal Editorial Footer */}
          <footer className="mt-14 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span className="text-slate-300 font-semibold">VOX</span>
              <span>· Oku, Dinle, Odaklan</span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
              <Link to="/haberler" className="hover:text-white transition-colors">
                Haberler
              </Link>
              <Link to="/canli-tv" className="hover:text-white transition-colors">
                Canlı TV
              </Link>
              <Link to="/kitaplik" className="hover:text-white transition-colors">
                Kitaplık
              </Link>
              <Link to="/profil" className="hover:text-white transition-colors">
                Hesap
              </Link>
              <Link to="/gizlilik" className="hover:text-white transition-colors">
                Gizlilik
              </Link>
              <Link to="/iletisim" className="hover:text-white transition-colors">
                İletişim
              </Link>
            </div>
          </footer>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* FLOATING POPOVERS, DRAWERS, PIP & SUBTLE TOASTS                       */}
      {/* ===================================================================== */}
      <ZenMusicPopover
        isOpen={isMusicOpen}
        onClose={() => setIsMusicOpen(false)}
        player={musicPlayer}
      />

      <ZenTasksDrawer isOpen={isTasksOpen} onClose={() => setIsTasksOpen(false)} />

      <ZenUtilityPopovers
        activePanel={utilityPanel}
        onClose={() => setUtilityPanel(null)}
        selectedAtmosphereId={atmosphereId}
        onSelectAtmosphere={handleSelectAtmosphere}
        customBgDataUrl={customBgDataUrl}
        onUploadCustomBg={setCustomBgDataUrl}
        overlayDimness={overlayDimness}
        onChangeDimness={setOverlayDimness}
        timerStyle={timerStyle}
        onChangeTimerStyle={setTimerStyle}
        accent={activeAccent}
        onSelectAccent={setAccentId}
        ambientEffect={ambientEffect}
        onSelectAmbientEffect={setAmbientEffect}
      />

      <ZenPipTimer
        timeLeft={timeLeft}
        isRunning={isRunning}
        sessionType={sessionType}
        isFallbackOpen={pip.isFallbackOpen}
        onCloseFallback={() => pip.setIsFallbackOpen(false)}
        onToggleTimer={toggleTimer}
        onCompleteSession={completeCurrentSession}
        pipWindow={pip.pipWindow}
        onClosePipWindow={pip.closePipWindow}
      />

      {/* Discreet Status Toast */}
      <AnimatePresence>
        {(statusMessage || celebrationToast) && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="fixed top-20 left-1/2 -translate-x-1/2 z-50 vox-zen-glass rounded-full px-4 py-2 text-xs font-medium text-white shadow-xl flex items-center gap-2 max-w-[90vw]"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
            <span className="truncate">
              {celebrationToast ? `Tamamlandı: ${celebrationToast.taskText}` : statusMessage}
            </span>
            {celebrationToast && (
              <button
                type="button"
                onClick={() => setCelebrationToast(null)}
                className="text-white/50 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
