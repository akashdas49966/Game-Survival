import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LastFrontierEngine } from './engine/LastFrontierEngine';
import { GameplayHUD } from './components/GameplayHUD';
import { PauseMenu, PauseTab } from './components/PauseMenu';
import { SmartphoneModal } from './components/SmartphoneModal';
import { TitleScreen } from './components/TitleScreen';
import { TouchControls } from './components/TouchControls';
import { WeaponWheel } from './components/WeaponWheel';
import { listSaveSlots, loadGameFromSlot } from './game/saveSystem';
import { GameShellState, GameStateSnapshot, GraphicsProfile, HudSnapshot } from './game/types';
import { UI_COLORS } from './game/visualPalette';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<LastFrontierEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [pauseTab, setPauseTab] = useState<PauseTab | null>(null);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [wheelOpen, setWheelOpen] = useState(false);
  const [graphicsPreset, setGraphicsPreset] = useState<GraphicsProfile>('Medium');
  const [snapshot, setSnapshot] = useState<GameStateSnapshot | null>(null);

  const continueMeta = useMemo(() => {
    const slots = listSaveSlots();
    return slots.find((s) => s.exists && !s.corrupted) ?? null;
  }, [hud?.shellState]);

  const refreshSnapshot = useCallback(() => {
    if (engineRef.current) {
      setSnapshot(engineRef.current.exportSnapshot());
    }
  }, []);

  // Mount Three.js engine once
  useEffect(() => {
    if (!canvasMountRef.current) return;
    const engine = new LastFrontierEngine(canvasMountRef.current, (nextHud) => {
      setHud(nextHud);
    });
    engineRef.current = engine;
    setSnapshot(engine.exportSnapshot());

    // Support ?autostart=1 for automated testing & quick boot
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.setShellState('playing');
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const openPause = useCallback(
    (tab: PauseTab = 'game') => {
      if (!engineRef.current) return;
      setPhoneOpen(false);
      setWheelOpen(false);
      engineRef.current.setSlowMo(false);
      engineRef.current.setShellState('paused');
      refreshSnapshot();
      setPauseTab(tab);
    },
    [refreshSnapshot],
  );

  const closePause = useCallback(() => {
    if (!engineRef.current) return;
    setPauseTab(null);
    engineRef.current.setShellState('playing');
  }, []);

  // Global hotkeys for Pause (Esc), Map (M), Phone (P), Weapon Wheel (Tab / Q)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const state: GameShellState | undefined = hud?.shellState;
      if (!state || state === 'title' || state === 'gameover') return;

      if (e.key === 'Escape') {
        e.preventDefault();
        if (pauseTab) {
          closePause();
        } else if (phoneOpen) {
          setPhoneOpen(false);
        } else if (wheelOpen) {
          setWheelOpen(false);
          engineRef.current?.setSlowMo(false);
        } else {
          openPause('game');
        }
      } else if (e.code === 'KeyM' && state === 'playing') {
        e.preventDefault();
        openPause('map');
      } else if (e.code === 'KeyP' && state === 'playing') {
        e.preventDefault();
        refreshSnapshot();
        setWheelOpen(false);
        setPhoneOpen((prev) => !prev);
      } else if ((e.code === 'Tab' || e.code === 'KeyQ') && state === 'playing') {
        e.preventDefault();
        refreshSnapshot();
        setPhoneOpen(false);
        setWheelOpen((prev) => {
          const next = !prev;
          engineRef.current?.setSlowMo(next);
          return next;
        });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud?.shellState, pauseTab, phoneOpen, wheelOpen, openPause, closePause, refreshSnapshot]);

  const handleStartNew = () => {
    if (!engineRef.current) return;
    engineRef.current.updateSettings({ graphics: graphicsPreset });
    engineRef.current.resetNewGame();
  };

  const handleContinue = () => {
    if (!engineRef.current || !continueMeta) return;
    const loaded = loadGameFromSlot(continueMeta.slotId);
    if (loaded.ok && loaded.data) {
      engineRef.current.loadSnapshot(loaded.data);
      engineRef.current.updateSettings({ graphics: graphicsPreset });
      engineRef.current.setShellState('playing');
    } else {
      handleStartNew();
    }
  };

  const handleChangeGraphics = (g: GraphicsProfile) => {
    setGraphicsPreset(g);
    engineRef.current?.updateSettings({ graphics: g });
  };

  return (
    <main className="relative w-full h-full overflow-hidden bg-neutral-950">
      {/* Dedicated isolated WebGL mount */}
      <div ref={canvasMountRef} data-testid="game-canvas" className="fixed inset-0 w-full h-full" />

      {hud?.shellState === 'title' && (
        <TitleScreen
          onStartNew={handleStartNew}
          onContinue={handleContinue}
          continueMeta={continueMeta}
          graphics={graphicsPreset}
          onChangeGraphics={handleChangeGraphics}
        />
      )}

      {hud && hud.shellState === 'playing' && (
        <>
          <GameplayHUD
            hud={hud}
            muted={snapshot?.settings.muted ?? false}
            onOpenPause={(tab) => openPause(tab)}
            onOpenPhone={() => {
              refreshSnapshot();
              setPhoneOpen(true);
            }}
            onOpenWheel={() => {
              refreshSnapshot();
              setWheelOpen(true);
              engineRef.current?.setSlowMo(true);
            }}
            onToggleMute={() => {
              const cur = snapshot?.settings.muted ?? false;
              engineRef.current?.updateSettings({ muted: !cur });
              refreshSnapshot();
            }}
            onTriggerContext={() => engineRef.current?.triggerContextAction()}
            onAdvanceDialogue={() => engineRef.current?.advanceDialogue()}
          />

          {snapshot?.settings.touchControls && !phoneOpen && !wheelOpen && (
            <TouchControls
              inVehicle={hud.inVehicle}
              hasContext={Boolean(hud.contextPrompt)}
              contextLabel={hud.contextPrompt?.label}
              onInput={(mx, my, dx, dy, firing) =>
                engineRef.current?.setTouchInput(mx, my, dx, dy, firing)
              }
              onJump={() => engineRef.current?.triggerTouchJump()}
              onInteract={() => engineRef.current?.triggerContextAction()}
              onReload={() => engineRef.current?.reloadWeapon()}
            />
          )}

          {wheelOpen && snapshot && (
            <WeaponWheel
              equippedId={hud.equippedWeapon.id}
              weapons={snapshot.weapons}
              onSelect={(id) => {
                engineRef.current?.selectWeapon(id);
                refreshSnapshot();
              }}
              onClose={() => {
                setWheelOpen(false);
                engineRef.current?.setSlowMo(false);
              }}
            />
          )}

          {phoneOpen && snapshot && (
            <SmartphoneModal
              hud={hud}
              snapshot={snapshot}
              onClose={() => setPhoneOpen(false)}
              onSetWaypoint={(x, z, label) => engineRef.current?.setCustomWaypoint(x, z, label)}
              onSelectMission={(id) => {
                engineRef.current?.setActiveMission(id);
                refreshSnapshot();
              }}
              onMarkRead={() => {
                engineRef.current?.markMessagesRead();
                refreshSnapshot();
              }}
            />
          )}
        </>
      )}

      {hud?.shellState === 'paused' && pauseTab && snapshot && (
        <PauseMenu
          initialTab={pauseTab}
          hud={hud}
          snapshot={snapshot}
          onResume={closePause}
          onRestartTitle={() => {
            setPauseTab(null);
            engineRef.current?.setShellState('title');
          }}
          onCraft={(id) => {
            const msg = engineRef.current?.craftRecipe(id) ?? '';
            refreshSnapshot();
            return msg;
          }}
          onPlaceStructure={(type) => {
            const res = engineRef.current?.placeStructure(type);
            refreshSnapshot();
            return res?.message ?? '';
          }}
          onUseItem={(id) => {
            const msg = engineRef.current?.useInventoryItem(id) ?? '';
            refreshSnapshot();
            return msg;
          }}
          onSetWaypoint={(x, z, label) => engineRef.current?.setCustomWaypoint(x, z, label)}
          onClearWaypoint={() => engineRef.current?.clearCustomWaypoint()}
          onFastTravel={(poiId) => engineRef.current?.fastTravelToPoi(poiId) ?? false}
          onSelectMission={(id) => {
            engineRef.current?.setActiveMission(id);
            refreshSnapshot();
          }}
          onUpdateAppearance={(patch) => {
            engineRef.current?.updateAppearance(patch);
            refreshSnapshot();
          }}
          onSetVehiclePaint={(hex) => {
            engineRef.current?.setVehiclePaint(hex);
            refreshSnapshot();
          }}
          onSetTimePreset={(p) => {
            engineRef.current?.setTimePreset(p);
            refreshSnapshot();
          }}
          onSleepHours={(h) => {
            const msg = engineRef.current?.sleepHours(h) ?? '';
            refreshSnapshot();
            return msg;
          }}
          onUpdateSettings={(patch) => {
            engineRef.current?.updateSettings(patch);
            refreshSnapshot();
          }}
          onLoadSnapshot={(snap) => {
            engineRef.current?.loadSnapshot(snap);
            refreshSnapshot();
          }}
        />
      )}

      {hud?.shellState === 'gameover' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-6"
          style={{ backgroundColor: 'rgba(16, 27, 42, 0.9)' }}
        >
          <div
            className="max-w-md w-full p-7 border space-y-5 text-center"
            style={{
              backgroundColor: UI_COLORS.mainBg,
              borderColor: UI_COLORS.danger,
            }}
          >
            <h2 className="text-3xl font-display uppercase tracking-wider" style={{ color: UI_COLORS.danger }}>
              Wounded in Aetheria
            </h2>
            <p className="text-sm" style={{ color: UI_COLORS.secondaryText }}>
              Alexander Reed collapsed in {hud.region}. Recover at Reed Homestead or load your last save.
            </p>
            <div className="grid grid-cols-2 gap-3 text-xs font-mono-num">
              <div className="p-3 border border-white/10">
                <div style={{ color: UI_COLORS.secondaryText }}>Cash</div>
                <div className="text-base font-bold mt-0.5" style={{ color: UI_COLORS.money }}>
                  ${hud.cash.toLocaleString()}
                </div>
              </div>
              <div className="p-3 border border-white/10">
                <div style={{ color: UI_COLORS.secondaryText }}>Day Reached</div>
                <div className="text-base font-bold mt-0.5" style={{ color: UI_COLORS.primaryText }}>
                  {hud.dateLabel}
                </div>
              </div>
            </div>
            <div className="flex gap-3 justify-center pt-2">
              <button
                type="button"
                data-start="true"
                onClick={handleStartNew}
                className="px-6 py-2.5 text-xs font-semibold uppercase tracking-wider cursor-pointer"
                style={{ backgroundColor: UI_COLORS.selectedMenu, color: UI_COLORS.mainBg }}
              >
                Restart in Green Valley
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.setShellState('title')}
                className="px-5 py-2.5 text-xs font-semibold uppercase tracking-wider border cursor-pointer"
                style={{ borderColor: 'rgba(168,176,184,0.35)', color: UI_COLORS.primaryText }}
              >
                Title Screen
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
