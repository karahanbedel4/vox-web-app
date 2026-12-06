import React from 'react';
import { X, Trophy, Flame, Palette, Settings, Bell, Volume2, RotateCcw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useFocus } from '../../lib/FocusContext';
import nightStudyImg from '../../assets/images/zen_night_study_1796576062020.jpg';
import rainyWindowImg from '../../assets/images/zen_rainy_window_1796576062775.jpg';
import twilightRidgeImg from '../../assets/images/zen_twilight_ridge_1796576062399.jpg';

export type ActiveUtilityPanel = 'stats' | 'theme' | 'settings' | null;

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

interface ZenUtilityPopoversProps {
  activePanel: ActiveUtilityPanel;
  onClose: () => void;
  selectedAtmosphereId: string;
  onSelectAtmosphere: (id: string) => void;
  overlayDimness: number;
  onChangeDimness: (val: number) => void;
}

export const ZenUtilityPopovers: React.FC<ZenUtilityPopoversProps> = ({
  activePanel,
  onClose,
  selectedAtmosphereId,
  onSelectAtmosphere,
  overlayDimness,
  onChangeDimness,
}) => {
  const {
    workMinutes,
    breakMinutes,
    longBreakMinutes,
    setWorkMinutes,
    setBreakMinutes,
    setLongBreakMinutes,
    autoStartBreaks,
    setAutoStartBreaks,
    soundEnabled,
    setSoundEnabled,
    focusCount,
    shortBreakCount,
    longBreakCount,
    todayFocusMinutes,
    streakDays,
    targetRounds,
    setTargetRounds,
    resetCompletedSessions,
    showTemporaryStatus,
  } = useFocus();

  const requestNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showTemporaryStatus('Bu tarayıcı masaüstü bildirimlerini desteklemiyor');
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        showTemporaryStatus('Masaüstü bildirimleri etkinleştirildi');
      } else {
        showTemporaryStatus('Bildirim izni verilmedi');
      }
    } catch {
      showTemporaryStatus('Bildirim ayarı güncellenemedi');
    }
  };

  return (
    <AnimatePresence>
      {activePanel && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-xs z-40 md:bg-transparent md:backdrop-blur-none"
          />

          <motion.div
            initial={{ opacity: 0, x: -16, scale: 0.98 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -16, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-x-3 bottom-20 md:inset-x-auto md:bottom-auto md:left-24 md:top-1/2 md:-translate-y-1/2 z-50 md:w-[340px] max-h-[80vh] overflow-y-auto vox-zen-glass rounded-2xl p-5 shadow-2xl"
          >
            {/* STATS & STREAK PANEL */}
            {activePanel === 'stats' && (
              <div className="flex flex-col gap-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-emerald-400" />
                    <h3 className="text-sm font-semibold text-white">Odak İstatistikleri</h3>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-7 h-7 rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10">
                    <div className="text-xs text-slate-400">Bugünkü Odak</div>
                    <div className="mt-1 text-2xl font-bold text-white tabular-nums-strict">
                      {todayFocusMinutes} <span className="text-xs font-medium text-slate-400">dk</span>
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10">
                    <div className="text-xs text-slate-400 flex items-center gap-1">
                      <Flame className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Günlük Seri</span>
                    </div>
                    <div className="mt-1 text-2xl font-bold text-white tabular-nums-strict">
                      {streakDays} <span className="text-xs font-medium text-slate-400">gün</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2 pt-3 border-t border-white/10 text-xs">
                  <div className="flex items-center justify-between text-slate-300">
                    <span>Tamamlanan Odak Seansı</span>
                    <span className="font-semibold text-white tabular-nums-strict">
                      {focusCount} / {targetRounds}
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                      style={{ width: `${Math.min(100, (focusCount / Math.max(1, targetRounds)) * 100)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-slate-400 pt-1">
                    <span>Kısa Mola: {shortBreakCount}</span>
                    <span>Uzun Mola: {longBreakCount}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-white/10">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-400">Günlük hedef</span>
                    <div className="flex items-center gap-1">
                      {[4, 6, 8].map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setTargetRounds(r)}
                          className={`px-2 py-0.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                            targetRounds === r
                              ? 'bg-emerald-500 text-black'
                              : 'bg-white/[0.06] text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>
                  {focusCount > 0 && (
                    <button
                      type="button"
                      onClick={resetCompletedSessions}
                      title="Bugünkü sayacı sıfırla"
                      className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Sıfırla</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* ATMOSPHERE / THEME PANEL */}
            {activePanel === 'theme' && (
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Palette className="w-4 h-4 text-emerald-400" />
                    <h3 className="text-sm font-semibold text-white">Atmosfer & Zemin</h3>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-7 h-7 rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {ZEN_ATMOSPHERES.map((atm) => {
                    const isSelected = selectedAtmosphereId === atm.id;
                    return (
                      <button
                        key={atm.id}
                        type="button"
                        onClick={() => onSelectAtmosphere(atm.id)}
                        className={`group rounded-xl overflow-hidden border text-left transition-all cursor-pointer ${
                          isSelected
                            ? 'border-emerald-500 ring-1 ring-emerald-500/60'
                            : 'border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="h-16 w-full relative bg-[#0a0d0b]">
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
                                background:
                                  'radial-gradient(circle at 50% 40%, rgba(16, 185, 129, 0.16), #0a0d0b 75%)',
                              }}
                            />
                          )}
                        </div>
                        <div className="p-2 bg-black/50">
                          <div className="text-xs font-semibold text-white truncate">{atm.name}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-col gap-2 pt-3 border-t border-white/10">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300">Arka plan karartma</span>
                    <span className="text-slate-400 tabular-nums-strict">{overlayDimness}%</span>
                  </div>
                  <input
                    type="range"
                    min={45}
                    max={92}
                    value={overlayDimness}
                    onChange={(e) => onChangeDimness(Number(e.target.value))}
                    className="w-full h-1.5 rounded-full appearance-none cursor-pointer accent-emerald-500 bg-white/15"
                  />
                </div>
              </div>
            )}

            {/* TIMER & NOTIFICATION SETTINGS PANEL */}
            {activePanel === 'settings' && (
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Settings className="w-4 h-4 text-emerald-400" />
                    <h3 className="text-sm font-semibold text-white">Zamanlayıcı Ayarları</h3>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-7 h-7 rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-col gap-3">
                  {/* Odaklan duration */}
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-300">Odaklanma (dk)</span>
                    <div className="flex items-center gap-1">
                      {[20, 25, 45, 50].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setWorkMinutes(m)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold tabular-nums-strict transition-colors cursor-pointer ${
                            workMinutes === m
                              ? 'bg-emerald-500 text-black'
                              : 'bg-white/[0.06] text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Kısa Mola duration */}
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-300">Kısa Mola (dk)</span>
                    <div className="flex items-center gap-1">
                      {[5, 10, 15].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setBreakMinutes(m)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold tabular-nums-strict transition-colors cursor-pointer ${
                            breakMinutes === m
                              ? 'bg-emerald-500 text-black'
                              : 'bg-white/[0.06] text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Uzun Mola duration */}
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-300">Uzun Mola (dk)</span>
                    <div className="flex items-center gap-1">
                      {[15, 20, 30].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setLongBreakMinutes(m)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold tabular-nums-strict transition-colors cursor-pointer ${
                            longBreakMinutes === m
                              ? 'bg-emerald-500 text-black'
                              : 'bg-white/[0.06] text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Toggles */}
                <div className="flex flex-col gap-2.5 pt-3 border-t border-white/10">
                  <label className="flex items-center justify-between cursor-pointer select-none">
                    <span className="text-xs text-slate-300 flex items-center gap-2">
                      <Volume2 className="w-3.5 h-3.5 text-slate-400" />
                      Seans sonu zil sesi
                    </span>
                    <input
                      type="checkbox"
                      checked={soundEnabled}
                      onChange={(e) => setSoundEnabled(e.target.checked)}
                      className="rounded border-white/25 bg-transparent text-emerald-500 focus:ring-0"
                    />
                  </label>

                  <label className="flex items-center justify-between cursor-pointer select-none">
                    <span className="text-xs text-slate-300">Molayı otomatik başlat</span>
                    <input
                      type="checkbox"
                      checked={autoStartBreaks}
                      onChange={(e) => setAutoStartBreaks(e.target.checked)}
                      className="rounded border-white/25 bg-transparent text-emerald-500 focus:ring-0"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={requestNotifications}
                    className="mt-1 w-full py-2 px-3 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 text-xs font-medium text-white flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Bell className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Masaüstü Bildirimlerini Etkinleştir</span>
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
