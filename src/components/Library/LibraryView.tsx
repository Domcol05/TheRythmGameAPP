import React, { useMemo } from 'react';
import { ExternalLink, Heart, Pause, Plus, Search, Trash2 } from 'lucide-react';
import { selectActiveBeat, useAppStore } from '../../state/useAppStore';
import type { LibraryFilter } from '../../types';

const fmtTime = (sec: number) => {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const FILTERS: Array<{ id: LibraryFilter; label: string }> = [
  { id: 'all', label: 'Tutti' },
  { id: 'default', label: 'Default' },
  { id: 'local', label: 'Importati' },
  { id: 'fav', label: 'Preferiti' },
  { id: 'Boom Bap', label: 'Boom Bap' },
  { id: 'Trap', label: 'Trap' },
  { id: 'Chill', label: 'Chill' },
];

const SORT_LABELS = {
  bpm_desc: 'Ordine: BPM ↓',
  name: 'Ordine: Nome A-Z',
  artist: 'Ordine: Artista',
};

export const LibraryView: React.FC = () => {
  const activeView = useAppStore((s) => s.activeView);
  const activeTab = useAppStore((s) => s.activeTab);
  const beats = useAppStore((s) => s.beats);
  const activeBeatId = useAppStore((s) => s.activeBeatId);
  const activeBeat = useAppStore(selectActiveBeat);
  const libFilter = useAppStore((s) => s.libFilter);
  const libSort = useAppStore((s) => s.libSort);
  const searchQuery = useAppStore((s) => s.searchQuery);
  const previewPlaying = useAppStore((s) => s.previewPlaying);

  const setLibFilter = useAppStore((s) => s.setLibFilter);
  const cycleLibSort = useAppStore((s) => s.cycleLibSort);
  const setSearchQuery = useAppStore((s) => s.setSearchQuery);
  const setActiveBeatId = useAppStore((s) => s.setActiveBeatId);
  const toggleFavBeat = useAppStore((s) => s.toggleFavBeat);
  const removeLocalBeat = useAppStore((s) => s.removeLocalBeat);
  const setPreviewPlaying = useAppStore((s) => s.setPreviewPlaying);
  const setOpenSheet = useAppStore((s) => s.setOpenSheet);
  const switchTab = useAppStore((s) => s.switchTab);
  const showToast = useAppStore((s) => s.showToast);

  const filteredBeats = useMemo(() => {
    let list = [...beats];
    if (libFilter === 'default') list = list.filter((b) => b.source === 'default');
    else if (libFilter === 'local') list = list.filter((b) => b.source === 'local');
    else if (libFilter === 'fav') list = list.filter((b) => b.fav);
    else if (libFilter !== 'all') list = list.filter((b) => b.filterTag === libFilter);

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (b) =>
          b.title.toLowerCase().includes(q) ||
          b.artist.toLowerCase().includes(q) ||
          String(b.bpm).includes(q),
      );
    }

    if (libSort === 'bpm_desc') list.sort((a, b) => b.bpm - a.bpm);
    else if (libSort === 'name') list.sort((a, b) => a.title.localeCompare(b.title));
    else list.sort((a, b) => a.artist.localeCompare(b.artist));

    return list;
  }, [beats, libFilter, libSort, searchQuery]);

  const showMiniPlayer = activeTab === 'library' && activeView === 'library' && previewPlaying;

  return (
    <>
      <section
        className={`view-layer px-4 overflow-y-auto no-scrollbar ${
          activeView !== 'library' ? 'hidden-view' : ''
        }`}
        style={{
          paddingTop: 'max(14px, calc(env(safe-area-inset-top, 0px) + 12px))',
          paddingBottom: 'calc(max(14px, calc(env(safe-area-inset-bottom, 0px) + 12px)) + 146px)',
        }}
      >
        <header className="flex items-center justify-between mb-3 shrink-0">
          <h1 className="text-[22px] font-black tracking-tight">Libreria Beat</h1>
          <span className="tabular text-[11px] font-bold px-2.5 py-1 rounded-full bg-white/12 border border-white/15">
            {beats.length} tracce
          </span>
        </header>

        {/* Due azioni prominenti: Drive + Importa */}
        <div className="grid grid-cols-2 gap-2.5 mb-3 shrink-0">
          <button
            type="button"
            onClick={() => setOpenSheet('drive')}
            className="pressable glass-card !rounded-2xl py-2.5 px-3 flex items-center justify-center gap-2 text-[12px] font-bold"
          >
            <ExternalLink size={15} className="text-[#53C4FF]" />
            <span>Libreria Drive</span>
          </button>
          <button
            type="button"
            onClick={() => setOpenSheet('import')}
            className="pressable btn-gold rounded-2xl py-2.5 px-3 flex items-center justify-center gap-1.5 text-[12px]"
          >
            <Plus size={16} strokeWidth={3} />
            <span>Importa</span>
          </button>
        </div>

        {/* Search bar */}
        <div className="relative mb-2.5 shrink-0">
          <Search
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/55 pointer-events-none"
            size={16}
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cerca titolo, artista o BPM..."
            className="w-full h-10 pl-10 pr-4 rounded-full bg-white/10 border border-white/15 text-[13px] placeholder:text-white/50 outline-none focus:border-[#FACC15]/70"
          />
        </div>

        {/* Filtri + Ordinamento */}
        <div className="flex items-center gap-1.5 mb-3 overflow-x-auto no-scrollbar shrink-0 pb-0.5">
          <button
            type="button"
            onClick={cycleLibSort}
            className="pressable shrink-0 px-3 py-1.5 rounded-full bg-white/15 border border-white/20 text-[11px] font-bold text-[#FACC15]"
          >
            {SORT_LABELS[libSort]}
          </button>
          {FILTERS.map((f) => {
            const active = libFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setLibFilter(f.id)}
                className={`pressable shrink-0 px-3 py-1.5 rounded-full text-[11px] ${
                  active
                    ? 'font-extrabold bg-[#FACC15] text-[#1A103D]'
                    : 'font-bold bg-white/10 text-white/80'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        {/* Lista tracce */}
        <div className="space-y-2.5">
          {filteredBeats.length === 0 ? (
            <div className="text-center text-[12px] text-white/55 py-8">
              Nessuna traccia trovata.
            </div>
          ) : (
            filteredBeats.map((b) => {
              const isSel = b.id === activeBeatId;
              const playingEq = isSel && previewPlaying;
              return (
                <div
                  key={b.id}
                  onClick={() => {
                    setActiveBeatId(b.id);
                    if (!previewPlaying) setPreviewPlaying(true);
                  }}
                  className={`glass-card !rounded-2xl p-2.5 flex items-center gap-3 cursor-pointer ${
                    isSel ? 'ring-1 ring-[#FACC15]' : ''
                  }`}
                >
                  <div
                    className="w-11 h-11 rounded-xl shrink-0 relative flex items-center justify-center"
                    style={{ background: b.grad }}
                  >
                    {playingEq && (
                      <div className="flex items-end gap-[2px] h-4">
                        <span className="eq-bar" style={{ height: 12 }} />
                        <span className="eq-bar" style={{ height: 16, animationDelay: '0.2s' }} />
                        <span className="eq-bar" style={{ height: 10, animationDelay: '0.4s' }} />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[13px] font-extrabold truncate">{b.title}</span>
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-white/10 text-white/70 shrink-0">
                        {b.source === 'default' ? 'Default' : 'Locale'}
                      </span>
                    </div>
                    <div className="text-[11px] text-white/60 truncate">
                      {b.artist} · {b.genre} · Offset {fmtTime(b.offset)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="tabular text-[12px] font-black text-[#FACC15]">{b.bpm}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFavBeat(b.id);
                      }}
                      className={`p-1 pressable ${b.fav ? 'text-[#FF6B93]' : 'text-white/35'}`}
                      aria-label="Preferito"
                    >
                      <Heart size={15} fill={b.fav ? 'currentColor' : 'none'} />
                    </button>
                    {b.source === 'local' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void removeLocalBeat(b.id);
                        }}
                        className="p-1 pressable text-white/45 hover:text-[#FF6B93]"
                        aria-label="Elimina beat locale"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveBeatId(b.id);
                        switchTab('setup');
                        showToast(`Selezionato: ${b.title}`);
                      }}
                      className="pressable px-2.5 py-1 rounded-full bg-white/14 text-[10px] font-extrabold"
                    >
                      Usa
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Mini-player contestuale libreria */}
      <div className={`library-mini-player ${showMiniPlayer ? 'visible' : ''}`}>
        <div
          className="w-9 h-9 rounded-full shrink-0 border border-white/20"
          style={{ background: activeBeat.grad }}
        />
        <div className="min-w-0 flex-1">
          <div className="text-[12px] font-extrabold truncate leading-tight">
            {activeBeat.title}
          </div>
          <div className="text-[10px] text-white/65 tabular">
            {activeBeat.bpm} BPM · In anteprima
          </div>
        </div>
        <button
          type="button"
          onClick={() => setPreviewPlaying(false)}
          className="pressable w-8 h-8 rounded-full bg-[#FACC15] text-[#1A103D] flex items-center justify-center"
          aria-label="Pausa anteprima"
        >
          <Pause size={14} fill="currentColor" strokeWidth={0} />
        </button>
      </div>
    </>
  );
};
