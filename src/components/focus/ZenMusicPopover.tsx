import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Pause, Plus, Trash2, Volume2, VolumeX, X, Music2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export interface ZenStation {
  id: string;
  name: string;
  subtitle: string;
  youtubeId: string;
}

export interface CustomMusicLink {
  id: string;
  title: string;
  url: string;
  platform: 'spotify' | 'youtube';
  embedUrl: string;
  youtubeVideoId?: string;
  youtubeListId?: string;
}

export const ZEN_STATIONS: ZenStation[] = [
  {
    id: 'station-lofi',
    name: 'Lo-Fi Radio',
    subtitle: 'Çalışmak için kesintisiz Lo-Fi beats',
    youtubeId: 'jfKfPfyJRdk',
  },
  {
    id: 'station-claude-fm',
    name: 'Claude FM / Odak Akışı',
    subtitle: 'Derin düşünme ve üretim için canlı yayın',
    youtubeId: '4xDzrJKXOOY',
  },
  {
    id: 'station-ambient-cinema',
    name: 'Sinema & Enstrümantal',
    subtitle: 'Sözsüz piyano ve derin odak müzikleri',
    youtubeId: 'lTRiuFIWV54',
  },
];

const DEFAULT_CUSTOM_LINKS: CustomMusicLink[] = [
  {
    id: 'default-spotify-odak',
    title: 'Odak Playlistim',
    url: 'https://open.spotify.com/playlist/5BXQfi2cNZDrsxIj3EEP5Q',
    platform: 'spotify',
    embedUrl: 'https://open.spotify.com/embed/playlist/5BXQfi2cNZDrsxIj3EEP5Q?utm_source=generator&theme=0',
  },
  {
    id: 'default-ytm-calisma',
    title: 'Çalışma Listesi',
    url: 'https://music.youtube.com/playlist?list=PLWWtFInII-zudV41bstzGe3MnW_hQOEsZ',
    platform: 'youtube',
    embedUrl:
      'https://www.youtube-nocookie.com/embed/videoseries?list=PLWWtFInII-zudV41bstzGe3MnW_hQOEsZ&autoplay=1&enablejsapi=1&playsinline=1',
    youtubeListId: 'PLWWtFInII-zudV41bstzGe3MnW_hQOEsZ',
  },
];

const STORAGE_KEY = 'vox_zen_custom_links_v1';
const VOLUME_STORAGE_KEY = 'vox_zen_music_volume_v1';

export function parseMusicUrl(rawUrl: string): CustomMusicLink | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let normalized = trimmed;
  if (!/^https?:\/\//i.test(normalized)) {
    normalized = `https://${normalized}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    return null;
  }

  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();

  // Spotify playlist / track / album / episode
  if (host === 'open.spotify.com' || host.endsWith('.spotify.com')) {
    const match = parsed.pathname.match(/\/(playlist|track|album|episode|show)\/([a-zA-Z0-9]+)/);
    if (match) {
      const kind = match[1];
      const id = match[2];
      const labels: Record<string, string> = {
        playlist: 'Spotify Çalma Listesi',
        track: 'Spotify Parça',
        album: 'Spotify Albüm',
        episode: 'Spotify Podcast',
        show: 'Spotify Yayın',
      };
      return {
        id: `custom-sp-${id}-${Date.now()}`,
        title: labels[kind] || 'Spotify Listesi',
        url: normalized,
        platform: 'spotify',
        embedUrl: `https://open.spotify.com/embed/${kind}/${id}?utm_source=generator&theme=0`,
      };
    }
    return null;
  }

  // YouTube / YouTube Music
  if (
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'music.youtube.com' ||
    host === 'youtu.be'
  ) {
    const listId = parsed.searchParams.get('list');
    let videoId = parsed.searchParams.get('v') || undefined;

    if (!videoId && host === 'youtu.be') {
      const seg = parsed.pathname.split('/').filter(Boolean)[0];
      if (seg) videoId = seg;
    }
    if (!videoId && parsed.pathname.includes('/live/')) {
      videoId = parsed.pathname.split('/live/')[1]?.split('/')[0];
    }
    if (!videoId && parsed.pathname.includes('/embed/')) {
      videoId = parsed.pathname.split('/embed/')[1]?.split('/')[0];
    }

    if (listId && !videoId) {
      return {
        id: `custom-ytl-${listId}-${Date.now()}`,
        title: host === 'music.youtube.com' ? 'YouTube Music Listesi' : 'YouTube Çalma Listesi',
        url: normalized,
        platform: 'youtube',
        embedUrl: `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(listId)}&autoplay=1&enablejsapi=1&playsinline=1`,
        youtubeListId: listId,
      };
    }

    if (videoId) {
      const listQuery = listId ? `&list=${encodeURIComponent(listId)}` : '';
      return {
        id: `custom-yt-${videoId}-${Date.now()}`,
        title: host === 'music.youtube.com' ? 'YouTube Music Akışı' : 'YouTube Akışı',
        url: normalized,
        platform: 'youtube',
        embedUrl: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?autoplay=1&enablejsapi=1&playsinline=1${listQuery}`,
        youtubeVideoId: videoId,
        youtubeListId: listId || undefined,
      };
    }
  }

  return null;
}

export interface ActiveZenAudio {
  id: string;
  title: string;
  platform: 'youtube' | 'spotify';
  embedUrl: string;
  isPlaying: boolean;
}

export function useZenMusicPlayer() {
  const [customLinks, setCustomLinks] = useState<CustomMusicLink[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return DEFAULT_CUSTOM_LINKS;
  });

  const [volume, setVolumeState] = useState<number>(() => {
    try {
      const raw = localStorage.getItem(VOLUME_STORAGE_KEY);
      if (raw !== null) {
        const n = Number(raw);
        if (!Number.isNaN(n)) return Math.max(0, Math.min(100, n));
      }
    } catch {}
    return 72;
  });

  const [isMuted, setIsMuted] = useState(false);
  const [activeAudio, setActiveAudio] = useState<ActiveZenAudio | null>(null);
  const ytIframeRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(customLinks));
    } catch {}
  }, [customLinks]);

  useEffect(() => {
    try {
      localStorage.setItem(VOLUME_STORAGE_KEY, String(volume));
    } catch {}
  }, [volume]);

  const sendYouTubeCmd = useCallback((func: string, args: unknown[] = []) => {
    try {
      const win = ytIframeRef.current?.contentWindow;
      if (win) {
        win.postMessage(JSON.stringify({ event: 'command', func, args }), '*');
      }
    } catch {}
  }, []);

  // Sync volume & mute to active YouTube iframe
  useEffect(() => {
    if (activeAudio?.platform === 'youtube') {
      const effectiveVol = isMuted ? 0 : volume;
      sendYouTubeCmd('setVolume', [effectiveVol]);
      if (effectiveVol === 0) sendYouTubeCmd('mute');
      else sendYouTubeCmd('unMute');
    }
  }, [volume, isMuted, activeAudio?.id, activeAudio?.platform, sendYouTubeCmd]);

  const selectStation = useCallback(
    (station: ZenStation) => {
      if (activeAudio?.id === station.id) {
        if (activeAudio.isPlaying) {
          sendYouTubeCmd('pauseVideo');
          setActiveAudio({ ...activeAudio, isPlaying: false });
        } else {
          sendYouTubeCmd('playVideo');
          sendYouTubeCmd('setVolume', [isMuted ? 0 : volume]);
          setActiveAudio({ ...activeAudio, isPlaying: true });
        }
        return;
      }
      setActiveAudio({
        id: station.id,
        title: station.name,
        platform: 'youtube',
        embedUrl: `https://www.youtube-nocookie.com/embed/${station.youtubeId}?autoplay=1&enablejsapi=1&playsinline=1&controls=0&rel=0`,
        isPlaying: true,
      });
    },
    [activeAudio, isMuted, volume, sendYouTubeCmd]
  );

  const selectCustomLink = useCallback(
    (link: CustomMusicLink) => {
      if (activeAudio?.id === link.id) {
        if (link.platform === 'youtube') {
          if (activeAudio.isPlaying) {
            sendYouTubeCmd('pauseVideo');
            setActiveAudio({ ...activeAudio, isPlaying: false });
          } else {
            sendYouTubeCmd('playVideo');
            sendYouTubeCmd('setVolume', [isMuted ? 0 : volume]);
            setActiveAudio({ ...activeAudio, isPlaying: true });
          }
        } else {
          // Toggle off Spotify embed
          setActiveAudio(null);
        }
        return;
      }
      setActiveAudio({
        id: link.id,
        title: link.title,
        platform: link.platform,
        embedUrl: link.embedUrl,
        isPlaying: true,
      });
    },
    [activeAudio, isMuted, volume, sendYouTubeCmd]
  );

  const stopAudio = useCallback(() => {
    if (activeAudio?.platform === 'youtube') {
      sendYouTubeCmd('pauseVideo');
    }
    setActiveAudio(null);
  }, [activeAudio?.platform, sendYouTubeCmd]);

  const addCustomLink = useCallback((url: string, customTitle?: string): { ok: boolean; error?: string } => {
    const parsed = parseMusicUrl(url);
    if (!parsed) {
      return { ok: false, error: 'Geçerli bir YouTube veya Spotify linki yapıştırın.' };
    }
    if (customTitle && customTitle.trim()) {
      parsed.title = customTitle.trim();
    }
    setCustomLinks((prev) => [parsed, ...prev]);
    return { ok: true };
  }, []);

  const removeCustomLink = useCallback(
    (id: string) => {
      setCustomLinks((prev) => prev.filter((item) => item.id !== id));
      if (activeAudio?.id === id) {
        setActiveAudio(null);
      }
    },
    [activeAudio?.id]
  );

  const setVolume = useCallback((val: number) => {
    const clamped = Math.max(0, Math.min(100, val));
    setVolumeState(clamped);
    if (clamped > 0) setIsMuted(false);
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => !prev);
  }, []);

  return {
    customLinks,
    volume,
    isMuted,
    activeAudio,
    ytIframeRef,
    selectStation,
    selectCustomLink,
    stopAudio,
    addCustomLink,
    removeCustomLink,
    setVolume,
    toggleMute,
    sendYouTubeCmd,
  };
}

interface ZenMusicPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  player: ReturnType<typeof useZenMusicPlayer>;
}

export const ZenMusicPopover: React.FC<ZenMusicPopoverProps> = ({ isOpen, onClose, player }) => {
  const [linkInput, setLinkInput] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkInput.trim()) return;
    const res = player.addCustomLink(linkInput);
    if (res.ok) {
      setLinkInput('');
      setInputError(null);
    } else {
      setInputError(res.error || 'Link tanınamadı.');
    }
  };

  return (
    <>
      {/* Persistent background YouTube audio iframe (stays alive when popover closes) */}
      {player.activeAudio?.platform === 'youtube' && (
        <div className="fixed -left-[9999px] -top-[9999px] w-[200px] h-[200px] opacity-0 pointer-events-none" aria-hidden="true">
          <iframe
            ref={player.ytIframeRef}
            key={player.activeAudio.id}
            src={player.activeAudio.embedUrl}
            title={player.activeAudio.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            onLoad={() => {
              setTimeout(() => {
                player.sendYouTubeCmd('setVolume', [player.isMuted ? 0 : player.volume]);
              }, 800);
            }}
          />
        </div>
      )}

      {/* Persistent compact Spotify mini-dock when Spotify is active and popover is closed */}
      {player.activeAudio?.platform === 'spotify' && !isOpen && (
        <div className="fixed bottom-24 left-4 md:left-6 z-40 w-[300px] bg-[#111714] border border-white/12 rounded-2xl p-2 shadow-[0_20px_50px_rgba(0,0,0,0.75)]">
          <div className="flex items-center justify-between px-2 pb-1.5">
            <span className="text-xs font-medium text-emerald-300 truncate">{player.activeAudio.title}</span>
            <button
              type="button"
              onClick={player.stopAudio}
              title="Kapat"
              className="w-6 h-6 rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <iframe
            src={player.activeAudio.embedUrl}
            width="100%"
            height="80"
            frameBorder="0"
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
            loading="lazy"
            title={player.activeAudio.title}
            className="rounded-xl"
          />
        </div>
      )}

      <AnimatePresence>
        {isOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onClose}
              className="fixed inset-0 bg-black/55 backdrop-blur-xs z-[55] md:bg-black/25 md:backdrop-blur-none"
            />

            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="fixed inset-x-3 bottom-20 md:inset-x-auto md:bottom-28 md:left-1/2 md:-translate-x-[220px] z-[60] md:w-[360px] max-h-[76vh] overflow-y-auto bg-[#111714] border border-white/12 rounded-2xl p-4 shadow-[0_24px_64px_rgba(0,0,0,0.85)] flex flex-col gap-4"
            >
              {/* Header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Music2 className="w-4 h-4 text-emerald-400" />
                  <span className="text-sm font-semibold text-white">Odak Müziği</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {player.activeAudio && (
                    <button
                      type="button"
                      onClick={player.stopAudio}
                      className="px-2.5 py-1 rounded-lg text-xs font-medium text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Durdur
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Müzik panelini kapat"
                    className="w-7 h-7 rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Section 1: İstasyonlar */}
              <div className="flex flex-col gap-2">
                <span className="text-[11px] font-semibold tracking-wider text-slate-400 px-1">
                  İstasyonlar
                </span>
                <div className="flex flex-col gap-1.5">
                  {ZEN_STATIONS.map((station) => {
                    const isActive = player.activeAudio?.id === station.id;
                    const isPlaying = isActive && player.activeAudio?.isPlaying;
                    return (
                      <button
                        key={station.id}
                        type="button"
                        onClick={() => player.selectStation(station)}
                        className={`w-full p-2.5 rounded-xl border flex items-center gap-3 text-left transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-emerald-500/15 border-emerald-500/40'
                            : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/10'
                        }`}
                      >
                        <span
                          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                            isActive ? 'bg-emerald-500 text-black' : 'bg-white/10 text-white'
                          }`}
                        >
                          {isPlaying ? (
                            <Pause className="w-4 h-4 fill-current" />
                          ) : (
                            <Play className="w-4 h-4 fill-current ml-0.5" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold text-white leading-tight truncate">
                            {station.name}
                          </div>
                          <div className="text-xs text-slate-400 leading-snug mt-0.5 truncate">
                            {station.subtitle}
                          </div>
                        </div>
                        {isPlaying && (
                          <div className="flex items-end gap-0.5 h-3.5 shrink-0 pr-1" aria-label="Çalıyor">
                            <span className="w-0.5 bg-emerald-400 rounded-full animate-eq-1" />
                            <span className="w-0.5 bg-emerald-400 rounded-full animate-eq-2" />
                            <span className="w-0.5 bg-emerald-400 rounded-full animate-eq-3" />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Section 2: Senin Linklerin */}
              <div className="flex flex-col gap-2 pt-3 border-t border-white/10">
                <span className="text-[11px] font-semibold tracking-wider text-slate-400 px-1">
                  Senin Linklerin
                </span>

                <form onSubmit={handleAdd} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={linkInput}
                    onChange={(e) => {
                      setLinkInput(e.target.value);
                      if (inputError) setInputError(null);
                    }}
                    placeholder="YouTube veya Spotify linki yapıştır..."
                    className="flex-1 min-w-0 rounded-xl bg-white/[0.05] border border-white/10 px-3 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500"
                  />
                  <button
                    type="submit"
                    title="Link Ekle"
                    aria-label="Link Ekle"
                    className="w-9 h-9 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </form>

                {inputError && <p className="text-xs text-red-400 px-1">{inputError}</p>}

                <p className="text-[11px] text-slate-400 px-1 leading-snug">
                  Linkler yalnızca bu cihazda saklanır. Oynattığında yüklenir.
                </p>

                {player.customLinks.length > 0 && (
                  <div className="flex flex-col gap-1.5 mt-1">
                    {player.customLinks.map((item) => {
                      const isActive = player.activeAudio?.id === item.id;
                      const isPlaying = isActive && player.activeAudio?.isPlaying;
                      return (
                        <div
                          key={item.id}
                          className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border transition-colors ${
                            isActive
                              ? 'bg-emerald-500/15 border-emerald-500/40'
                              : 'bg-white/[0.04] border-white/10'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => player.selectCustomLink(item)}
                            className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                          >
                            {item.platform === 'spotify' ? (
                              <svg className="w-4 h-4 text-emerald-400 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
                              </svg>
                            ) : (
                              <svg className="w-4 h-4 text-red-400 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                <path d="M12 0C5.376 0 0 5.376 0 12s5.376 12 12 12 12-5.376 12-12S18.624 0 12 0zm0 19.104c-3.924 0-7.104-3.18-7.104-7.104S8.076 4.896 12 4.896s7.104 3.18 7.104 7.104-3.18 7.104-7.104 7.104zm0-11.208c-2.268 0-4.104 1.836-4.104 4.104s1.836 4.104 4.104 4.104 4.104-1.836 4.104-4.104-1.836-4.104-4.104-4.104zm-1.44 6.12V9.984l3.528 2.016-3.528 2.016z" />
                              </svg>
                            )}
                            <span className="text-xs font-medium text-white truncate">{item.title}</span>
                          </button>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => player.selectCustomLink(item)}
                              title={isPlaying ? 'Duraklat' : 'Oynat'}
                              className="w-7 h-7 rounded-full hover:bg-emerald-500/20 text-white/80 hover:text-emerald-400 flex items-center justify-center transition-colors cursor-pointer"
                            >
                              {isPlaying ? (
                                <Pause className="w-3.5 h-3.5 fill-current" />
                              ) : (
                                <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => player.removeCustomLink(item.id)}
                              title="Sil"
                              className="w-7 h-7 rounded-full hover:bg-white/10 text-white/45 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Inline compact Spotify Player when a Spotify link is active */}
                {player.activeAudio?.platform === 'spotify' && (
                  <div className="mt-2 rounded-xl overflow-hidden border border-white/10">
                    <iframe
                      src={player.activeAudio.embedUrl}
                      width="100%"
                      height="152"
                      frameBorder="0"
                      allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                      loading="lazy"
                      title={player.activeAudio.title}
                    />
                  </div>
                )}
              </div>

              {/* Bottom Volume Bar */}
              <div className="flex items-center gap-3 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={player.toggleMute}
                  title={player.isMuted ? 'Sesi Aç' : 'Sessize Al'}
                  className="text-white/80 hover:text-white transition-colors cursor-pointer"
                >
                  {player.isMuted || player.volume === 0 ? (
                    <VolumeX className="w-4 h-4 text-slate-400" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-emerald-400" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={player.isMuted ? 0 : player.volume}
                  onChange={(e) => player.setVolume(Number(e.target.value))}
                  aria-label="Ses Seviyesi"
                  className="w-full h-1.5 rounded-full appearance-none cursor-pointer accent-emerald-500 bg-white/15"
                />
                <span className="text-[11px] font-medium text-slate-400 tabular-nums-strict w-8 text-right">
                  {player.isMuted ? 0 : player.volume}%
                </span>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
};
