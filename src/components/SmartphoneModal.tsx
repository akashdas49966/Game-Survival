import React, { useState } from 'react';
import { MISSION_CATALOG } from '../game/missions';
import { GameStateSnapshot, HudSnapshot } from '../game/types';
import { UI_COLORS } from '../game/visualPalette';
import { AETHERIA_POIS } from '../game/worldData';

interface SmartphoneModalProps {
  hud: HudSnapshot;
  snapshot: GameStateSnapshot;
  onClose: () => void;
  onSetWaypoint: (x: number, z: number, label: string) => void;
  onSelectMission: (missionId: string) => void;
  onMarkRead: () => void;
}

type PhoneApp = 'home' | 'messages' | 'contacts' | 'gps' | 'bank' | 'weather' | 'missions';

export const SmartphoneModal: React.FC<SmartphoneModalProps> = ({
  hud,
  snapshot,
  onClose,
  onSetWaypoint,
  onSelectMission,
  onMarkRead,
}) => {
  const [app, setApp] = useState<PhoneApp>('home');
  const [callStatus, setCallStatus] = useState<string | null>(null);

  const unreadCount = snapshot.messages.filter((m) => m.unread).length;

  return (
    <div
      className="fixed inset-0 z-30 flex items-end justify-end p-6 pointer-events-auto"
      style={{ backgroundColor: 'rgba(16, 27, 42, 0.45)' }}
      onClick={onClose}
    >
      <div
        className="w-80 border-2 shadow-2xl flex flex-col overflow-hidden"
        style={{
          height: 520,
          backgroundColor: UI_COLORS.mainBg,
          borderColor: 'rgba(214, 166, 75, 0.5)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Status Bar */}
        <div
          className="px-4 py-2 flex items-center justify-between text-xs border-b"
          style={{
            backgroundColor: UI_COLORS.secondaryBg,
            borderColor: 'rgba(168,176,184,0.16)',
            color: UI_COLORS.primaryText,
          }}
        >
          <span className="font-mono-num">{hud.timeLabel}</span>
          <span style={{ color: UI_COLORS.selectedMenu }}>Aetheria Cell</span>
          <button
            type="button"
            onClick={onClose}
            className="text-xs px-2 py-0.5 cursor-pointer"
            style={{ color: UI_COLORS.secondaryText }}
            aria-label="Close Smartphone"
          >
            Close
          </button>
        </div>

        {/* Screen Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {app === 'home' && (
            <div className="space-y-4">
              <div>
                <div className="text-xs" style={{ color: UI_COLORS.secondaryText }}>
                  {hud.dateLabel} · {hud.region}
                </div>
                <div className="text-2xl font-bold font-mono-num mt-0.5" style={{ color: UI_COLORS.primaryText }}>
                  {hud.timeLabel}
                </div>
                <div className="text-xs mt-0.5" style={{ color: UI_COLORS.selectedMenu }}>
                  {hud.weather} · {Math.round(hud.ambientTempC)}°C
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                {[
                  {
                    id: 'messages' as PhoneApp,
                    label: unreadCount > 0 ? `Messages (${unreadCount})` : 'Messages',
                  },
                  { id: 'contacts' as PhoneApp, label: 'Contacts' },
                  { id: 'gps' as PhoneApp, label: 'GPS Route' },
                  { id: 'bank' as PhoneApp, label: 'Aetheria Bank' },
                  { id: 'weather' as PhoneApp, label: 'Calendar & Sky' },
                  { id: 'missions' as PhoneApp, label: 'Contracts' },
                ].map((tile) => (
                  <button
                    key={tile.id}
                    type="button"
                    onClick={() => {
                      if (tile.id === 'messages') onMarkRead();
                      setApp(tile.id);
                    }}
                    className="p-3 border text-left transition-colors cursor-pointer"
                    style={{
                      backgroundColor: UI_COLORS.secondaryBg,
                      borderColor: 'rgba(168,176,184,0.2)',
                      color: UI_COLORS.primaryText,
                    }}
                  >
                    <div className="text-xs font-semibold">{tile.label}</div>
                  </button>
                ))}
              </div>

              {callStatus && (
                <div
                  className="p-2.5 border text-xs"
                  style={{
                    backgroundColor: UI_COLORS.secondaryBg,
                    borderColor: UI_COLORS.selectedMenu,
                    color: UI_COLORS.primaryText,
                  }}
                >
                  {callStatus}
                </div>
              )}
            </div>
          )}

          {app === 'messages' && (
            <div className="space-y-3">
              <div className="text-sm font-semibold" style={{ color: UI_COLORS.selectedMenu }}>
                Messages
              </div>
              {snapshot.messages.map((m) => (
                <div
                  key={m.id}
                  className="p-3 border space-y-1"
                  style={{
                    backgroundColor: UI_COLORS.secondaryBg,
                    borderColor: 'rgba(168,176,184,0.2)',
                  }}
                >
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold" style={{ color: UI_COLORS.primaryText }}>
                      {m.sender}
                    </span>
                    <span className="font-mono-num" style={{ color: UI_COLORS.secondaryText }}>
                      {m.timeLabel}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: UI_COLORS.secondaryText }}>
                    {m.text}
                  </p>
                </div>
              ))}
            </div>
          )}

          {app === 'contacts' && (
            <div className="space-y-2.5">
              <div className="text-sm font-semibold" style={{ color: UI_COLORS.selectedMenu }}>
                Contacts
              </div>
              {snapshot.relationships.map((rel) => (
                <div
                  key={rel.id}
                  className="p-3 border flex items-center justify-between"
                  style={{
                    backgroundColor: UI_COLORS.secondaryBg,
                    borderColor: 'rgba(168,176,184,0.2)',
                  }}
                >
                  <div>
                    <div className="text-xs font-semibold" style={{ color: UI_COLORS.primaryText }}>
                      {rel.name}
                    </div>
                    <div className="text-[11px]" style={{ color: UI_COLORS.secondaryText }}>
                      {rel.role} · {rel.status}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setCallStatus(
                        rel.id === 'rel_marcus'
                          ? 'Marcus: "Meet me outside Green Valley Market, Alex."'
                          : rel.id === 'rel_elena'
                            ? 'Elena: "Market counter is open whenever you need supplies."'
                            : 'No answer — New Haven syndicate line.',
                      )
                    }
                    className="px-2.5 py-1 text-xs font-medium cursor-pointer"
                    style={{
                      backgroundColor: UI_COLORS.selectedMenu,
                      color: UI_COLORS.mainBg,
                    }}
                  >
                    Call
                  </button>
                </div>
              ))}
              {callStatus && (
                <div
                  className="p-2.5 border text-xs"
                  style={{
                    backgroundColor: UI_COLORS.secondaryBg,
                    borderColor: UI_COLORS.selectedMenu,
                    color: UI_COLORS.primaryText,
                  }}
                >
                  {callStatus}
                </div>
              )}
            </div>
          )}

          {app === 'gps' && (
            <div className="space-y-2.5">
              <div className="text-sm font-semibold" style={{ color: UI_COLORS.selectedMenu }}>
                GPS Waypoints
              </div>
              {AETHERIA_POIS.map((poi) => {
                const dist = Math.round(Math.hypot(poi.x - hud.playerX, poi.z - hud.playerZ));
                return (
                  <button
                    key={poi.id}
                    type="button"
                    onClick={() => {
                      onSetWaypoint(poi.x, poi.z, poi.name);
                      onClose();
                    }}
                    className="w-full p-2.5 border text-left flex items-center justify-between cursor-pointer"
                    style={{
                      backgroundColor: UI_COLORS.secondaryBg,
                      borderColor: 'rgba(168,176,184,0.2)',
                    }}
                  >
                    <div>
                      <div className="text-xs font-semibold" style={{ color: UI_COLORS.primaryText }}>
                        {poi.name}
                      </div>
                      <div className="text-[11px]" style={{ color: UI_COLORS.secondaryText }}>
                        {poi.region}
                      </div>
                    </div>
                    <span className="text-xs font-mono-num" style={{ color: UI_COLORS.selectedMenu }}>
                      {dist}m
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {app === 'bank' && (
            <div className="space-y-3">
              <div className="text-sm font-semibold" style={{ color: UI_COLORS.selectedMenu }}>
                Aetheria National Bank
              </div>
              <div
                className="p-3.5 border space-y-2"
                style={{
                  backgroundColor: UI_COLORS.secondaryBg,
                  borderColor: 'rgba(168,176,184,0.2)',
                }}
              >
                <div className="text-xs" style={{ color: UI_COLORS.secondaryText }}>
                  Checking Account
                </div>
                <div className="text-2xl font-bold font-mono-num" style={{ color: UI_COLORS.money }}>
                  ${hud.bankBalance.toLocaleString()}
                </div>
                <div className="text-xs pt-1 border-t border-white/10 flex justify-between">
                  <span style={{ color: UI_COLORS.secondaryText }}>Cash on Hand</span>
                  <span className="font-mono-num" style={{ color: UI_COLORS.primaryText }}>
                    ${hud.cash.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          )}

          {app === 'weather' && (
            <div className="space-y-3">
              <div className="text-sm font-semibold" style={{ color: UI_COLORS.selectedMenu }}>
                Calendar & Forecast
              </div>
              <div
                className="p-3 border space-y-1.5 text-xs"
                style={{
                  backgroundColor: UI_COLORS.secondaryBg,
                  borderColor: 'rgba(168,176,184,0.2)',
                  color: UI_COLORS.primaryText,
                }}
              >
                <div>Date: {hud.dateLabel}</div>
                <div>Season: {hud.season}</div>
                <div>Timezone: UTC+0 (Aetheria Standard)</div>
                <div>Period: {hud.periodLabel}</div>
                <div>Condition: {hud.weather}</div>
                <div className="font-mono-num">Temperature: {Math.round(hud.ambientTempC)}°C</div>
              </div>
            </div>
          )}

          {app === 'missions' && (
            <div className="space-y-2.5">
              <div className="text-sm font-semibold" style={{ color: UI_COLORS.selectedMenu }}>
                Mission Dispatch
              </div>
              {MISSION_CATALOG.map((m) => {
                const done = snapshot.missions.completedMissionIds.includes(m.id);
                const active = snapshot.missions.activeMissionId === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectMission(m.id)}
                    className="w-full p-2.5 border text-left cursor-pointer"
                    style={{
                      backgroundColor: UI_COLORS.secondaryBg,
                      borderColor: active ? UI_COLORS.selectedMenu : 'rgba(168,176,184,0.2)',
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold" style={{ color: UI_COLORS.primaryText }}>
                        {m.title}
                      </span>
                      <span
                        className="text-[11px] font-mono-num"
                        style={{
                          color: done ? UI_COLORS.missionComplete : UI_COLORS.money,
                        }}
                      >
                        {done ? 'Done' : `$${m.rewardCash}`}
                      </span>
                    </div>
                    <div className="text-[11px] mt-0.5" style={{ color: UI_COLORS.secondaryText }}>
                      {m.category} · {active ? 'Tracking' : 'Tap to Track'}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Bottom Home Bar */}
        <div
          className="p-2 border-t flex justify-center"
          style={{
            backgroundColor: UI_COLORS.secondaryBg,
            borderColor: 'rgba(168,176,184,0.16)',
          }}
        >
          <button
            type="button"
            onClick={() => setApp('home')}
            className="px-5 py-1 text-xs font-medium cursor-pointer"
            style={{ color: UI_COLORS.primaryText }}
          >
            {app === 'home' ? 'Home' : 'Back to Home'}
          </button>
        </div>
      </div>
    </div>
  );
};
