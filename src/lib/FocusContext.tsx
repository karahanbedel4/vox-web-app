import React, { createContext, useContext, useState, useEffect, useRef, useMemo, ReactNode } from 'react';
import { appStorage } from './storage';
import { triggerHapticImpact, triggerHapticNotification } from './haptics';

export type TaskPriority = 'high' | 'medium' | 'low';
export type FocusMode = 'work' | 'shortBreak' | 'longBreak';
export type AlarmSoundType = 'chime' | 'bell' | 'digital' | 'soft' | 'piano';

export interface FocusTask {
  id: string;
  text: string;
  done: boolean;
  priority?: TaskPriority;
  dueDate?: string;
  labels?: string[];
  createdAt?: number;
}

export interface AddTaskOptions {
  priority?: TaskPriority;
  dueDate?: string;
  labels?: string[];
}

export interface DailyChallenge {
  dateKey: string;
  targetMinutes: number;
  accepted: boolean;
  completed: boolean;
}

export const MOTIVATIONAL_FOCUS_QUOTES = [
  { text: 'Geleceğinin sırrı, günlük rutininde saklıdır.', category: 'Rutin' },
  { text: 'Derin odaklanma, gürültülü dünyada en nadir süper güçtür.', category: 'Odak' },
  { text: 'Küçük adımların disiplini, büyük işlerin sessiz mimarıdır.', category: 'Disiplin' },
  { text: 'Zihnini tek bir noktaya topladığında zaman genişler.', category: 'Akış' },
  { text: 'Düşüncelerini sadeleştir, dikkatini hedefine kilitle.', category: 'Netlik' },
  { text: 'Hiçbir bildirim senin bu derin çalışma anından daha değerli değil.', category: 'Tam Odak' },
  { text: 'Bugünkü sarsılmaz konsantrasyonun, yarınki özgürlüğün olacak.', category: 'Gelecek' },
  { text: 'Az ama öz işler yapmak, her şeye yetişmeye çalışmaktan üstündür.', category: 'Sadelik' },
];

export function playTaskCompleteChime(volume = 0.8) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    const scale = Math.max(0.05, Math.min(1, volume));

    const notes = [1046.5, 1318.51, 1567.98];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gainNode.gain.setValueAtTime(0.0001, now + i * 0.07);
      gainNode.gain.linearRampToValueAtTime(0.16 * scale, now + i * 0.07 + 0.02);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.07 + 0.45);
      osc.connect(gainNode);
      gainNode.connect(ctx.destination);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.5);
    });
  } catch {}
}

/**
 * Synthesizes 5 distinct calm alarm sounds using Web Audio API.
 */
export function playAlarmSound(type: AlarmSoundType = 'soft', volumePercent = 80) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    const vol = Math.max(0.02, Math.min(1, volumePercent / 100));

    if (type === 'chime') {
      const notes = [587.33, 880, 1174.66];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.14);
        gain.gain.setValueAtTime(0.0001, now + idx * 0.14);
        gain.gain.linearRampToValueAtTime(0.28 * vol, now + idx * 0.14 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 1.4);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.14);
        osc.stop(now + idx * 0.14 + 1.5);
      });
    } else if (type === 'bell') {
      const freqs = [528, 1056, 1584, 2112];
      const gains = [0.38, 0.16, 0.08, 0.04];
      freqs.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(gains[idx] * vol, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 2.9);
      });
    } else if (type === 'digital') {
      [0, 0.22, 0.44].forEach((offset) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(980, now + offset);
        gain.gain.setValueAtTime(0.0001, now + offset);
        gain.gain.linearRampToValueAtTime(0.12 * vol, now + offset + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.14);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.16);
      });
    } else if (type === 'piano') {
      const chord = [261.63, 329.63, 392.0, 523.25];
      chord.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const start = now + idx * 0.12;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.22 * vol, start + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.8);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 1.9);
      });
    } else {
      // 'soft' warm harmonic swell
      [432, 648].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime((idx === 0 ? 0.26 : 0.12) * vol, now + 0.18);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 2.3);
      });
    }
  } catch {}
}

export function playMindfulnessBell() {
  playAlarmSound('bell', 85);
}

export function sendPomodoroWebNotification(title: string, body: string) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;

  if (Notification.permission === 'granted') {
    try {
      if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        navigator.serviceWorker.ready
          .then((reg) => {
            reg
              .showNotification(title, {
                body,
                icon: '/icon.png',
                badge: '/icon.png',
                tag: 'vox-pomodoro-sync',
                renotify: true,
                silent: false,
              } as NotificationOptions)
              .catch(() => {
                new Notification(title, { body, icon: '/icon.png', tag: 'vox-pomodoro' });
              });
          })
          .catch(() => {
            new Notification(title, { body, icon: '/icon.png', tag: 'vox-pomodoro' });
          });
      } else {
        new Notification(title, { body, icon: '/icon.png', tag: 'vox-pomodoro' });
      }
    } catch {}
  }
}

export function formatFocusTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export function getDateKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export interface SessionSummaryData {
  completedTasks: string[];
  durationMins: number;
  roundNumber: number;
  motivationalPraise: string;
}

export interface CelebrationToastData {
  id: number;
  taskText: string;
  quote: string;
}

interface DailyFocusStats {
  dateKey: string;
  focusCount: number;
  shortBreakCount: number;
  longBreakCount: number;
  todayFocusMinutes: number;
  streakDays: number;
  bestStreakDays: number;
  lastActiveDateKey: string;
  dailyHistory: Record<string, number>;
  monthChallengesAccepted: number;
  monthChallengesCompleted: number;
  challengesMonthKey: string;
}

interface FocusContextType {
  // Timer State
  workMinutes: number;
  breakMinutes: number;
  longBreakMinutes: number;
  longBreakInterval: number;
  sessionType: FocusMode;
  timeLeft: number;
  isRunning: boolean;
  targetRounds: number;
  completedSessions: number;
  focusCount: number;
  shortBreakCount: number;
  longBreakCount: number;
  todayFocusMinutes: number;
  streakDays: number;
  bestStreakDays: number;
  dailyHistory: Record<string, number>;
  monthChallengesAccepted: number;
  monthChallengesCompleted: number;
  dailyChallenge: DailyChallenge | null;
  focusGoal: string;
  totalDurationSeconds: number;
  progressPercent: number;
  autoStartBreaks: boolean;
  autoStartFocus: boolean;
  soundEnabled: boolean;
  alarmSound: AlarmSoundType;
  alarmVolume: number;
  justCompletedFocus: boolean;

  // Actions
  setWorkMinutes: (mins: number) => void;
  setBreakMinutes: (mins: number) => void;
  setLongBreakMinutes: (mins: number) => void;
  setLongBreakInterval: (count: number) => void;
  setTargetRounds: (rounds: number) => void;
  setAutoStartBreaks: (enabled: boolean) => void;
  setAutoStartFocus: (enabled: boolean) => void;
  setSoundEnabled: (enabled: boolean) => void;
  setAlarmSound: (sound: AlarmSoundType) => void;
  setAlarmVolume: (vol: number) => void;
  acceptDailyChallenge: (targetMinutes: number) => void;
  resetCompletedSessions: () => void;
  setFocusGoal: (goal: string) => void;
  toggleTimer: () => void;
  resetTimer: () => void;
  completeCurrentSession: () => void;
  skipSession: () => void;
  setSessionType: (type: FocusMode | 'break') => void;
  startBreak: (autoStart?: boolean) => void;
  skipBreakAndStartWork: (autoStart?: boolean) => void;
  closeSessionSummaryModal: () => void;

  // Tasks
  tasks: FocusTask[];
  filteredTasks: FocusTask[];
  taskFilter: 'all' | 'pending' | 'completed';
  activeTaskId: string | null;
  setActiveTaskId: (id: string | null) => void;
  setTaskFilter: (filter: 'all' | 'pending' | 'completed') => void;
  addTask: (text: string, options?: AddTaskOptions) => void;
  updateTask: (id: string, updates: Partial<FocusTask>) => void;
  reorderTasks: (fromId: string, toId: string) => void;
  toggleTaskDone: (id: string) => void;
  removeTask: (id: string) => void;
  saveEditingTask: (id: string, text: string) => void;
  clearCompletedTasks: () => void;

  // Quotes
  quoteIndex: number;
  customQuote: string;
  setCustomQuote: (quote: string) => void;
  handleNextQuote: () => void;

  // Modals & Toasts
  showSessionSummaryModal: boolean;
  setShowSessionSummaryModal: (show: boolean) => void;
  sessionSummaryData: SessionSummaryData | null;
  celebrationToast: CelebrationToastData | null;
  setCelebrationToast: (toast: CelebrationToastData | null) => void;
  statusMessage: string | null;
  showTemporaryStatus: (msg: string) => void;

  // Top banner manual minimize
  isTopBannerDismissed: boolean;
  setIsTopBannerDismissed: (dismissed: boolean) => void;
}

const FocusContext = createContext<FocusContextType | undefined>(undefined);

function getMonthKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function loadInitialStats(): DailyFocusStats {
  const today = getDateKey();
  const monthKey = getMonthKey();
  const fallback: DailyFocusStats = {
    dateKey: today,
    focusCount: 0,
    shortBreakCount: 0,
    longBreakCount: 0,
    todayFocusMinutes: 0,
    streakDays: 0,
    bestStreakDays: 0,
    lastActiveDateKey: '',
    dailyHistory: {},
    monthChallengesAccepted: 0,
    monthChallengesCompleted: 0,
    challengesMonthKey: monthKey,
  };
  try {
    const raw = appStorage.getItemSync('vox_focus_daily_stats_v2');
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<DailyFocusStats>;
    const history: Record<string, number> = parsed.dailyHistory && typeof parsed.dailyHistory === 'object' ? parsed.dailyHistory : {};
    const sameMonth = parsed.challengesMonthKey === monthKey;
    const bestStreak = Math.max(parsed.bestStreakDays || 0, parsed.streakDays || 0);

    if (parsed.dateKey === today) {
      return {
        ...fallback,
        ...parsed,
        bestStreakDays: bestStreak,
        dailyHistory: history,
        monthChallengesAccepted: sameMonth ? parsed.monthChallengesAccepted || 0 : 0,
        monthChallengesCompleted: sameMonth ? parsed.monthChallengesCompleted || 0 : 0,
        challengesMonthKey: monthKey,
      };
    }

    const yesterdayDate = new Date();
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    const yesterdayKey = getDateKey(yesterdayDate);
    const preservedStreak = parsed.lastActiveDateKey === yesterdayKey ? parsed.streakDays || 0 : 0;

    return {
      ...fallback,
      streakDays: preservedStreak,
      bestStreakDays: Math.max(bestStreak, preservedStreak),
      lastActiveDateKey: parsed.lastActiveDateKey || '',
      dailyHistory: history,
      monthChallengesAccepted: sameMonth ? parsed.monthChallengesAccepted || 0 : 0,
      monthChallengesCompleted: sameMonth ? parsed.monthChallengesCompleted || 0 : 0,
      challengesMonthKey: monthKey,
    };
  } catch {
    return fallback;
  }
}

export const FocusProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [workMinutes, setWorkMinutesState] = useState<number>(() => {
    try {
      const saved = appStorage.getItemSync('vox_focus_work_mins');
      return saved ? Math.max(1, Math.min(120, parseInt(saved, 10) || 25)) : 25;
    } catch {
      return 25;
    }
  });

  const [breakMinutes, setBreakMinutesState] = useState<number>(() => {
    try {
      const saved = appStorage.getItemSync('vox_focus_break_mins');
      return saved ? Math.max(1, Math.min(60, parseInt(saved, 10) || 5)) : 5;
    } catch {
      return 5;
    }
  });

  const [longBreakMinutes, setLongBreakMinutesState] = useState<number>(() => {
    try {
      const saved = appStorage.getItemSync('vox_focus_long_break_mins');
      return saved ? Math.max(5, Math.min(60, parseInt(saved, 10) || 15)) : 15;
    } catch {
      return 15;
    }
  });

  const [longBreakInterval, setLongBreakIntervalState] = useState<number>(() => {
    try {
      const saved = appStorage.getItemSync('vox_focus_long_break_interval');
      return saved ? Math.max(2, Math.min(8, parseInt(saved, 10) || 4)) : 4;
    } catch {
      return 4;
    }
  });

  const [autoStartBreaks, setAutoStartBreaksState] = useState<boolean>(() => {
    try {
      return appStorage.getItemSync('vox_focus_autostart_breaks') === 'true';
    } catch {
      return false;
    }
  });

  const [autoStartFocus, setAutoStartFocusState] = useState<boolean>(() => {
    try {
      return appStorage.getItemSync('vox_focus_autostart_focus') === 'true';
    } catch {
      return false;
    }
  });

  const [soundEnabled, setSoundEnabledState] = useState<boolean>(() => {
    try {
      const saved = appStorage.getItemSync('vox_focus_sound_enabled');
      return saved === null ? true : saved !== 'false';
    } catch {
      return true;
    }
  });

  const [alarmSound, setAlarmSoundState] = useState<AlarmSoundType>(() => {
    try {
      const saved = appStorage.getItemSync('vox_focus_alarm_sound') as AlarmSoundType | null;
      if (saved && ['chime', 'bell', 'digital', 'soft', 'piano'].includes(saved)) return saved;
    } catch {}
    return 'soft';
  });

  const [alarmVolume, setAlarmVolumeState] = useState<number>(() => {
    try {
      const saved = appStorage.getItemSync('vox_focus_alarm_volume');
      if (saved !== null) {
        const n = parseInt(saved, 10);
        if (!Number.isNaN(n)) return Math.max(0, Math.min(100, n));
      }
    } catch {}
    return 80;
  });

  const [sessionType, setSessionTypeState] = useState<FocusMode>('work');
  const [timeLeft, setTimeLeft] = useState<number>(workMinutes * 60);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [justCompletedFocus, setJustCompletedFocus] = useState<boolean>(false);

  const [stats, setStats] = useState<DailyFocusStats>(loadInitialStats);

  const [dailyChallenge, setDailyChallenge] = useState<DailyChallenge | null>(() => {
    try {
      const raw = appStorage.getItemSync('vox_focus_daily_challenge_v1');
      if (!raw) return null;
      const parsed: DailyChallenge = JSON.parse(raw);
      if (parsed.dateKey === getDateKey()) return parsed;
    } catch {}
    return null;
  });

  useEffect(() => {
    try {
      appStorage.setItemSync('vox_focus_daily_stats_v2', JSON.stringify(stats));
    } catch {}
  }, [stats]);

  useEffect(() => {
    try {
      if (dailyChallenge) {
        appStorage.setItemSync('vox_focus_daily_challenge_v1', JSON.stringify(dailyChallenge));
      }
    } catch {}
  }, [dailyChallenge]);

  const [targetRounds, setTargetRoundsState] = useState<number>(() => {
    try {
      const saved = appStorage.getItemSync('vox_focus_target_rounds');
      return saved ? Math.max(1, parseInt(saved, 10) || 4) : 4;
    } catch {
      return 4;
    }
  });

  const [isTopBannerDismissed, setIsTopBannerDismissed] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const endTimeRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);

  const getModeSeconds = (mode: FocusMode) => {
    if (mode === 'shortBreak') return breakMinutes * 60;
    if (mode === 'longBreak') return longBreakMinutes * 60;
    return workMinutes * 60;
  };

  const setSessionType = (rawType: FocusMode | 'break') => {
    const normalized: FocusMode = rawType === 'break' ? 'shortBreak' : rawType;
    setIsRunning(false);
    endTimeRef.current = null;
    setSessionTypeState(normalized);
    setTimeLeft(getModeSeconds(normalized));
    if (normalized === 'work') {
      setJustCompletedFocus(false);
    }
  };

  const setLongBreakInterval = (count: number) => {
    const val = Math.max(2, Math.min(8, count || 4));
    setLongBreakIntervalState(val);
    try {
      appStorage.setItemSync('vox_focus_long_break_interval', String(val));
    } catch {}
  };

  const setTargetRounds = (rounds: number) => {
    const val = Math.max(1, Math.min(12, rounds || 4));
    setTargetRoundsState(val);
    try {
      appStorage.setItemSync('vox_focus_target_rounds', val.toString());
    } catch {}
  };

  const setAutoStartBreaks = (enabled: boolean) => {
    setAutoStartBreaksState(enabled);
    try {
      appStorage.setItemSync('vox_focus_autostart_breaks', enabled ? 'true' : 'false');
    } catch {}
  };

  const setAutoStartFocus = (enabled: boolean) => {
    setAutoStartFocusState(enabled);
    try {
      appStorage.setItemSync('vox_focus_autostart_focus', enabled ? 'true' : 'false');
    } catch {}
  };

  const setSoundEnabled = (enabled: boolean) => {
    setSoundEnabledState(enabled);
    try {
      appStorage.setItemSync('vox_focus_sound_enabled', enabled ? 'true' : 'false');
    } catch {}
  };

  const setAlarmSound = (sound: AlarmSoundType) => {
    setAlarmSoundState(sound);
    try {
      appStorage.setItemSync('vox_focus_alarm_sound', sound);
    } catch {}
    playAlarmSound(sound, alarmVolume);
  };

  const setAlarmVolume = (vol: number) => {
    const safe = Math.max(0, Math.min(100, vol));
    setAlarmVolumeState(safe);
    try {
      appStorage.setItemSync('vox_focus_alarm_volume', String(safe));
    } catch {}
  };

  const acceptDailyChallenge = (targetMinutes: number) => {
    const safeMins = Math.max(15, Math.min(720, targetMinutes));
    const today = getDateKey();
    const alreadyAcceptedToday = Boolean(dailyChallenge && dailyChallenge.dateKey === today && dailyChallenge.accepted);
    const alreadyDone = stats.todayFocusMinutes >= safeMins;

    setDailyChallenge({
      dateKey: today,
      targetMinutes: safeMins,
      accepted: true,
      completed: alreadyDone,
    });

    if (!alreadyAcceptedToday) {
      setStats((prev) => ({
        ...prev,
        monthChallengesAccepted: prev.monthChallengesAccepted + 1,
        monthChallengesCompleted: alreadyDone
          ? prev.monthChallengesCompleted + 1
          : prev.monthChallengesCompleted,
      }));
    }
    showTemporaryStatus(`Günün hedefi belirlendi: ${Math.floor(safeMins / 60)} sa ${safeMins % 60 > 0 ? `${safeMins % 60} dk` : ''}`.trim());
  };

  const resetCompletedSessions = () => {
    const today = getDateKey();
    setStats((prev) => {
      const nextHistory = { ...prev.dailyHistory };
      delete nextHistory[today];
      return {
        ...prev,
        focusCount: 0,
        shortBreakCount: 0,
        longBreakCount: 0,
        todayFocusMinutes: 0,
        dailyHistory: nextHistory,
      };
    });
    showTemporaryStatus('Bugünkü sayaçlar sıfırlandı');
  };

  const [focusGoal, setFocusGoalState] = useState<string>(() => {
    try {
      return appStorage.getItemSync('vox_focus_goal') || 'Odaklanma Seansı';
    } catch {
      return 'Odaklanma Seansı';
    }
  });

  const setFocusGoal = (goal: string) => {
    setFocusGoalState(goal);
    try {
      appStorage.setItemSync('vox_focus_goal', goal);
    } catch {}
  };

  const setWorkMinutes = (mins: number) => {
    const safe = Math.max(1, Math.min(120, mins));
    setWorkMinutesState(safe);
    try {
      appStorage.setItemSync('vox_focus_work_mins', safe.toString());
    } catch {}
    if (sessionType === 'work' && !isRunning) {
      setTimeLeft(safe * 60);
      endTimeRef.current = null;
    }
  };

  const setBreakMinutes = (mins: number) => {
    const safe = Math.max(1, Math.min(60, mins));
    setBreakMinutesState(safe);
    try {
      appStorage.setItemSync('vox_focus_break_mins', safe.toString());
    } catch {}
    if (sessionType === 'shortBreak' && !isRunning) {
      setTimeLeft(safe * 60);
      endTimeRef.current = null;
    }
  };

  const setLongBreakMinutes = (mins: number) => {
    const safe = Math.max(5, Math.min(60, mins));
    setLongBreakMinutesState(safe);
    try {
      appStorage.setItemSync('vox_focus_long_break_mins', safe.toString());
    } catch {}
    if (sessionType === 'longBreak' && !isRunning) {
      setTimeLeft(safe * 60);
      endTimeRef.current = null;
    }
  };

  const [tasks, setTasks] = useState<FocusTask[]>(() => {
    try {
      const saved = appStorage.getItemSync('vox_focus_tasks');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.map((t: FocusTask) => ({
            ...t,
            priority: t.priority || 'medium',
            labels: Array.isArray(t.labels) ? t.labels : [],
          }));
        }
      }
    } catch {}
    return [];
  });

  const [activeTaskId, setActiveTaskIdState] = useState<string | null>(() => {
    try {
      return appStorage.getItemSync('vox_focus_active_task_id') || null;
    } catch {
      return null;
    }
  });

  const setActiveTaskId = (id: string | null) => {
    setActiveTaskIdState(id);
    try {
      if (id) appStorage.setItemSync('vox_focus_active_task_id', id);
      else appStorage.removeItem('vox_focus_active_task_id');
    } catch {}
  };

  useEffect(() => {
    try {
      appStorage.setItemSync('vox_focus_tasks', JSON.stringify(tasks));
    } catch {}
  }, [tasks]);

  const [taskFilter, setTaskFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [sessionCompletedTaskIds, setSessionCompletedTaskIds] = useState<string[]>([]);
  const [celebrationToast, setCelebrationToast] = useState<CelebrationToastData | null>(null);
  const [showSessionSummaryModal, setShowSessionSummaryModal] = useState<boolean>(false);
  const [sessionSummaryData, setSessionSummaryData] = useState<SessionSummaryData | null>(null);

  const [quoteIndex, setQuoteIndex] = useState<number>(0);
  const [customQuote, setCustomQuoteState] = useState<string>(() => {
    try {
      return appStorage.getItemSync('vox_focus_custom_quote') || '';
    } catch {
      return '';
    }
  });

  const setCustomQuote = (quote: string) => {
    const trimmed = quote.trim();
    setCustomQuoteState(trimmed);
    try {
      if (trimmed) appStorage.setItemSync('vox_focus_custom_quote', trimmed);
      else appStorage.removeItem('vox_focus_custom_quote');
    } catch {}
  };

  const handleNextQuote = () => {
    triggerHapticImpact('light').catch(() => {});
    if (customQuote) setCustomQuote('');
    setQuoteIndex((prev) => (prev + 1) % MOTIVATIONAL_FOCUS_QUOTES.length);
  };

  const showTemporaryStatus = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => {
      setStatusMessage((current) => (current === msg ? null : current));
    }, 2600);
  };

  const filteredTasks = useMemo(() => {
    if (taskFilter === 'pending') return tasks.filter((t) => !t.done);
    if (taskFilter === 'completed') return tasks.filter((t) => t.done);
    return tasks;
  }, [tasks, taskFilter]);

  const addTask = (text: string, options?: AddTaskOptions) => {
    if (!text.trim()) return;
    const newTask: FocusTask = {
      id: `task_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      text: text.trim(),
      done: false,
      priority: options?.priority || 'medium',
      dueDate: options?.dueDate || undefined,
      labels: options?.labels || [],
      createdAt: Date.now(),
    };
    setTasks((prev) => [newTask, ...prev]);
    triggerHapticImpact('light').catch(() => {});
    showTemporaryStatus('Görev eklendi');
  };

  const updateTask = (id: string, updates: Partial<FocusTask>) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...updates } : t)));
  };

  const reorderTasks = (fromId: string, toId: string) => {
    if (fromId === toId) return;
    setTasks((prev) => {
      const fromIndex = prev.findIndex((t) => t.id === fromId);
      const toIndex = prev.findIndex((t) => t.id === toId);
      if (fromIndex === -1 || toIndex === -1) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  const toggleTaskDone = (id: string) => {
    const targetTask = tasks.find((t) => t.id === id);
    const willBeDone = targetTask ? !targetTask.done : false;

    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));

    if (willBeDone && targetTask) {
      if (soundEnabled) playTaskCompleteChime(alarmVolume / 100);
      triggerHapticNotification('success').catch(() => {});
      setSessionCompletedTaskIds((prev) => [...prev, id]);
      if (activeTaskId === id) setActiveTaskId(null);

      const randomQuote = MOTIVATIONAL_FOCUS_QUOTES[Math.floor(Math.random() * MOTIVATIONAL_FOCUS_QUOTES.length)].text;
      setCelebrationToast({
        id: Date.now(),
        taskText: targetTask.text,
        quote: randomQuote,
      });
      setTimeout(() => setCelebrationToast(null), 4000);
    } else {
      triggerHapticImpact('light').catch(() => {});
      setSessionCompletedTaskIds((prev) => prev.filter((tid) => tid !== id));
    }
  };

  const removeTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    setSessionCompletedTaskIds((prev) => prev.filter((tid) => tid !== id));
    if (activeTaskId === id) setActiveTaskId(null);
    triggerHapticImpact('light').catch(() => {});
  };

  const saveEditingTask = (id: string, text: string) => {
    if (!text.trim()) {
      removeTask(id);
      return;
    }
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, text: text.trim() } : t)));
    triggerHapticImpact('light').catch(() => {});
  };

  const clearCompletedTasks = () => {
    const completedCount = tasks.filter((t) => t.done).length;
    if (completedCount === 0) return;
    setTasks((prev) => prev.filter((t) => !t.done));
    triggerHapticImpact('medium').catch(() => {});
    showTemporaryStatus(`${completedCount} tamamlanan görev temizlendi`);
  };

  const recordSessionCompletion = (mode: FocusMode, elapsedMinutes: number) => {
    const today = getDateKey();
    const addedMins = mode === 'work' ? Math.max(1, elapsedMinutes) : 0;

    setStats((prev) => {
      const nextTodayMins = prev.todayFocusMinutes + addedMins;
      const nextStreak =
        mode === 'work'
          ? prev.lastActiveDateKey === today
            ? Math.max(1, prev.streakDays)
            : prev.streakDays + 1
          : prev.streakDays;
      const nextBestStreak = Math.max(prev.bestStreakDays, nextStreak);
      const nextHistory = {
        ...prev.dailyHistory,
        ...(mode === 'work' ? { [today]: (prev.dailyHistory[today] || 0) + addedMins } : {}),
      };

      let completedChallengeNow = false;
      if (
        mode === 'work' &&
        dailyChallenge &&
        dailyChallenge.dateKey === today &&
        dailyChallenge.accepted &&
        !dailyChallenge.completed &&
        nextTodayMins >= dailyChallenge.targetMinutes
      ) {
        completedChallengeNow = true;
        setDailyChallenge((curr) => (curr ? { ...curr, completed: true } : curr));
      }

      return {
        ...prev,
        dateKey: today,
        focusCount: mode === 'work' ? prev.focusCount + 1 : prev.focusCount,
        shortBreakCount: mode === 'shortBreak' ? prev.shortBreakCount + 1 : prev.shortBreakCount,
        longBreakCount: mode === 'longBreak' ? prev.longBreakCount + 1 : prev.longBreakCount,
        todayFocusMinutes: nextTodayMins,
        streakDays: nextStreak,
        bestStreakDays: nextBestStreak,
        lastActiveDateKey: mode === 'work' ? today : prev.lastActiveDateKey,
        dailyHistory: nextHistory,
        monthChallengesCompleted: completedChallengeNow
          ? prev.monthChallengesCompleted + 1
          : prev.monthChallengesCompleted,
      };
    });
  };

  const finishCurrentSessionInternal = (manualComplete: boolean) => {
    if (soundEnabled) playAlarmSound(alarmSound, alarmVolume);
    triggerHapticNotification('success').catch(() => {});

    if (sessionType === 'work') {
      const totalSecs = workMinutes * 60;
      const elapsedSecs = Math.max(0, totalSecs - timeLeft);
      const elapsedMins = manualComplete ? Math.max(1, Math.round(elapsedSecs / 60)) : workMinutes;
      const shouldCount = !manualComplete || elapsedSecs >= 30;

      if (shouldCount) {
        const nextFocusCount = stats.focusCount + 1;
        recordSessionCompletion('work', elapsedMins);

        const completedInThisSession = tasks
          .filter((t) => sessionCompletedTaskIds.includes(t.id))
          .map((t) => t.text);

        const randomPraise = MOTIVATIONAL_FOCUS_QUOTES[Math.floor(Math.random() * MOTIVATIONAL_FOCUS_QUOTES.length)].text;

        setSessionSummaryData({
          completedTasks: completedInThisSession,
          durationMins: elapsedMins,
          roundNumber: nextFocusCount,
          motivationalPraise: randomPraise,
        });
        setSessionCompletedTaskIds([]);
        setJustCompletedFocus(true);

        if (!manualComplete) {
          sendPomodoroWebNotification(
            'VOX Odaklanma Tamamlandı',
            `${workMinutes} dakikalık odaklanma bitti. Kısa bir mola verip gündem özetlerine göz atabilirsin.`
          );
        }

        const nextBreakMode: FocusMode =
          nextFocusCount % Math.max(2, longBreakInterval) === 0 ? 'longBreak' : 'shortBreak';
        const nextSecs = nextBreakMode === 'longBreak' ? longBreakMinutes * 60 : breakMinutes * 60;
        setSessionTypeState(nextBreakMode);
        setTimeLeft(nextSecs);

        if (autoStartBreaks && !manualComplete) {
          setIsRunning(true);
          endTimeRef.current = Date.now() + nextSecs * 1000;
        } else {
          setIsRunning(false);
          endTimeRef.current = null;
        }
        showTemporaryStatus(
          nextBreakMode === 'longBreak'
            ? 'Odak seansı tamamlandı — Uzun mola hazır'
            : 'Odak seansı tamamlandı — Mola zamanı'
        );
      } else {
        setIsRunning(false);
        endTimeRef.current = null;
        setTimeLeft(workMinutes * 60);
        showTemporaryStatus('Sayaç sıfırlandı');
      }
    } else {
      const finishedMode = sessionType;
      if (!manualComplete || getModeSeconds(finishedMode) - timeLeft >= 30) {
        recordSessionCompletion(finishedMode, finishedMode === 'longBreak' ? longBreakMinutes : breakMinutes);
      }
      const nextSecs = workMinutes * 60;
      setSessionTypeState('work');
      setTimeLeft(nextSecs);
      setJustCompletedFocus(false);

      if (autoStartFocus && !manualComplete) {
        setIsRunning(true);
        endTimeRef.current = Date.now() + nextSecs * 1000;
      } else {
        setIsRunning(false);
        endTimeRef.current = null;
      }

      if (!manualComplete) {
        sendPomodoroWebNotification(
          'Mola Tamamlandı',
          `Yeni ${workMinutes} dakikalık odaklanma seansına hazırsın.`
        );
      }
      showTemporaryStatus('Mola bitti — Yeni odak seansı hazır');
    }
  };

  const toggleTimer = () => {
    const willRun = !isRunning;
    setIsRunning(willRun);
    setIsTopBannerDismissed(false);
    triggerHapticImpact('medium').catch(() => {});

    if (willRun) {
      setJustCompletedFocus(false);
      endTimeRef.current = Date.now() + timeLeft * 1000;
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission().catch(() => {});
      }
      showTemporaryStatus(
        sessionType === 'work'
          ? 'Odaklanma başladı'
          : sessionType === 'longBreak'
          ? 'Uzun mola başladı'
          : 'Kısa mola başladı'
      );
    } else {
      endTimeRef.current = null;
      showTemporaryStatus('Duraklatıldı');
    }
  };

  const resetTimer = () => {
    setIsRunning(false);
    endTimeRef.current = null;
    if (timerRef.current) clearInterval(timerRef.current);
    setTimeLeft(getModeSeconds(sessionType));
    triggerHapticImpact('light').catch(() => {});
    showTemporaryStatus('Sayaç sıfırlandı');
  };

  const completeCurrentSession = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    finishCurrentSessionInternal(true);
  };

  const skipSession = () => {
    if (sessionType === 'work') setSessionType('shortBreak');
    else setSessionType('work');
    triggerHapticImpact('medium').catch(() => {});
  };

  const startBreak = (autoStart: boolean = true) => {
    setSessionTypeState('shortBreak');
    const nextSecs = breakMinutes * 60;
    setTimeLeft(nextSecs);
    endTimeRef.current = autoStart ? Date.now() + nextSecs * 1000 : null;
    setIsRunning(autoStart);
    setShowSessionSummaryModal(false);
    triggerHapticImpact('medium').catch(() => {});
  };

  const skipBreakAndStartWork = (autoStart: boolean = true) => {
    setSessionTypeState('work');
    const nextSecs = workMinutes * 60;
    setTimeLeft(nextSecs);
    endTimeRef.current = autoStart ? Date.now() + nextSecs * 1000 : null;
    setIsRunning(autoStart);
    setShowSessionSummaryModal(false);
    setJustCompletedFocus(false);
    triggerHapticImpact('medium').catch(() => {});
  };

  const closeSessionSummaryModal = () => {
    setShowSessionSummaryModal(false);
    triggerHapticImpact('light').catch(() => {});
  };

  useEffect(() => {
    if (!isRunning) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    if (!endTimeRef.current) {
      endTimeRef.current = Date.now() + timeLeft * 1000;
    }

    const tick = () => {
      if (!endTimeRef.current) return;
      const remainingMs = endTimeRef.current - Date.now();
      const remainingSecs = Math.max(0, Math.ceil(remainingMs / 1000));

      if (remainingSecs <= 0) {
        if (timerRef.current) clearInterval(timerRef.current);
        finishCurrentSessionInternal(false);
      } else {
        setTimeLeft(remainingSecs);
      }
    };

    tick();
    timerRef.current = window.setInterval(tick, 500);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && isRunning && endTimeRef.current) {
        tick();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [
    isRunning,
    sessionType,
    workMinutes,
    breakMinutes,
    longBreakMinutes,
    longBreakInterval,
    autoStartBreaks,
    autoStartFocus,
    soundEnabled,
    alarmSound,
    alarmVolume,
    stats.focusCount,
    tasks,
    sessionCompletedTaskIds,
    dailyChallenge,
  ]);

  const totalDurationSeconds = getModeSeconds(sessionType);
  const progressPercent =
    totalDurationSeconds > 0
      ? Math.min(100, Math.max(0, ((totalDurationSeconds - timeLeft) / totalDurationSeconds) * 100))
      : 0;

  return (
    <FocusContext.Provider
      value={{
        workMinutes,
        breakMinutes,
        longBreakMinutes,
        longBreakInterval,
        sessionType,
        timeLeft,
        isRunning,
        targetRounds,
        completedSessions: stats.focusCount,
        focusCount: stats.focusCount,
        shortBreakCount: stats.shortBreakCount,
        longBreakCount: stats.longBreakCount,
        todayFocusMinutes: stats.todayFocusMinutes,
        streakDays: stats.streakDays,
        bestStreakDays: stats.bestStreakDays,
        dailyHistory: stats.dailyHistory,
        monthChallengesAccepted: stats.monthChallengesAccepted,
        monthChallengesCompleted: stats.monthChallengesCompleted,
        dailyChallenge,
        focusGoal,
        totalDurationSeconds,
        progressPercent,
        autoStartBreaks,
        autoStartFocus,
        soundEnabled,
        alarmSound,
        alarmVolume,
        justCompletedFocus,
        setWorkMinutes,
        setBreakMinutes,
        setLongBreakMinutes,
        setLongBreakInterval,
        setTargetRounds,
        setAutoStartBreaks,
        setAutoStartFocus,
        setSoundEnabled,
        setAlarmSound,
        setAlarmVolume,
        acceptDailyChallenge,
        resetCompletedSessions,
        setFocusGoal,
        toggleTimer,
        resetTimer,
        completeCurrentSession,
        skipSession,
        setSessionType,
        startBreak,
        skipBreakAndStartWork,
        closeSessionSummaryModal,
        tasks,
        filteredTasks,
        taskFilter,
        activeTaskId,
        setActiveTaskId,
        setTaskFilter,
        addTask,
        updateTask,
        reorderTasks,
        toggleTaskDone,
        removeTask,
        saveEditingTask,
        clearCompletedTasks,
        quoteIndex,
        customQuote,
        setCustomQuote,
        handleNextQuote,
        showSessionSummaryModal,
        setShowSessionSummaryModal,
        sessionSummaryData,
        celebrationToast,
        setCelebrationToast,
        statusMessage,
        showTemporaryStatus,
        isTopBannerDismissed,
        setIsTopBannerDismissed,
      }}
    >
      {children}
    </FocusContext.Provider>
  );
};

export function useFocus() {
  const context = useContext(FocusContext);
  if (!context) {
    throw new Error('useFocus must be used within a FocusProvider');
  }
  return context;
}
