import React, { createContext, useContext, useState, useEffect, useRef, useMemo, ReactNode } from 'react';
import { appStorage } from './storage';
import { triggerHapticImpact, triggerHapticNotification } from './haptics';

export type TaskPriority = 'high' | 'medium' | 'low';
export type FocusMode = 'work' | 'shortBreak' | 'longBreak';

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

/**
 * Synthesizes an uplifting harmonic chime when a task is completed.
 */
export function playTaskCompleteChime() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime;

    const notes = [1046.5, 1318.51, 1567.98];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gainNode.gain.setValueAtTime(0.0001, now + i * 0.07);
      gainNode.gain.linearRampToValueAtTime(0.16, now + i * 0.07 + 0.02);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.07 + 0.45);
      osc.connect(gainNode);
      gainNode.connect(ctx.destination);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.5);
    });
  } catch (e) {}
}

/**
 * Synthesizes a serene Mindfulness Bell / Chime sound using Web Audio API.
 */
export function playMindfulnessBell() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;

    const freqs = [528, 1056, 1584, 2112];
    const gains = [0.42, 0.18, 0.09, 0.04];

    freqs.forEach((freq, index) => {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      gainNode.gain.setValueAtTime(0.0001, now);
      gainNode.gain.linearRampToValueAtTime(gains[index], now + 0.04);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 3.2);

      osc.connect(gainNode);
      gainNode.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 3.3);
    });
  } catch (e) {
    console.warn('Audio synthesis notice:', e);
  }
}

/**
 * Browser Web Notification Dispatcher with ServiceWorker fallback
 */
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
    } catch (e) {
      console.warn('Notification notice:', e);
    }
  }
}

export function formatFocusTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

function getTodayDateKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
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
  lastActiveDateKey: string;
}

interface FocusContextType {
  // Timer State
  workMinutes: number;
  breakMinutes: number;
  longBreakMinutes: number;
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
  focusGoal: string;
  totalDurationSeconds: number;
  progressPercent: number;
  autoStartBreaks: boolean;
  soundEnabled: boolean;
  justCompletedFocus: boolean;

  // Actions
  setWorkMinutes: (mins: number) => void;
  setBreakMinutes: (mins: number) => void;
  setLongBreakMinutes: (mins: number) => void;
  setTargetRounds: (rounds: number) => void;
  setAutoStartBreaks: (enabled: boolean) => void;
  setSoundEnabled: (enabled: boolean) => void;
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

function loadInitialStats(): DailyFocusStats {
  const today = getTodayDateKey();
  const fallback: DailyFocusStats = {
    dateKey: today,
    focusCount: 0,
    shortBreakCount: 0,
    longBreakCount: 0,
    todayFocusMinutes: 0,
    streakDays: 0,
    lastActiveDateKey: '',
  };
  try {
    const raw = appStorage.getItemSync('vox_focus_daily_stats_v2');
    if (!raw) return fallback;
    const parsed: DailyFocusStats = JSON.parse(raw);
    if (parsed.dateKey === today) {
      return parsed;
    }
    // New day: preserve streak if yesterday was active, reset daily counters
    const yesterdayDate = new Date();
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    const yesterdayKey = `${yesterdayDate.getFullYear()}-${String(yesterdayDate.getMonth() + 1).padStart(2, '0')}-${String(yesterdayDate.getDate()).padStart(2, '0')}`;
    const preservedStreak = parsed.lastActiveDateKey === yesterdayKey ? parsed.streakDays : 0;
    return {
      ...fallback,
      streakDays: preservedStreak,
      lastActiveDateKey: parsed.lastActiveDateKey || '',
    };
  } catch (e) {
    return fallback;
  }
}

export const FocusProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // Timer duration settings
  const [workMinutes, setWorkMinutesState] = useState<number>(() => {
    try {
      const saved = appStorage.getItemSync('vox_focus_work_mins');
      return saved ? Math.max(1, Math.min(120, parseInt(saved, 10) || 25)) : 25;
    } catch (e) {
      return 25;
    }
  });

  const [breakMinutes, setBreakMinutesState] = useState<number>(() => {
    try {
      const saved = appStorage.getItemSync('vox_focus_break_mins');
      return saved ? Math.max(1, Math.min(60, parseInt(saved, 10) || 5)) : 5;
    } catch (e) {
      return 5;
    }
  });

  const [longBreakMinutes, setLongBreakMinutesState] = useState<number>(() => {
    try {
      const saved = appStorage.getItemSync('vox_focus_long_break_mins');
      return saved ? Math.max(5, Math.min(60, parseInt(saved, 10) || 15)) : 15;
    } catch (e) {
      return 15;
    }
  });

  const [autoStartBreaks, setAutoStartBreaksState] = useState<boolean>(() => {
    try {
      return appStorage.getItemSync('vox_focus_autostart_breaks') === 'true';
    } catch (e) {
      return false;
    }
  });

  const [soundEnabled, setSoundEnabledState] = useState<boolean>(() => {
    try {
      const saved = appStorage.getItemSync('vox_focus_sound_enabled');
      return saved === null ? true : saved !== 'false';
    } catch (e) {
      return true;
    }
  });

  const [sessionType, setSessionTypeState] = useState<FocusMode>('work');
  const [timeLeft, setTimeLeft] = useState<number>(workMinutes * 60);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [justCompletedFocus, setJustCompletedFocus] = useState<boolean>(false);

  const [stats, setStats] = useState<DailyFocusStats>(loadInitialStats);

  useEffect(() => {
    try {
      appStorage.setItemSync('vox_focus_daily_stats_v2', JSON.stringify(stats));
    } catch (e) {}
  }, [stats]);

  const [targetRounds, setTargetRoundsState] = useState<number>(() => {
    try {
      const saved = appStorage.getItemSync('vox_focus_target_rounds');
      return saved ? Math.max(1, parseInt(saved, 10) || 4) : 4;
    } catch (e) {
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

  const setTargetRounds = (rounds: number) => {
    const val = Math.max(1, Math.min(12, rounds || 4));
    setTargetRoundsState(val);
    try {
      appStorage.setItemSync('vox_focus_target_rounds', val.toString());
    } catch (e) {}
  };

  const setAutoStartBreaks = (enabled: boolean) => {
    setAutoStartBreaksState(enabled);
    try {
      appStorage.setItemSync('vox_focus_autostart_breaks', enabled ? 'true' : 'false');
    } catch (e) {}
  };

  const setSoundEnabled = (enabled: boolean) => {
    setSoundEnabledState(enabled);
    try {
      appStorage.setItemSync('vox_focus_sound_enabled', enabled ? 'true' : 'false');
    } catch (e) {}
  };

  const resetCompletedSessions = () => {
    setStats((prev) => ({
      ...prev,
      focusCount: 0,
      shortBreakCount: 0,
      longBreakCount: 0,
      todayFocusMinutes: 0,
    }));
  };

  // Goal
  const [focusGoal, setFocusGoalState] = useState<string>(() => {
    try {
      return appStorage.getItemSync('vox_focus_goal') || 'Odaklanma Seansı';
    } catch (e) {
      return 'Odaklanma Seansı';
    }
  });

  const setFocusGoal = (goal: string) => {
    setFocusGoalState(goal);
    try {
      appStorage.setItemSync('vox_focus_goal', goal);
    } catch (e) {}
  };

  const setWorkMinutes = (mins: number) => {
    const safe = Math.max(1, Math.min(120, mins));
    setWorkMinutesState(safe);
    try {
      appStorage.setItemSync('vox_focus_work_mins', safe.toString());
    } catch (e) {}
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
    } catch (e) {}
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
    } catch (e) {}
    if (sessionType === 'longBreak' && !isRunning) {
      setTimeLeft(safe * 60);
      endTimeRef.current = null;
    }
  };

  // Tasks (upgraded with priority, dueDate, labels)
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
    } catch (e) {}
    return [];
  });

  const [activeTaskId, setActiveTaskIdState] = useState<string | null>(() => {
    try {
      return appStorage.getItemSync('vox_focus_active_task_id') || null;
    } catch (e) {
      return null;
    }
  });

  const setActiveTaskId = (id: string | null) => {
    setActiveTaskIdState(id);
    try {
      if (id) appStorage.setItemSync('vox_focus_active_task_id', id);
      else appStorage.removeItem('vox_focus_active_task_id');
    } catch (e) {}
  };

  useEffect(() => {
    try {
      appStorage.setItemSync('vox_focus_tasks', JSON.stringify(tasks));
    } catch (e) {}
  }, [tasks]);

  const [taskFilter, setTaskFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [sessionCompletedTaskIds, setSessionCompletedTaskIds] = useState<string[]>([]);
  const [celebrationToast, setCelebrationToast] = useState<CelebrationToastData | null>(null);

  // Modals
  const [showSessionSummaryModal, setShowSessionSummaryModal] = useState<boolean>(false);
  const [sessionSummaryData, setSessionSummaryData] = useState<SessionSummaryData | null>(null);

  // Quotes
  const [quoteIndex, setQuoteIndex] = useState<number>(0);
  const [customQuote, setCustomQuoteState] = useState<string>(() => {
    try {
      return appStorage.getItemSync('vox_focus_custom_quote') || '';
    } catch (e) {
      return '';
    }
  });

  const setCustomQuote = (quote: string) => {
    const trimmed = quote.trim();
    setCustomQuoteState(trimmed);
    try {
      if (trimmed) appStorage.setItemSync('vox_focus_custom_quote', trimmed);
      else appStorage.removeItem('vox_focus_custom_quote');
    } catch (e) {}
  };

  const handleNextQuote = () => {
    triggerHapticImpact('light').catch(() => {});
    if (customQuote) {
      setCustomQuote('');
    }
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
      if (soundEnabled) playTaskCompleteChime();
      triggerHapticNotification('success').catch(() => {});
      setSessionCompletedTaskIds((prev) => [...prev, id]);
      if (activeTaskId === id) {
        setActiveTaskId(null);
      }

      const randomQuote = MOTIVATIONAL_FOCUS_QUOTES[Math.floor(Math.random() * MOTIVATIONAL_FOCUS_QUOTES.length)].text;
      setCelebrationToast({
        id: Date.now(),
        taskText: targetTask.text,
        quote: randomQuote,
      });
      setTimeout(() => {
        setCelebrationToast(null);
      }, 4000);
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
    const today = getTodayDateKey();
    setStats((prev) => {
      const nextStreak =
        mode === 'work'
          ? prev.lastActiveDateKey === today
            ? Math.max(1, prev.streakDays)
            : prev.streakDays + 1
          : prev.streakDays;

      return {
        dateKey: today,
        focusCount: mode === 'work' ? prev.focusCount + 1 : prev.focusCount,
        shortBreakCount: mode === 'shortBreak' ? prev.shortBreakCount + 1 : prev.shortBreakCount,
        longBreakCount: mode === 'longBreak' ? prev.longBreakCount + 1 : prev.longBreakCount,
        todayFocusMinutes: mode === 'work' ? prev.todayFocusMinutes + Math.max(1, elapsedMinutes) : prev.todayFocusMinutes,
        streakDays: nextStreak,
        lastActiveDateKey: mode === 'work' ? today : prev.lastActiveDateKey,
      };
    });
  };

  const finishCurrentSessionInternal = (manualComplete: boolean) => {
    if (soundEnabled) playMindfulnessBell();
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

        const nextBreakMode: FocusMode = nextFocusCount % 4 === 0 ? 'longBreak' : 'shortBreak';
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
        // Under 30s elapsed on manual stop -> cleanly reset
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
      setIsRunning(false);
      endTimeRef.current = null;
      setSessionTypeState('work');
      setTimeLeft(workMinutes * 60);
      setJustCompletedFocus(false);

      if (!manualComplete) {
        sendPomodoroWebNotification(
          'Mola Tamamlandı',
          `Yeni ${workMinutes} dakikalık odaklanma seansına hazırsın.`
        );
      }
      showTemporaryStatus('Mola bitti — Yeni odak seansı hazır');
    }
  };

  // Timer Controls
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
    if (sessionType === 'work') {
      setSessionType('shortBreak');
    } else {
      setSessionType('work');
    }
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

  // Global ticking interval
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
    autoStartBreaks,
    soundEnabled,
    stats.focusCount,
    tasks,
    sessionCompletedTaskIds,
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
        focusGoal,
        totalDurationSeconds,
        progressPercent,
        autoStartBreaks,
        soundEnabled,
        justCompletedFocus,
        setWorkMinutes,
        setBreakMinutes,
        setLongBreakMinutes,
        setTargetRounds,
        setAutoStartBreaks,
        setSoundEnabled,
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
