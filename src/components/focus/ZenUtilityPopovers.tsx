import React, { useState, useMemo, useRef } from 'react';
import {
  X,
  Trophy,
  Flame,
  Bell,
  Minus,
  Plus,
  Check,
  Monitor,
  Keyboard,
  Database,
  ChevronRight,
  ImagePlus,
  Trash2,
  Volume2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  useFocus,
  AlarmSoundType,
  getDateKey,
  playAlarmSound,
  unlockFocusAudio,
} from '../../lib/FocusContext';
import { AmbientEffectType } from './ZenAmbientCanvas';
import nightStudyImg from '../../assets/images/zen_night_study_1796576062020.jpg';
import rainyWindowImg from '../../assets/images/zen_rainy_window_1796576062775.jpg';
import twilightRidgeImg from '../../assets/images/zen_twilight_ridge_1796576062399.jpg';

export type ActiveUtilityPanel = 'challenge' | 'stats' | 'theme' | 'settings' | null;
export type TimerVisualStyle = 'ring' | 'numbers';

export interface ZenAccent {
  id: string;
  name: string;
  hex: string;
  glow: string;
  soft: string;
  border: string;
}

export const ZEN_ACCENTS: ZenAccent[] = [
  {
    id: 'emerald',
    name: 'Zümrüt',
    hex: '#10b981',
    glow: 'rgba(16, 185, 129, 0.45)',
    soft: 'rgba(16, 185, 129, 0.16)',
    border: 'rgba(16, 185, 129, 0.42)',
  },
  {
    id: 'sky',
    name: 'Gök Mavisi',
    hex: '#60a5fa',
    glow: 'rgba(96, 165, 250, 0.45)',
    soft: 'rgba(96, 165, 250, 0.16)',
    border: 'rgba(96, 165, 250, 0.42)',
  },
  {
    id: 'lavender',
    name: 'Lavanta',
    hex: '#a78bfa',
    glow: 'rgba(167, 139, 250, 0.45)',
    soft: 'rgba(167, 139, 250, 0.16)',
    border: 'rgba(167, 139, 250, 0.42)',
  },
  {
    id: 'lime',
    name: 'Fıstık',
    hex: '#a3e635',
    glow: 'rgba(163, 230, 53, 0.42)',
    soft: 'rgba(163, 230, 53, 0.16)',
    border: 'rgba(163, 230, 53, 0.42)',
  },
  {
    id: 'rose',
    name: 'Mercan',
    hex: '#fb7185',
    glow: 'rgba(251, 113, 133, 0.42)',
    soft: 'rgba(251, 113, 133, 0.16)',
    border: 'rgba(251, 113, 133, 0.42)',
  },
  {
    id: 'amber',
    name: 'Kehribar',
    hex: '#fbbf24',
    glow: 'rgba(251, 191, 36, 0.42)',
    soft: 'rgba(251, 191, 36, 0.16)',
    border: 'rgba(251, 191, 36, 0.42)',
  },
];

export interface ZenAtmosphere {
  id: string;
  name: string;
  subtitle: string;
  image?: string;
}

export const ZEN_ATMOSPHERES: ZenAtmosphere[] = [
  {
    id: 'night-study',
    name: 'Gece Çalışma',
    subtitle: 'Sessiz pencere ve alacakaranlık şehir',
    image: nightStudyImg,
  },
  {
    id: 'rainy-window',
    name: 'Yağmurlu Pencere',
    subtitle: 'Camda damlalar ve dingin gece ışıkları',
    image: rainyWindowImg,
  },
  {
    id: 'twilight-ridge',
    name: 'Kuzey Ormanı',
    subtitle: 'Sisli dağ sırtı ve gece gökyüzü',
    image: twilightRidgeImg,
  },
  {
    id: 'pure-obsidian',
    name: 'Saf Obsidyen',
    subtitle: 'Görselsiz, tamamen sade koyu zemin',
  },
];

const ALARM_OPTIONS: { id: AlarmSoundType; label: string }[] = [
  { id: 'chime', label: 'Çan' },
  { id: 'bell', label: 'Zil' },
  { id: 'digital', label: 'Dijital' },
  { id: 'soft', label: 'Yumuşak' },
  { id: 'piano', label: 'Piyano' },
];

const AMBIENT_EFFECT_OPTIONS: { id: AmbientEffectType; label: string }[] = [
  { id: 'off', label: 'Kapalı' },
  { id: 'motes', label: 'Işık Tozu' },
  { id: 'stars', label: 'Yıldızlar' },
  { id: 'rain', label: 'Yağmur' },
  { id: 'bubbles', label: 'Baloncuk' },
  { id: 'snow', label: 'Kar' },
];

const WEEKDAYS_TR = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const FULL_WEEKDAYS_TR = [
  'Pazar',
  'Pazartesi',
  'Salı',
  'Çarşamba',
  'Perşembe',
  'Cuma',
  'Cumartesi',
];
const MONTHS_SHORT_TR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

interface ToggleSwitchProps {
  checked: boolean;
  onChange: (val: boolean) => void;
  accentHex: string;
  ariaLabel: string;
}

const ToggleSwitch: React.FC<ToggleSwitchProps> = ({ checked, onChange, accentHex, ariaLabel }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    onClick={() => onChange(!checked)}
    className="w-11 h-6 rounded-full p-0.5 transition-colors duration-200 flex items-center cursor-pointer shrink-0"
    style={{
      backgroundColor: checked ? accentHex : 'rgba(255, 255, 255, 0.16)',
      justifyContent: checked ? 'flex-end' : 'flex-start',
    }}
  >
    <span className="w-5 h-5 rounded-full bg-white shadow-sm block" />
  </button>
);

interface ZenUtilityPopoversProps {
  activePanel: ActiveUtilityPanel;
  onClose: () => void;
  selectedAtmosphereId: string;
  onSelectAtmosphere: (id: string) => void;
  customBgDataUrl: string | null;
  onUploadCustomBg: (dataUrl: string | null) => void;
  overlayDimness: number;
  onChangeDimness: (val: number) => void;
  timerStyle: TimerVisualStyle;
  onChangeTimerStyle: (style: TimerVisualStyle) => void;
  accent: ZenAccent;
  onSelectAccent: (id: string) => void;
  ambientEffect: AmbientEffectType;
  onSelectAmbientEffect: (effect: AmbientEffectType) => void;
}

export const ZenUtilityPopovers: React.FC<ZenUtilityPopoversProps> = ({
  activePanel,
  onClose,
  selectedAtmosphereId,
  onSelectAtmosphere,
  customBgDataUrl,
  onUploadCustomBg,
  overlayDimness,
  onChangeDimness,
  timerStyle,
  onChangeTimerStyle,
  accent,
  onSelectAccent,
  ambientEffect,
  onSelectAmbientEffect,
}) => {
  const {
    workMinutes,
    breakMinutes,
    longBreakMinutes,
    longBreakInterval,
    setWorkMinutes,
    setBreakMinutes,
    setLongBreakMinutes,
    setLongBreakInterval,
    autoStartBreaks,
    setAutoStartBreaks,
    autoStartFocus,
    setAutoStartFocus,
    soundEnabled,
    setSoundEnabled,
    alarmSound,
    setAlarmSound,
    alarmVolume,
    setAlarmVolume,
    todayFocusMinutes,
    streakDays,
    bestStreakDays,
    dailyHistory,
    monthChallengesAccepted,
    monthChallengesCompleted,
    dailyChallenge,
    acceptDailyChallenge,
    resetCompletedSessions,
    showTemporaryStatus,
  } = useFocus();

  // Stats tab state
  const [statsRange, setStatsRange] = useState<'today' | '7d' | 'month' | '30d'>('today');

  // Challenge modal stepper state
  const initialChallengeMins = dailyChallenge?.targetMinutes || 120;
  const [challengeHours, setChallengeHours] = useState<number>(Math.floor(initialChallengeMins / 60));
  const [challengeMins, setChallengeMins] = useState<number>(initialChallengeMins % 60);

  // Settings accordions
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showDataSection, setShowDataSection] = useState(false);

  // Notification permission state
  const [notifEnabled, setNotifEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return false;
    return Notification.permission === 'granted';
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleToggleNotifications = async (next: boolean) => {
    if (!next) {
      setNotifEnabled(false);
      showTemporaryStatus('Masaüstü bildirimleri sessize alındı');
      return;
    }
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showTemporaryStatus('Bu tarayıcı masaüstü bildirimlerini desteklemiyor');
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        setNotifEnabled(true);
        showTemporaryStatus('Masaüstü bildirimleri etkinleştirildi');
      } else {
        setNotifEnabled(false);
        showTemporaryStatus('Tarayıcı bildirim izni verilmedi');
      }
    } catch {
      setNotifEnabled(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      showTemporaryStatus('Görsel veya GIF en fazla 6 MB olabilir');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUploadCustomBg(reader.result);
        onSelectAtmosphere('custom');
        showTemporaryStatus('Özel arka plan yüklendi');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Build 35-day Mon-Sun calendar grid ending on this week's Sunday
  const calendarDays = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayKey = getDateKey(today);
    // Monday = 0 ... Sunday = 6
    const jsDay = today.getDay();
    const mondayOffset = jsDay === 0 ? 6 : jsDay - 1;
    const endOfWeek = new Date(today);
    endOfWeek.setDate(today.getDate() + (6 - mondayOffset));

    const start = new Date(endOfWeek);
    start.setDate(endOfWeek.getDate() - 34);

    const days: {
      key: string;
      dayNum: number;
      monthLabel?: string;
      minutes: number;
      isToday: boolean;
      isFuture: boolean;
    }[] = [];

    for (let i = 0; i < 35; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const key = getDateKey(d);
      const mins = key === todayKey ? Math.max(todayFocusMinutes, dailyHistory[key] || 0) : dailyHistory[key] || 0;
      days.push({
        key,
        dayNum: d.getDate(),
        monthLabel: i === 0 || d.getDate() === 1 ? MONTHS_SHORT_TR[d.getMonth()] : undefined,
        minutes: mins,
        isToday: key === todayKey,
        isFuture: d.getTime() > today.getTime(),
      });
    }
    return days;
  }, [dailyHistory, todayFocusMinutes]);

  const statsSummary = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayKey = getDateKey(today);
    const currentMonthPrefix = todayKey.slice(0, 7);

    const getMinsForDate = (key: string) =>
      key === todayKey ? Math.max(todayFocusMinutes, dailyHistory[key] || 0) : dailyHistory[key] || 0;

    if (statsRange === 'today') {
      return { totalMinutes: getMinsForDate(todayKey), label: 'bugün' };
    }
    if (statsRange === '7d') {
      let sum = 0;
      for (let i = 0; i < 7; i++) {
        const d = new Date(today);
        d.setDate(today.getDate() - i);
        sum += getMinsForDate(getDateKey(d));
      }
      return { totalMinutes: sum, label: 'son 7 günde' };
    }
    if (statsRange === 'month') {
      let sum = 0;
      const seenToday = currentMonthPrefix === todayKey.slice(0, 7);
      Object.entries(dailyHistory).forEach(([k, v]) => {
        if (k.startsWith(currentMonthPrefix) && k !== todayKey) sum += Number(v) || 0;
      });
      if (seenToday) sum += getMinsForDate(todayKey);
      return { totalMinutes: sum, label: `${MONTHS_SHORT_TR[today.getMonth()]} ayında` };
    }
    let sum30 = 0;
    for (let i = 0; i < 30; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      sum30 += getMinsForDate(getDateKey(d));
    }
    return { totalMinutes: sum30, label: 'son 30 günde' };
  }, [statsRange, dailyHistory, todayFocusMinutes]);

  const formatDurationLabel = (mins: number) => {
    if (mins < 60) return `${mins} dk`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m > 0 ? `${h} sa ${m} dk` : `${h} sa`;
  };

  const todayWeekdayName = FULL_WEEKDAYS_TR[new Date().getDay()];
  const currentMonthShort = MONTHS_SHORT_TR[new Date().getMonth()];

  const handleAcceptChallenge = () => {
    const total = challengeHours * 60 + challengeMins;
    if (total < 15) {
      showTemporaryStatus('En az 15 dakikalık bir hedef seçmelisin');
      return;
    }
    acceptDailyChallenge(total);
    onClose();
  };

  const isChallengeModal = activePanel === 'challenge';
  const isStatsPanel = activePanel === 'stats';

  return (
    <AnimatePresence>
      {activePanel && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className={`fixed inset-0 z-[55] ${
              isChallengeModal
                ? 'bg-black/65 backdrop-blur-sm'
                : 'bg-black/45 backdrop-blur-xs md:bg-transparent md:backdrop-blur-none'
            }`}
          />

          <motion.div
            initial={
              isChallengeModal
                ? { opacity: 0, scale: 0.95, y: 12 }
                : { opacity: 0, x: -16, scale: 0.98 }
            }
            animate={
              isChallengeModal
                ? { opacity: 1, scale: 1, y: 0 }
                : { opacity: 1, x: 0, scale: 1 }
            }
            exit={
              isChallengeModal
                ? { opacity: 0, scale: 0.96, y: 8 }
                : { opacity: 0, x: -16, scale: 0.98 }
            }
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className={
              isChallengeModal
                ? 'fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-[60] w-[calc(100%-2rem)] max-w-[440px] rounded-3xl bg-[#111714] border border-white/12 p-6 sm:p-7 shadow-[0_24px_64px_rgba(0,0,0,0.88)]'
                : `fixed inset-x-3 bottom-20 md:inset-x-auto md:bottom-auto md:left-24 md:top-1/2 md:-translate-y-1/2 z-[60] ${
                    isStatsPanel ? 'md:w-[520px]' : 'md:w-[390px]'
                  } max-h-[84vh] overflow-y-auto scrollbar-none rounded-3xl bg-[#111714] border border-white/12 p-5 sm:p-6 shadow-[0_24px_64px_rgba(0,0,0,0.88)]`
            }
          >
            {/* ============================================================= */}
            {/* 1. TODAY'S CHALLENGE MODAL (TROPHY)                           */}
            {/* ============================================================= */}
            {activePanel === 'challenge' && (
              <div className="flex flex-col gap-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span
                      className="text-[11px] font-bold tracking-[0.14em] uppercase"
                      style={{ color: accent.hex }}
                    >
                      Günün Hedefi
                    </span>
                    <h3 className="mt-1.5 text-2xl font-bold text-white leading-tight tracking-tight">
                      Bugün {todayWeekdayName}, toplam şu kadar odaklanmak istiyorum...
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Kapat"
                    className="w-8 h-8 rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Hours & Minutes Steppers */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-white/[0.05] border border-white/10 px-3 py-3.5 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setChallengeHours((h) => Math.max(0, h - 1))}
                      aria-label="Saati azalt"
                      className="w-9 h-9 rounded-xl bg-white/[0.06] hover:bg-white/12 text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-white tabular-nums-strict leading-none">
                        {challengeHours}
                      </div>
                      <div className="mt-1 text-xs text-slate-400">Saat</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setChallengeHours((h) => Math.min(12, h + 1))}
                      aria-label="Saati artır"
                      className="w-9 h-9 rounded-xl bg-white/[0.06] hover:bg-white/12 text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="rounded-2xl bg-white/[0.05] border border-white/10 px-3 py-3.5 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setChallengeMins((m) => (m === 0 ? 45 : m - 15))}
                      aria-label="Dakikayı azalt"
                      className="w-9 h-9 rounded-xl bg-white/[0.06] hover:bg-white/12 text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-white tabular-nums-strict leading-none">
                        {String(challengeMins).padStart(2, '0')}
                      </div>
                      <div className="mt-1 text-xs text-slate-400">Dakika</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setChallengeMins((m) => (m === 45 ? 0 : m + 15))}
                      aria-label="Dakikayı artır"
                      className="w-9 h-9 rounded-xl bg-white/[0.06] hover:bg-white/12 text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-slate-400">
                  Bugünkü tüm odak seansların toplanır. Molalar ve duraklatmalar süreye dahil edilmez.
                </p>

                {dailyChallenge?.accepted && (
                  <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-300 font-medium">Bugünkü ilerlemen</span>
                      <span className="text-white font-semibold tabular-nums-strict">
                        {todayFocusMinutes} / {dailyChallenge.targetMinutes} dk
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(
                            100,
                            (todayFocusMinutes / Math.max(1, dailyChallenge.targetMinutes)) * 100
                          )}%`,
                          backgroundColor: accent.hex,
                        }}
                      />
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleAcceptChallenge}
                  className="w-full h-12 rounded-2xl text-black font-semibold text-sm flex items-center justify-center gap-2 transition-transform active:scale-[0.98] cursor-pointer shadow-lg"
                  style={{
                    backgroundColor: accent.hex,
                    boxShadow: `0 10px 28px ${accent.glow}`,
                  }}
                >
                  <Flame className="w-4 h-4" />
                  <span>
                    {dailyChallenge?.accepted ? 'Hedefi Güncelle' : 'Hedefi Kabul Et'}
                  </span>
                </button>

                <div className="flex items-center gap-2 text-xs text-emerald-300/90">
                  <Trophy className="w-4 h-4 shrink-0" style={{ color: accent.hex }} />
                  <span>
                    {dailyChallenge?.completed
                      ? 'Harika! Bugünkü odak hedefini başarıyla tamamladın.'
                      : 'Hedefini tamamladığında günlük serin ve aylık rekorun güncellenir.'}
                  </span>
                </div>
              </div>
            )}

            {/* ============================================================= */}
            {/* 2. STATS & STREAK CALENDAR PANEL (FLAME)                      */}
            {/* ============================================================= */}
            {activePanel === 'stats' && (
              <div className="flex flex-col gap-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-bold text-white tracking-tight">İstatistikler</h3>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Kapat"
                    className="w-8 h-8 rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Segmented Range Selector */}
                <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-white/[0.05] border border-white/10">
                  {(
                    [
                      { id: 'today', label: 'Bugün' },
                      { id: '7d', label: '7 Gün' },
                      { id: 'month', label: `Ay (${currentMonthShort})` },
                      { id: '30d', label: '30 Gün' },
                    ] as const
                  ).map((tab) => {
                    const active = statsRange === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setStatsRange(tab.id)}
                        className={`py-2 px-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          active ? 'text-black' : 'text-slate-300 hover:text-white'
                        }`}
                        style={active ? { backgroundColor: accent.hex } : undefined}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {/* Hero Total Minutes */}
                <div className="flex items-baseline gap-2.5">
                  <span className="text-4xl font-bold text-white tabular-nums-strict tracking-tight">
                    {formatDurationLabel(statsSummary.totalMinutes)}
                  </span>
                  <span className="text-sm text-slate-400">{statsSummary.label}</span>
                </div>

                {/* 5-Week Calendar Grid */}
                <div>
                  <div className="grid grid-cols-7 gap-1.5 mb-2 text-center">
                    {WEEKDAYS_TR.map((day) => (
                      <div key={day} className="text-[11px] font-medium text-slate-400">
                        {day}
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-1.5">
                    {calendarDays.map((cell) => {
                      const hasMinutes = cell.minutes > 0;
                      return (
                        <div
                          key={cell.key}
                          className={`rounded-xl px-2 py-2 min-h-[54px] flex flex-col justify-between transition-colors ${
                            cell.isToday
                              ? 'border bg-white/[0.06]'
                              : hasMinutes
                              ? 'border border-white/10 bg-white/[0.04]'
                              : 'border border-transparent bg-white/[0.015]'
                          }`}
                          style={
                            cell.isToday
                              ? { borderColor: accent.border }
                              : undefined
                          }
                        >
                          <span
                            className={`text-[11px] font-medium leading-none ${
                              cell.isToday
                                ? 'font-semibold'
                                : cell.isFuture
                                ? 'text-slate-600'
                                : 'text-slate-400'
                            }`}
                            style={cell.isToday ? { color: accent.hex } : undefined}
                          >
                            {cell.isToday
                              ? 'Bugün'
                              : cell.monthLabel
                              ? `${cell.dayNum} ${cell.monthLabel}`
                              : cell.dayNum}
                          </span>
                          <span
                            className={`text-xs font-semibold tabular-nums-strict leading-none mt-1.5 ${
                              hasMinutes || cell.isToday ? 'text-white' : 'text-slate-600'
                            }`}
                          >
                            {cell.isToday
                              ? `${cell.minutes} dk`
                              : hasMinutes
                              ? `${cell.minutes} dk`
                              : '—'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Streak & Challenge Summary Footer */}
                <div className="pt-4 border-t border-white/10 grid grid-cols-3 gap-3">
                  <div>
                    <div className="text-[11px] text-slate-400">Mevcut seri</div>
                    <div className="mt-1 flex items-center gap-1.5 text-base font-bold text-white tabular-nums-strict">
                      <Flame className="w-4 h-4" style={{ color: accent.hex }} />
                      <span>{streakDays} gün</span>
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">En iyi seri</div>
                    <div className="mt-1 text-base font-bold text-white tabular-nums-strict">
                      {bestStreakDays} gün
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Bu ayki hedefler</div>
                    <div className="mt-1 text-xs text-slate-300 tabular-nums-strict leading-snug">
                      <strong className="text-white text-sm">{monthChallengesAccepted}</strong> kabul{' '}
                      <span className="text-white/25">·</span>{' '}
                      <strong className="text-white text-sm">{monthChallengesCompleted}</strong> bitti
                    </div>
                  </div>
                </div>

                <p className="text-[11px] text-slate-500">
                  Günde 1 seans veya 15 dakikalık odaklanma serini canlı tutar.
                </p>
              </div>
            )}

            {/* ============================================================= */}
            {/* 3. AESTHETICS / DESIGN & ANIMATED AMBIENT PANEL (PALETTE)     */}
            {/* ============================================================= */}
            {activePanel === 'theme' && (
              <div className="flex flex-col gap-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-white tracking-tight">Tasarım & Atmosfer</h3>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Kapat"
                    className="w-8 h-8 rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Timer Style: Ring vs Numbers Only */}
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-medium text-slate-400">Sayaç stili</span>
                  <div className="grid grid-cols-2 gap-2.5">
                    {(
                      [
                        { id: 'ring', label: 'Halka' },
                        { id: 'numbers', label: 'Sadece rakamlar' },
                      ] as const
                    ).map((opt) => {
                      const active = timerStyle === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onChangeTimerStyle(opt.id)}
                          className="rounded-2xl overflow-hidden border text-left transition-all cursor-pointer"
                          style={{
                            borderColor: active ? accent.hex : 'rgba(255,255,255,0.10)',
                          }}
                        >
                          <div className="h-24 bg-[#0b0f0d] relative flex items-center justify-center">
                            {opt.id === 'ring' ? (
                              <div className="w-16 h-16 rounded-full border-2 border-white/80 flex items-center justify-center">
                                <span className="text-xs font-bold text-white tabular-nums-strict">
                                  25:00
                                </span>
                              </div>
                            ) : (
                              <span className="text-xl font-bold text-white tabular-nums-strict">
                                25:00
                              </span>
                            )}
                            {active && (
                              <span
                                className="absolute top-2 right-2 w-5 h-5 rounded-full text-black flex items-center justify-center"
                                style={{ backgroundColor: accent.hex }}
                              >
                                <Check className="w-3 h-3 stroke-[3]" />
                              </span>
                            )}
                          </div>
                          <div
                            className="px-3 py-2 text-xs font-semibold transition-colors"
                            style={{
                              backgroundColor: active ? accent.soft : 'rgba(255,255,255,0.04)',
                              color: active ? '#ffffff' : '#cbd5e1',
                            }}
                          >
                            {opt.label}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Background Scenes + Custom Photo/GIF */}
                <div className="flex flex-col gap-2.5">
                  <span className="text-xs font-medium text-slate-400">Arka plan</span>
                  <div className="grid grid-cols-2 gap-2.5">
                    {ZEN_ATMOSPHERES.map((atm) => {
                      const isSelected = selectedAtmosphereId === atm.id;
                      return (
                        <button
                          key={atm.id}
                          type="button"
                          onClick={() => onSelectAtmosphere(atm.id)}
                          className="group rounded-2xl overflow-hidden border text-left transition-all cursor-pointer relative"
                          style={{
                            borderColor: isSelected ? accent.hex : 'rgba(255,255,255,0.10)',
                          }}
                        >
                          <div className="h-18 w-full relative bg-[#0a0d0b]">
                            {atm.image ? (
                              <img
                                src={atm.image}
                                alt={atm.name}
                                className="w-full h-full object-cover opacity-85 group-hover:opacity-100 transition-opacity"
                              />
                            ) : (
                              <div
                                className="w-full h-full"
                                style={{
                                  background: `radial-gradient(circle at 50% 40%, ${accent.soft}, #0a0d0b 75%)`,
                                }}
                              />
                            )}
                            {isSelected && (
                              <span
                                className="absolute top-2 right-2 w-5 h-5 rounded-full text-black flex items-center justify-center shadow"
                                style={{ backgroundColor: accent.hex }}
                              >
                                <Check className="w-3 h-3 stroke-[3]" />
                              </span>
                            )}
                          </div>
                          <div
                            className="px-3 py-2 text-xs font-semibold truncate"
                            style={{
                              backgroundColor: isSelected ? accent.soft : 'rgba(255,255,255,0.04)',
                              color: isSelected ? '#ffffff' : '#cbd5e1',
                            }}
                          >
                            {atm.name}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Upload Own Photo or Animated GIF */}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex-1 px-3.5 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 flex items-center justify-between text-xs font-medium text-white transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <ImagePlus className="w-4 h-4 text-slate-300" />
                        <span>
                          {customBgDataUrl ? 'Fotoğraf / GIF değiştir' : 'Kendi fotoğrafın veya GIF'}
                        </span>
                      </span>
                      <span className="flex items-center gap-1" style={{ color: accent.hex }}>
                        <span>{customBgDataUrl && selectedAtmosphereId === 'custom' ? 'Aktif' : 'Yükle'}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </button>
                    {customBgDataUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          onUploadCustomBg(null);
                          if (selectedAtmosphereId === 'custom') {
                            onSelectAtmosphere(ZEN_ATMOSPHERES[0].id);
                          }
                        }}
                        title="Özel arka planı kaldır"
                        className="w-10 h-10 rounded-xl bg-white/[0.04] hover:bg-red-500/20 border border-white/10 text-slate-400 hover:text-red-300 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Accent Swatches */}
                <div className="flex flex-col gap-2.5">
                  <span className="text-xs font-medium text-slate-400">Vurgu rengi</span>
                  <div className="flex items-center justify-between gap-2 px-1">
                    {ZEN_ACCENTS.map((sw) => {
                      const active = accent.id === sw.id;
                      return (
                        <button
                          key={sw.id}
                          type="button"
                          onClick={() => onSelectAccent(sw.id)}
                          title={sw.name}
                          aria-label={`Vurgu rengi: ${sw.name}`}
                          className="w-8 h-8 rounded-full flex items-center justify-center transition-transform hover:scale-110 cursor-pointer"
                          style={{
                            backgroundColor: sw.hex,
                            boxShadow: active ? `0 0 0 2px #0f1411, 0 0 0 4px ${sw.hex}` : undefined,
                          }}
                        >
                          {active && <Check className="w-4 h-4 text-black stroke-[3]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Animated Ambient Motion Effects (Subtle Canvas Overlay) */}
                <div className="flex flex-col gap-2.5">
                  <span className="text-xs font-medium text-slate-400">Hareketli ortam efekti</span>
                  <div className="grid grid-cols-3 gap-2">
                    {AMBIENT_EFFECT_OPTIONS.map((eff) => {
                      const active = ambientEffect === eff.id;
                      return (
                        <button
                          key={eff.id}
                          type="button"
                          onClick={() => onSelectAmbientEffect(eff.id)}
                          className="py-2.5 px-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                          style={{
                            backgroundColor: active ? accent.soft : 'rgba(255,255,255,0.04)',
                            borderColor: active ? accent.border : 'rgba(255,255,255,0.08)',
                            color: active ? '#ffffff' : '#cbd5e1',
                          }}
                        >
                          {active && <Check className="w-3.5 h-3.5" style={{ color: accent.hex }} />}
                          <span>{eff.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Background Dimness */}
                <div className="flex flex-col gap-2 pt-3 border-t border-white/10">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Arka plan karartma</span>
                    <span className="text-slate-300 tabular-nums-strict">{overlayDimness}%</span>
                  </div>
                  <input
                    type="range"
                    min={45}
                    max={92}
                    value={overlayDimness}
                    onChange={(e) => onChangeDimness(Number(e.target.value))}
                    style={{ accentColor: accent.hex }}
                    className="w-full h-1.5 rounded-full appearance-none cursor-pointer bg-white/15"
                  />
                </div>
              </div>
            )}

            {/* ============================================================= */}
            {/* 4. REDESIGNED SETTINGS PANEL (SETTINGS)                       */}
            {/* ============================================================= */}
            {activePanel === 'settings' && (
              <div className="flex flex-col gap-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-white tracking-tight">Ayarlar</h3>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Kapat"
                    className="w-8 h-8 rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Session Lengths */}
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400 font-medium">Seans süreleri</span>
                    <button
                      type="button"
                      onClick={resetCompletedSessions}
                      className="font-medium hover:underline cursor-pointer"
                      style={{ color: accent.hex }}
                    >
                      Sayaçları sıfırla
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {[
                      {
                        label: 'Odaklan',
                        val: workMinutes,
                        dec: () => setWorkMinutes(Math.max(5, workMinutes - 5)),
                        inc: () => setWorkMinutes(Math.min(120, workMinutes + 5)),
                      },
                      {
                        label: 'Kısa Mola',
                        val: breakMinutes,
                        dec: () => setBreakMinutes(Math.max(1, breakMinutes - 1)),
                        inc: () => setBreakMinutes(Math.min(30, breakMinutes + 1)),
                      },
                      {
                        label: 'Uzun Mola',
                        val: longBreakMinutes,
                        dec: () => setLongBreakMinutes(Math.max(5, longBreakMinutes - 5)),
                        inc: () => setLongBreakMinutes(Math.min(60, longBreakMinutes + 5)),
                      },
                    ].map((item) => (
                      <div key={item.label} className="flex flex-col items-center gap-1.5">
                        <span className="text-xs font-medium text-white/90">{item.label}</span>
                        <div className="w-full rounded-xl bg-white/[0.05] border border-white/10 px-1.5 py-2 flex items-center justify-between">
                          <button
                            type="button"
                            onClick={item.dec}
                            aria-label={`${item.label} azalt`}
                            className="w-6 h-6 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <div className="text-center leading-tight">
                            <div className="text-sm font-bold text-white tabular-nums-strict">
                              {item.val}
                            </div>
                            <div className="text-[10px] text-slate-400">dk</div>
                          </div>
                          <button
                            type="button"
                            onClick={item.inc}
                            aria-label={`${item.label} artır`}
                            className="w-6 h-6 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Cycle Section */}
                <div className="flex flex-col gap-3.5 pt-4 border-t border-white/10">
                  <span className="text-xs font-medium text-slate-400">Döngü</span>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs text-slate-200">Uzun mola öncesi odak seansı</span>
                    <div className="rounded-xl bg-white/[0.05] border border-white/10 px-1.5 py-1 flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setLongBreakInterval(longBreakInterval - 1)}
                        aria-label="Seans sayısını azalt"
                        className="w-6 h-6 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-sm font-bold text-white tabular-nums-strict w-4 text-center">
                        {longBreakInterval}
                      </span>
                      <button
                        type="button"
                        onClick={() => setLongBreakInterval(longBreakInterval + 1)}
                        aria-label="Seans sayısını artır"
                        className="w-6 h-6 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs text-slate-200">Molaları otomatik başlat</span>
                    <ToggleSwitch
                      checked={autoStartBreaks}
                      onChange={setAutoStartBreaks}
                      accentHex={accent.hex}
                      ariaLabel="Molaları otomatik başlat"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs text-slate-200">Odağı otomatik başlat</span>
                    <ToggleSwitch
                      checked={autoStartFocus}
                      onChange={setAutoStartFocus}
                      accentHex={accent.hex}
                      ariaLabel="Odağı otomatik başlat"
                    />
                  </div>
                </div>

                {/* Alarm Section */}
                <div className="flex flex-col gap-3.5 pt-4 border-t border-white/10">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-white flex items-center gap-2">
                      <Bell className="w-4 h-4 text-slate-400" />
                      <span>Alarm sesi</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          unlockFocusAudio();
                          const vol = alarmVolume > 0 ? alarmVolume : 85;
                          if (alarmVolume === 0) setAlarmVolume(85);
                          void playAlarmSound(alarmSound, vol);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11px] font-medium text-slate-200 hover:text-white flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Volume2 className="w-3 h-3" style={{ color: accent.hex }} />
                        <span>Test et</span>
                      </button>
                      <ToggleSwitch
                        checked={soundEnabled}
                        onChange={setSoundEnabled}
                        accentHex={accent.hex}
                        ariaLabel="Alarm sesini aç veya kapat"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-5 gap-1.5">
                    {ALARM_OPTIONS.map((opt) => {
                      const active = alarmSound === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setAlarmSound(opt.id)}
                          className="py-2 px-1 rounded-xl border text-[11px] font-semibold flex items-center justify-center gap-0.5 transition-colors cursor-pointer whitespace-nowrap"
                          style={{
                            backgroundColor: active ? accent.soft : 'rgba(255,255,255,0.04)',
                            borderColor: active ? accent.border : 'rgba(255,255,255,0.08)',
                            color: active ? '#ffffff' : '#cbd5e1',
                          }}
                        >
                          {active && <Check className="w-3 h-3 shrink-0" style={{ color: accent.hex }} />}
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-xs text-slate-400 shrink-0">Ses</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={alarmVolume}
                      onChange={(e) => setAlarmVolume(Number(e.target.value))}
                      style={{ accentColor: accent.hex }}
                      className="w-full h-1.5 rounded-full appearance-none cursor-pointer bg-white/15"
                    />
                    <span className="text-xs text-slate-300 tabular-nums-strict w-9 text-right">
                      {alarmVolume}%
                    </span>
                  </div>
                </div>

                {/* Desktop Notifications */}
                <div className="flex items-center justify-between gap-3 pt-4 border-t border-white/10">
                  <span className="text-xs text-slate-200 flex items-center gap-2">
                    <Monitor className="w-4 h-4 text-slate-400" />
                    <span>Masaüstü bildirimleri</span>
                  </span>
                  <ToggleSwitch
                    checked={notifEnabled}
                    onChange={handleToggleNotifications}
                    accentHex={accent.hex}
                    ariaLabel="Masaüstü bildirimleri"
                  />
                </div>

                {/* Bottom Utility Rows: Shortcuts & Data */}
                <div className="flex flex-col gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowShortcuts((prev) => !prev)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 flex items-center justify-between text-xs font-medium text-white transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Keyboard className="w-4 h-4 text-slate-400" />
                      <span>Klavye kısayolları</span>
                    </span>
                    <ChevronRight
                      className={`w-4 h-4 text-slate-400 transition-transform ${
                        showShortcuts ? 'rotate-90' : ''
                      }`}
                    />
                  </button>

                  {showShortcuts && (
                    <div className="rounded-xl bg-black/35 border border-white/10 p-3 grid grid-cols-2 gap-2 text-xs text-slate-300">
                      <div className="flex items-center justify-between">
                        <span>Başlat / Duraklat</span>
                        <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-[11px] font-mono text-white">
                          Space
                        </kbd>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Müzik paneli</span>
                        <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-[11px] font-mono text-white">
                          M
                        </kbd>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Görevler</span>
                        <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-[11px] font-mono text-white">
                          T
                        </kbd>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Tam ekran</span>
                        <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-[11px] font-mono text-white">
                          F
                        </kbd>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowDataSection((prev) => !prev)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 flex items-center justify-between text-xs font-medium text-white transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Database className="w-4 h-4 text-slate-400" />
                      <span>Verilerin</span>
                    </span>
                    <ChevronRight
                      className={`w-4 h-4 text-slate-400 transition-transform ${
                        showDataSection ? 'rotate-90' : ''
                      }`}
                    />
                  </button>

                  {showDataSection && (
                    <div className="rounded-xl bg-black/35 border border-white/10 p-3 flex flex-col gap-2 text-xs text-slate-400">
                      <p className="leading-relaxed">
                        Odak sürelerin, görevlerin, müzik linklerin ve tema ayarların yalnızca bu tarayıcıda saklanır.
                      </p>
                      <button
                        type="button"
                        onClick={resetCompletedSessions}
                        className="self-start text-xs font-semibold text-red-400 hover:text-red-300 cursor-pointer"
                      >
                        Bugünkü odak sayacını sıfırla
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
