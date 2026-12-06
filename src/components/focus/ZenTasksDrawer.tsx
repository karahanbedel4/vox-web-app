import React, { useState, useMemo, useRef } from 'react';
import {
  Search,
  ArrowUpDown,
  Tag,
  X,
  Calendar,
  GripVertical,
  Trash2,
  Check,
  Target,
  ClipboardList,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useFocus, TaskPriority, FocusTask } from '../../lib/FocusContext';

interface ZenTasksDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

const PRIORITY_META: Record<TaskPriority, { label: string; dotClass: string; textClass: string; rank: number }> = {
  high: { label: 'Yüksek', dotClass: 'bg-red-500', textClass: 'text-red-300', rank: 0 },
  medium: { label: 'Orta', dotClass: 'bg-amber-400', textClass: 'text-amber-300', rank: 1 },
  low: { label: 'Düşük', dotClass: 'bg-emerald-500', textClass: 'text-emerald-300', rank: 2 },
};

const QUICK_LABELS = ['İş', 'Odak', 'Okuma', 'Proje', 'Kişisel'];

export const ZenTasksDrawer: React.FC<ZenTasksDrawerProps> = ({ isOpen, onClose }) => {
  const {
    tasks,
    activeTaskId,
    setActiveTaskId,
    addTask,
    toggleTaskDone,
    removeTask,
    reorderTasks,
    clearCompletedTasks,
  } = useFocus();

  const [newTaskText, setNewTaskText] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [dueDate, setDueDate] = useState<string>('');
  const [selectedLabel, setSelectedLabel] = useState<string>('');
  const [addMore, setAddMore] = useState(false);

  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showLabelPicker, setShowLabelPicker] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortByPriority, setSortByPriority] = useState(true);
  const [filterLabel, setFilterLabel] = useState<string>('');
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (isOpen) {
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 120);
      return () => window.clearTimeout(timer);
    }
  }, [isOpen]);

  const cyclePriority = () => {
    setPriority((prev) => (prev === 'high' ? 'medium' : prev === 'medium' ? 'low' : 'high'));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskText.trim()) {
      inputRef.current?.focus();
      return;
    }
    addTask(newTaskText, {
      priority,
      dueDate: dueDate || undefined,
      labels: selectedLabel ? [selectedLabel] : [],
    });
    setNewTaskText('');
    if (!addMore) {
      setDueDate('');
      setSelectedLabel('');
      setShowDatePicker(false);
      setShowLabelPicker(false);
    }
    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  };

  const allLabels = useMemo(() => {
    const set = new Set<string>();
    tasks.forEach((t) => t.labels?.forEach((l) => set.add(l)));
    return Array.from(set);
  }, [tasks]);

  const visibleTasks = useMemo(() => {
    let list = [...tasks];
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (t) =>
          t.text.toLowerCase().includes(q) ||
          (t.labels || []).some((l) => l.toLowerCase().includes(q))
      );
    }
    if (filterLabel) {
      list = list.filter((t) => (t.labels || []).includes(filterLabel));
    }
    if (sortByPriority) {
      list.sort((a, b) => {
        if (a.done !== b.done) return a.done ? 1 : -1;
        const rankA = PRIORITY_META[a.priority || 'medium'].rank;
        const rankB = PRIORITY_META[b.priority || 'medium'].rank;
        return rankA - rankB;
      });
    }
    return list;
  }, [tasks, searchQuery, filterLabel, sortByPriority]);

  const completedCount = tasks.filter((t) => t.done).length;
  const pendingCount = tasks.length - completedCount;

  const formatDueDate = (dateStr?: string) => {
    if (!dateStr) return null;
    try {
      const d = new Date(dateStr + 'T00:00:00');
      return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
    } catch {
      return dateStr;
    }
  };

  const handleDrop = (targetId: string) => {
    if (draggedId && draggedId !== targetId) {
      setSortByPriority(false);
      reorderTasks(draggedId, targetId);
    }
    setDraggedId(null);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50 backdrop-blur-xs z-[55] md:bg-transparent md:backdrop-blur-none"
          />

          <motion.aside
            initial={{ opacity: 0, x: 36 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 36 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-x-3 bottom-20 top-16 md:inset-x-auto md:right-4 md:top-4 md:bottom-4 z-[60] md:w-[380px] rounded-2xl border border-white/10 p-5 flex flex-col gap-4 shadow-2xl"
            style={{
              background: 'rgba(15, 20, 17, 0.92)',
              backdropFilter: 'blur(20px)',
              WebkitBackdropFilter: 'blur(20px)',
            }}
          >
            {/* Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-baseline gap-2.5">
                <h2 className="text-lg font-bold text-white tracking-tight">Görevler</h2>
                <span className="text-xs text-slate-400 tabular-nums-strict">
                  {pendingCount} aktif
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setShowSearch((prev) => !prev)}
                  title="Görevlerde ara"
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    showSearch ? 'bg-emerald-500/20 text-emerald-400' : 'text-white/65 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <Search className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSortByPriority((prev) => !prev)}
                  title={sortByPriority ? 'Öncelik sıralaması aktif' : 'Manuel sıralama aktif'}
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    sortByPriority ? 'bg-emerald-500/20 text-emerald-400' : 'text-white/65 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <ArrowUpDown className="w-4 h-4" />
                </button>
                {allLabels.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setFilterLabel((prev) => (prev ? '' : allLabels[0]))}
                    title="Etikete göre filtrele"
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                      filterLabel ? 'bg-emerald-500/20 text-emerald-400' : 'text-white/65 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Tag className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  title="Kapat"
                  className="w-8 h-8 rounded-full flex items-center justify-center text-white/65 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Optional Search & Label Filter */}
            {(showSearch || filterLabel) && (
              <div className="flex flex-col gap-2">
                {showSearch && (
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Görev veya etiket ara..."
                    className="w-full rounded-xl bg-white/[0.05] border border-white/10 px-3 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500"
                  />
                )}
                {allLabels.length > 0 && filterLabel && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setFilterLabel('')}
                      className="px-2.5 py-1 rounded-lg text-xs font-medium bg-white/10 text-white cursor-pointer"
                    >
                      Tümü
                    </button>
                    {allLabels.map((lbl) => (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() => setFilterLabel(lbl)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                          filterLabel === lbl
                            ? 'bg-emerald-500 text-black'
                            : 'bg-white/5 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Quick Add Task Composer */}
            <form
              onSubmit={handleSubmit}
              className="rounded-xl bg-white/[0.04] border border-white/10 p-3.5 flex flex-col gap-3"
            >
              <input
                ref={inputRef}
                type="text"
                value={newTaskText}
                onChange={(e) => setNewTaskText(e.target.value)}
                placeholder="Yeni görev yaz ve Enter'a bas..."
                aria-label="Yeni görev ekle"
                className="w-full rounded-lg bg-black/30 border border-white/10 px-3 py-2.5 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500/80 focus:bg-black/45 transition-colors"
              />

              {/* Selector Row */}
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={cyclePriority}
                  className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/10 border border-white/10 flex items-center gap-1.5 text-xs text-white/90 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span className={`w-2 h-2 rounded-full ${PRIORITY_META[priority].dotClass}`} />
                  <span>Öncelik: {PRIORITY_META[priority].label}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowDatePicker((prev) => !prev);
                    setShowLabelPicker(false);
                  }}
                  className={`px-2.5 py-1 rounded-lg border flex items-center gap-1.5 text-xs transition-colors cursor-pointer whitespace-nowrap ${
                    dueDate
                      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                      : 'bg-white/[0.06] hover:bg-white/10 border-white/10 text-white/85'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{dueDate ? formatDueDate(dueDate) : 'Son tarih'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowLabelPicker((prev) => !prev);
                    setShowDatePicker(false);
                  }}
                  className={`px-2.5 py-1 rounded-lg border flex items-center gap-1.5 text-xs transition-colors cursor-pointer whitespace-nowrap ${
                    selectedLabel
                      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                      : 'bg-white/[0.06] hover:bg-white/10 border-white/10 text-white/85'
                  }`}
                >
                  <Tag className="w-3.5 h-3.5" />
                  <span>{selectedLabel || 'Etiket'}</span>
                </button>
              </div>

              {showDatePicker && (
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="flex-1 rounded-lg bg-black/40 border border-white/10 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                  {dueDate && (
                    <button
                      type="button"
                      onClick={() => setDueDate('')}
                      className="text-xs text-slate-400 hover:text-white cursor-pointer"
                    >
                      Temizle
                    </button>
                  )}
                </div>
              )}

              {showLabelPicker && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {QUICK_LABELS.map((lbl) => (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => setSelectedLabel((prev) => (prev === lbl ? '' : lbl))}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        selectedLabel === lbl
                          ? 'bg-emerald-500 text-black'
                          : 'bg-white/[0.06] text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              )}

              {/* Bottom Row */}
              <div className="flex items-center justify-between pt-2 border-t border-white/10">
                <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-400 hover:text-white transition-colors select-none">
                  <input
                    type="checkbox"
                    checked={addMore}
                    onChange={(e) => {
                      setAddMore(e.target.checked);
                      inputRef.current?.focus();
                    }}
                    className="rounded border-white/25 bg-transparent text-emerald-500 focus:ring-0"
                  />
                  <span>Öncelik ve etiketi koru</span>
                </label>
                <button
                  type="submit"
                  disabled={!newTaskText.trim()}
                  className="px-4 py-1.5 rounded-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  Ekle
                </button>
              </div>
            </form>

            {/* Task List */}
            <div className="flex-1 flex flex-col gap-2 overflow-y-auto pr-0.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-medium text-slate-400">
                  {sortByPriority ? 'Öncelik sırası' : 'Özel sıralama'}
                </span>
                {completedCount > 0 && (
                  <button
                    type="button"
                    onClick={clearCompletedTasks}
                    className="text-xs text-slate-400 hover:text-emerald-400 transition-colors cursor-pointer"
                  >
                    Tamamlananları temizle ({completedCount})
                  </button>
                )}
              </div>

              {visibleTasks.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center py-10 px-4">
                  <ClipboardList className="w-8 h-8 text-slate-600 mb-2.5" />
                  <p className="text-sm font-medium text-slate-300">Henüz görev yok</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Odağını korumak için yukarıdan ilk görevini ekle.
                  </p>
                </div>
              ) : (
                <ul className="flex flex-col gap-2">
                  {visibleTasks.map((task: FocusTask) => {
                    const pMeta = PRIORITY_META[task.priority || 'medium'];
                    const isPinned = activeTaskId === task.id;
                    const formattedDate = formatDueDate(task.dueDate);

                    return (
                      <li
                        key={task.id}
                        draggable
                        onDragStart={() => setDraggedId(task.id)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => handleDrop(task.id)}
                        className={`group flex items-start gap-2.5 p-3 rounded-xl border transition-colors ${
                          isPinned
                            ? 'bg-emerald-500/12 border-emerald-500/40'
                            : 'bg-white/[0.04] hover:bg-white/[0.07] border-white/10'
                        }`}
                      >
                        <GripVertical className="w-4 h-4 text-white/25 group-hover:text-white/55 mt-0.5 cursor-grab shrink-0" />

                        <button
                          type="button"
                          onClick={() => toggleTaskDone(task.id)}
                          aria-label={task.done ? 'Görevi geri al' : 'Görevi tamamla'}
                          className={`mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                            task.done
                              ? 'bg-emerald-500 border-emerald-500 text-black'
                              : 'border-white/35 hover:border-emerald-400'
                          }`}
                        >
                          {task.done && <Check className="w-3 h-3 stroke-[3]" />}
                        </button>

                        <div
                          onClick={() => {
                            if (!task.done) {
                              setActiveTaskId(isPinned ? null : task.id);
                            }
                          }}
                          className="min-w-0 flex-1 flex flex-col gap-1 cursor-pointer"
                        >
                          <span
                            className={`text-sm font-medium leading-snug break-words ${
                              task.done ? 'text-white/40 line-through' : 'text-white'
                            }`}
                          >
                            {task.text}
                          </span>

                          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                            <span className={`font-medium ${pMeta.textClass}`}>{pMeta.label}</span>
                            {formattedDate && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{formattedDate}</span>
                              </>
                            )}
                            {task.labels && task.labels.length > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{task.labels.join(', ')}</span>
                              </>
                            )}
                            {isPinned && !task.done && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-emerald-400 font-medium inline-flex items-center gap-1">
                                  <Target className="w-3 h-3" />
                                  Aktif odak
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeTask(task.id)}
                          title="Görevi sil"
                          className="opacity-0 group-hover:opacity-100 focus:opacity-100 w-7 h-7 rounded-lg flex items-center justify-center text-white/45 hover:text-red-400 hover:bg-white/10 transition-all cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
};
