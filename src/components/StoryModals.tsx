import React, { useState } from 'react';
import {
  BADGE_DEFS,
  COSMETIC_ITEMS,
  DAY_REVIEW_QUESTIONS,
  NPC_INFO,
  STORY_DAYS,
  STORY_DIALOGUES,
  TRAFFIC_SIGNS,
} from '../game/storyData';
import {
  DayId,
  DaySummaryData,
  DialogueChoice,
  StorySaveData,
} from '../game/storyTypes';

// === 1. DIALOGUE MODAL ===
interface DialogueModalProps {
  nodeId: string;
  onSelectChoice: (choice: DialogueChoice) => void;
  onNavigateNode: (nextId: string) => void;
  onClose: () => void;
}

export const DialogueModal: React.FC<DialogueModalProps> = ({
  nodeId,
  onSelectChoice,
  onNavigateNode,
  onClose,
}) => {
  const [pickedChoice, setPickedChoice] = useState<DialogueChoice | null>(null);
  const node = STORY_DIALOGUES[nodeId];
  if (!node) return null;

  const npc = NPC_INFO[node.speakerId];

  const handleChoose = (choice: DialogueChoice) => {
    setPickedChoice(choice);
    onSelectChoice(choice);
    // If choice launches a mini-game immediately, the parent transitions out of dialogue
  };

  const handleContinueAfterChoice = () => {
    const nextId = pickedChoice?.nextNodeId;
    setPickedChoice(null);
    if (nextId && STORY_DIALOGUES[nextId]) {
      onNavigateNode(nextId);
    } else {
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#14324a]/55 p-3 sm:items-center sm:p-5"
    >
      <div className="w-full max-w-[560px] rounded-[24px] border-4 border-[#14324a] bg-white p-5 shadow-[0_12px_0_rgba(20,50,74,0.35)]">
        <div className="mb-3 flex items-center gap-3">
          <div
            style={{ backgroundColor: npc.accentBg }}
            className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border-[3px] border-[#14324a] text-3xl"
          >
            {npc.avatar}
          </div>
          <div>
            <div className="font-display text-xl font-bold text-[#14324a]">{node.speakerName}</div>
            <div className="text-xs font-extrabold text-[#1463a8]">{node.speakerRole}</div>
          </div>
        </div>

        <p className="rounded-2xl border-2 border-[#cbd5e1] bg-[#f8fafc] p-3.5 text-[16px] leading-relaxed font-bold text-[#14324a]">
          “{node.text}”
        </p>

        {!pickedChoice ? (
          node.choices && node.choices.length > 0 ? (
            <div className="mt-3 space-y-2">
              {node.choices.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => handleChoose(ch)}
                  className="block w-full cursor-pointer rounded-2xl border-[3px] border-[#14324a] bg-[#eef7ff] px-4 py-3 text-left text-[15px] font-extrabold text-[#14324a] shadow-[0_3px_0_#14324a] hover:bg-[#dbeafe] active:translate-y-[2px]"
                >
                  {ch.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  if (node.nextNodeId && STORY_DIALOGUES[node.nextNodeId]) {
                    onNavigateNode(node.nextNodeId);
                  } else {
                    onClose();
                  }
                }}
                className="font-display min-h-[48px] cursor-pointer rounded-2xl border-[3px] border-[#14324a] bg-[#2a9d8f] px-6 py-2.5 text-base font-bold text-white shadow-[0_4px_0_#14324a]"
              >
                {node.nextNodeId ? 'Tiếp tục ➜' : 'Đã rõ 👍'}
              </button>
            </div>
          )
        ) : (
          <div className="mt-3 space-y-3">
            <div
              className={`rounded-2xl border-[3px] p-3 text-sm leading-relaxed font-extrabold ${
                pickedChoice.isSafe
                  ? 'border-[#15803d] bg-[#dcfce7] text-[#14532d]'
                  : 'border-[#dc2626] bg-[#fee2e2] text-[#7f1d1d]'
              }`}
            >
              {pickedChoice.feedback}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleContinueAfterChoice}
                className="font-display min-h-[48px] cursor-pointer rounded-2xl border-[3px] border-[#14324a] bg-[#ffb703] px-6 py-2.5 text-base font-bold text-[#14324a] shadow-[0_4px_0_#14324a]"
              >
                Tiếp tục hành trình ➜
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// === 2. INLINE SVG TRAFFIC SIGNS ===
const SignSvg: React.FC<{ signId: string }> = ({ signId }) => {
  if (signId === 'sign_stop') {
    return (
      <svg viewBox="0 0 64 64" className="h-14 w-14 shrink-0">
        <polygon
          points="20,4 44,4 60,20 60,44 44,60 20,60 4,44 4,20"
          fill="#dc2626"
          stroke="#ffffff"
          strokeWidth="3"
        />
        <text x="32" y="38" textAnchor="middle" fill="#ffffff" fontSize="14" fontWeight="900">
          STOP
        </text>
      </svg>
    );
  }
  if (signId === 'sign_no_entry') {
    return (
      <svg viewBox="0 0 64 64" className="h-14 w-14 shrink-0">
        <circle cx="32" cy="32" r="28" fill="#dc2626" stroke="#14324a" strokeWidth="2.5" />
        <rect x="12" y="26" width="40" height="12" rx="2" fill="#ffffff" />
      </svg>
    );
  }
  if (signId === 'sign_blind_spot') {
    return (
      <svg viewBox="0 0 64 64" className="h-14 w-14 shrink-0">
        <polygon points="32,5 60,56 4,56" fill="#fde047" stroke="#dc2626" strokeWidth="5" />
        <text x="32" y="48" textAnchor="middle" fill="#14324a" fontSize="26" fontWeight="900">
          !
        </text>
      </svg>
    );
  }
  if (signId === 'sign_ped_light') {
    return (
      <svg viewBox="0 0 64 64" className="h-14 w-14 shrink-0">
        <rect x="18" y="4" width="28" height="56" rx="6" fill="#1e293b" stroke="#14324a" strokeWidth="2" />
        <circle cx="32" cy="20" r="8" fill="#ef4444" />
        <circle cx="32" cy="44" r="8" fill="#22c55e" />
      </svg>
    );
  }
  if (signId === 'sign_bike_park') {
    return (
      <svg viewBox="0 0 64 64" className="h-14 w-14 shrink-0">
        <rect x="6" y="6" width="52" height="52" rx="8" fill="#1d70b8" stroke="#ffffff" strokeWidth="3" />
        <text x="32" y="34" textAnchor="middle" fill="#ffffff" fontSize="22" fontWeight="900">
          P
        </text>
        <text x="32" y="50" textAnchor="middle" fill="#fde047" fontSize="11" fontWeight="800">
          XE ĐẠP
        </text>
      </svg>
    );
  }
  if (signId === 'sign_no_bike') {
    return (
      <svg viewBox="0 0 64 64" className="h-14 w-14 shrink-0">
        <circle cx="32" cy="32" r="27" fill="#ffffff" stroke="#dc2626" strokeWidth="6" />
        <circle cx="22" cy="38" r="6" fill="none" stroke="#14324a" strokeWidth="2.5" />
        <circle cx="42" cy="38" r="6" fill="none" stroke="#14324a" strokeWidth="2.5" />
        <path d="M22 38 L30 27 L40 27 L42 38 M30 27 L34 38" fill="none" stroke="#14324a" strokeWidth="2.5" />
        <line x1="14" y1="14" x2="50" y2="50" stroke="#dc2626" strokeWidth="5" />
      </svg>
    );
  }
  if (signId === 'sign_no_pedestrian') {
    return (
      <svg viewBox="0 0 64 64" className="h-14 w-14 shrink-0">
        <circle cx="32" cy="32" r="27" fill="#ffffff" stroke="#dc2626" strokeWidth="6" />
        <circle cx="32" cy="20" r="4" fill="#14324a" />
        <path d="M32 25 L32 37 M32 28 L24 34 M32 28 L40 34 M32 37 L25 48 M32 37 L39 48" stroke="#14324a" strokeWidth="3" strokeLinecap="round" />
        <line x1="14" y1="14" x2="50" y2="50" stroke="#dc2626" strokeWidth="5" />
      </svg>
    );
  }
  if (signId === 'sign_intersection') {
    return (
      <svg viewBox="0 0 64 64" className="h-14 w-14 shrink-0">
        <polygon points="32,5 60,56 4,56" fill="#fde047" stroke="#dc2626" strokeWidth="5" />
        <path d="M32 24 L32 48 M21 36 L43 36" stroke="#14324a" strokeWidth="4.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (signId === 'sign_school_zone') {
    return (
      <svg viewBox="0 0 64 64" className="h-14 w-14 shrink-0">
        <polygon points="32,5 60,56 4,56" fill="#fde047" stroke="#dc2626" strokeWidth="5" />
        <circle cx="26" cy="31" r="3.2" fill="#14324a" />
        <circle cx="38" cy="33" r="2.8" fill="#14324a" />
        <path d="M26 35 L26 48 M26 38 L21 43 M26 38 L32 41 M38 37 L38 48 M38 39 L33 42 M38 39 L43 44" stroke="#14324a" strokeWidth="2.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (signId === 'sign_yield') {
    return (
      <svg viewBox="0 0 64 64" className="h-14 w-14 shrink-0">
        <polygon points="4,10 60,10 32,58" fill="#fde047" stroke="#dc2626" strokeWidth="5.5" />
      </svg>
    );
  }
  if (signId === 'sign_bus_stop') {
    return (
      <svg viewBox="0 0 64 64" className="h-14 w-14 shrink-0">
        <rect x="6" y="6" width="52" height="52" rx="8" fill="#1d70b8" stroke="#ffffff" strokeWidth="3" />
        <rect x="17" y="16" width="30" height="28" rx="4" fill="#ffffff" />
        <rect x="21" y="20" width="22" height="12" rx="2" fill="#1d70b8" />
        <circle cx="23" cy="39" r="2.5" fill="#1d70b8" />
        <circle cx="41" cy="39" r="2.5" fill="#1d70b8" />
        <text x="32" y="54" textAnchor="middle" fill="#fde047" fontSize="9.5" fontWeight="900">
          BUS
        </text>
      </svg>
    );
  }
  if (signId === 'sign_roundabout') {
    return (
      <svg viewBox="0 0 64 64" className="h-14 w-14 shrink-0">
        <circle cx="32" cy="32" r="27" fill="#1d70b8" stroke="#ffffff" strokeWidth="3" />
        <circle cx="32" cy="32" r="13" fill="none" stroke="#ffffff" strokeWidth="4" strokeDasharray="18 8" />
        <polygon points="32,14 39,21 28,22" fill="#ffffff" />
        <polygon points="48,37 40,42 41,31" fill="#ffffff" />
        <polygon points="16,35 24,30 23,41" fill="#ffffff" />
      </svg>
    );
  }
  if (signId === 'sign_slippery') {
    return (
      <svg viewBox="0 0 64 64" className="h-14 w-14 shrink-0">
        <polygon points="32,5 60,56 4,56" fill="#fde047" stroke="#dc2626" strokeWidth="5" />
        <rect x="23" y="25" width="18" height="10" rx="3" fill="#14324a" />
        <path d="M21 40 Q26 44 21 49 M39 40 Q44 44 39 49" fill="none" stroke="#dc2626" strokeWidth="2.8" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 64" className="h-14 w-14 shrink-0">
      <rect x="6" y="6" width="52" height="52" rx="8" fill="#1d70b8" stroke="#ffffff" strokeWidth="3" />
      <polygon points="32,12 52,50 12,50" fill="#ffffff" />
      <rect x="20" y="42" width="24" height="4" fill="#14324a" />
      <circle cx="32" cy="28" r="4" fill="#14324a" />
      <line x1="32" y1="32" x2="32" y2="41" stroke="#14324a" strokeWidth="3" />
    </svg>
  );
};

// === 3. SIGN HANDBOOK MODAL ===
export const SignHandbookModal: React.FC<{
  unlockedSigns: string[];
  onClose: () => void;
}> = ({ unlockedSigns, onClose }) => {
  const unlockedSet = new Set(unlockedSigns);

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#14324a]/60 p-3 sm:p-5"
    >
      <div className="max-h-[calc(100dvh-28px)] w-full max-w-[660px] overflow-y-auto rounded-[24px] border-4 border-[#14324a] bg-white p-5 shadow-[0_12px_0_rgba(20,50,74,0.35)]">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#1463a8]">📖 Sổ tay Biển báo Giao thông</h2>
            <p className="text-sm font-extrabold text-[#14324a]">
              Đã mở khóa: {unlockedSigns.length}/{TRAFFIC_SIGNS.length} biển báo
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="font-display cursor-pointer rounded-xl border-[3px] border-[#14324a] bg-[#ffb703] px-4 py-2 text-base font-bold"
          >
            Đóng
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {TRAFFIC_SIGNS.map((sign) => {
            const unlocked = unlockedSet.has(sign.id);
            return (
              <div
                key={sign.id}
                className={`flex gap-3 rounded-2xl border-[3px] p-3 ${
                  unlocked
                    ? 'border-[#14324a] bg-[#f8fafc]'
                    : 'border-[#cbd5e1] bg-[#f1f5f9] opacity-80'
                }`}
              >
                <SignSvg signId={sign.id} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="rounded-md bg-[#14324a] px-2 py-0.5 text-[11px] font-black text-white">
                      {sign.code} · {sign.category}
                    </span>
                    <span className="text-xs font-extrabold text-[#1463a8]">
                      {unlocked ? '✅ Đã học' : `🔒 Ngày ${sign.dayIntroduced}`}
                    </span>
                  </div>
                  <div className="mt-1 font-extrabold text-[#14324a]">{sign.name}</div>
                  {unlocked ? (
                    <>
                      <p className="mt-0.5 text-xs font-bold text-[#334155]">{sign.meaning}</p>
                      <p className="mt-1 rounded-lg bg-[#fff8d6] p-1.5 text-xs font-extrabold text-[#78350f]">
                        💡 {sign.tip}
                      </p>
                    </>
                  ) : (
                    <p className="mt-1 text-xs font-bold text-[#64748b]">
                      Đi tới gần biển báo này ở Ngày {sign.dayIntroduced} và bấm phím E để mở khóa!
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// === 4. WARDROBE & BADGES MODAL ===
export const WardrobeAndBadgesModal: React.FC<{
  save: StorySaveData;
  onBuyOrEquip: (itemId: string) => void;
  onClose: () => void;
}> = ({ save, onBuyOrEquip, onClose }) => {
  const [tab, setTab] = useState<'badges' | 'wardrobe'>('wardrobe');
  const badgeSet = new Set(save.unlockedBadges);
  const ownedSet = new Set(save.ownedCosmetics);

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#14324a]/60 p-3 sm:p-5"
    >
      <div className="max-h-[calc(100dvh-28px)] w-full max-w-[640px] overflow-y-auto rounded-[24px] border-4 border-[#14324a] bg-white p-5 shadow-[0_12px_0_rgba(20,50,74,0.35)]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#1463a8]">
              🏅 Thành tích &amp; Tủ đồ của An
            </h2>
            <p className="text-sm font-extrabold text-[#b45309]">
              🪙 Xu thưởng hiện có: <b>{save.coins} Xu</b> · ⭐ Tổng Điểm An Toàn:{' '}
              <b>{save.safetyPoints}</b>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="font-display cursor-pointer rounded-xl border-[3px] border-[#14324a] bg-[#ffb703] px-4 py-2 text-base font-bold"
          >
            Đóng
          </button>
        </div>

        <div className="mb-3 flex gap-2">
          <button
            type="button"
            onClick={() => setTab('wardrobe')}
            className={`font-display flex-1 cursor-pointer rounded-xl border-[3px] border-[#14324a] py-2 text-base font-bold ${
              tab === 'wardrobe' ? 'bg-[#2a9d8f] text-white' : 'bg-[#eef7ff] text-[#14324a]'
            }`}
          >
            🎒 Mũ &amp; Màu xe đạp
          </button>
          <button
            type="button"
            onClick={() => setTab('badges')}
            className={`font-display flex-1 cursor-pointer rounded-xl border-[3px] border-[#14324a] py-2 text-base font-bold ${
              tab === 'badges' ? 'bg-[#2a9d8f] text-white' : 'bg-[#eef7ff] text-[#14324a]'
            }`}
          >
            🏅 Huy hiệu ({save.unlockedBadges.length}/{BADGE_DEFS.length})
          </button>
        </div>

        {tab === 'wardrobe' ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {COSMETIC_ITEMS.map((item) => {
              const owned = ownedSet.has(item.id);
              const equipped =
                item.slot === 'helmet'
                  ? save.equippedHelmet === item.id
                  : save.equippedBikeColor === item.id;
              const canAfford = save.coins >= item.price;

              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-2xl border-[3px] border-[#14324a] bg-[#f8fafc] p-3"
                >
                  <div className="flex items-start gap-2.5">
                    <span
                      style={{ backgroundColor: item.colorHex }}
                      className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border-2 border-[#14324a] text-xl"
                    >
                      {item.slot === 'helmet' ? '🪖' : '🚲'}
                    </span>
                    <div>
                      <div className="font-extrabold text-[#14324a]">{item.name}</div>
                      <p className="text-xs font-bold text-[#475569]">{item.description}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!owned && !canAfford}
                    onClick={() => onBuyOrEquip(item.id)}
                    className={`font-display mt-3 w-full cursor-pointer rounded-xl border-2 border-[#14324a] py-2 text-sm font-bold ${
                      equipped
                        ? 'bg-[#dcfce7] text-[#166534]'
                        : owned
                          ? 'bg-[#eef7ff] text-[#14324a]'
                          : canAfford
                            ? 'bg-[#ffb703] text-[#14324a]'
                            : 'cursor-not-allowed bg-[#e2e8f0] text-[#64748b]'
                    }`}
                  >
                    {equipped
                      ? '✓ Đang trang bị'
                      : owned
                        ? 'Trang bị ngay'
                        : `Mở khóa · ${item.price} Xu`}
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-2.5">
            {BADGE_DEFS.map((b) => {
              const ok = badgeSet.has(b.id);
              return (
                <div
                  key={b.id}
                  className={`flex items-center gap-3 rounded-2xl border-[3px] p-3 ${
                    ok ? 'border-[#14324a] bg-[#fffbeb]' : 'border-[#cbd5e1] bg-[#f1f5f9] opacity-75'
                  }`}
                >
                  <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border-2 border-[#14324a] bg-white text-2xl">
                    {ok ? b.icon : '🔒'}
                  </div>
                  <div>
                    <div className="font-extrabold text-[#14324a]">
                      {b.name} · <span className="text-xs text-[#1463a8]">Ngày {b.day}</span>
                    </div>
                    <p className="text-xs font-bold text-[#475569]">{b.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

// === 5. PHONE CALL BANNER (DAY 2) ===
export const PhoneCallBanner: React.FC<{
  stoppedSafe: boolean;
  onAnswer: () => void;
}> = ({ stoppedSafe, onAnswer }) => {
  return (
    <div className="fixed top-[72px] left-1/2 z-32 w-[min(92vw,470px)] -translate-x-1/2 rounded-2xl border-[3px] border-[#14324a] bg-[#fff8d6] px-4 py-2.5 shadow-[0_6px_0_rgba(20,50,74,0.35)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-display text-base font-bold text-[#b45309]">
            📞 Mẹ đang gọi cho An!
          </div>
          <div className="text-xs font-extrabold text-[#14324a]">
            Tấp vào lề đường &amp; dừng hẳn xe ({stoppedSafe ? '✅ An toàn rồi!' : '❌ Đang di chuyển / trên đường'})
          </div>
        </div>
        <button
          type="button"
          onClick={onAnswer}
          className={`font-display cursor-pointer rounded-xl border-2 border-[#14324a] px-4 py-2 text-sm font-bold whitespace-nowrap shadow-[0_2px_0_#14324a] ${
            stoppedSafe ? 'bg-[#2a9d8f] text-white' : 'bg-[#fca5a5] text-[#7f1d1d]'
          }`}
        >
          📞 Nghe máy (E)
        </button>
      </div>
    </div>
  );
};

// === 6. DAY SUMMARY + END-OF-DAY 2 REVIEW QUESTIONS ===
interface DaySummaryModalProps {
  summary: DaySummaryData;
  onAnswerBonus: (delta: number) => void;
  onNextDay: (day: DayId) => void;
  onReplay: () => void;
  onHome: () => void;
}

export const DaySummaryModal: React.FC<DaySummaryModalProps> = ({
  summary,
  onAnswerBonus,
  onNextDay,
  onReplay,
  onHome,
}) => {
  const questions = DAY_REVIEW_QUESTIONS[summary.day] ?? [];
  const [qIdx, setQIdx] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [reviewDone, setReviewDone] = useState(questions.length === 0);
  const [bonusEarned, setBonusEarned] = useState(0);

  const curQ = questions[qIdx];

  const handlePick = (optIdx: number) => {
    if (chosen !== null || !curQ) return;
    setChosen(optIdx);
    if (optIdx === curQ.a) {
      setBonusEarned((b) => b + 25);
      onAnswerBonus(25);
    }
  };

  const handleNextQuestion = () => {
    if (qIdx + 1 < questions.length) {
      setQIdx((i) => i + 1);
      setChosen(null);
    } else {
      setReviewDone(true);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#14324a]/55 p-3.5"
    >
      <div className="max-h-[calc(100dvh-28px)] w-full max-w-[600px] overflow-y-auto rounded-[24px] border-4 border-[#14324a] bg-white p-5 text-center shadow-[0_12px_0_rgba(20,50,74,0.35)] sm:p-6">
        {!reviewDone && curQ ? (
          <>
            <h2 className="font-display text-2xl font-bold text-[#1463a8]">
              🎓 Ôn lại cuối {summary.dayTitle.split('·')[0].trim()}
            </h2>
            <p className="mt-1 text-sm font-extrabold text-[#475569]">
              Câu {qIdx + 1}/{questions.length} · Trả lời đúng +25 Điểm An Toàn
            </p>
            <div className="my-3 rounded-2xl border-2 border-[#cbd5e1] bg-[#f8fafc] p-3 text-left text-[17px] font-black text-[#14324a]">
              {curQ.q}
            </div>
            <div className="space-y-2">
              {curQ.opts.map((opt, idx) => {
                const locked = chosen !== null;
                const correct = idx === curQ.a;
                const wrongChosen = locked && chosen === idx && !correct;
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={locked}
                    onClick={() => handlePick(idx)}
                    className={`block w-full cursor-pointer rounded-2xl border-[3px] px-4 py-3 text-left text-[15px] font-extrabold ${
                      locked && correct
                        ? 'border-[#15803d] bg-[#dcfce7] text-[#14532d]'
                        : wrongChosen
                          ? 'border-[#dc2626] bg-[#fee2e2] text-[#7f1d1d]'
                          : 'border-[#14324a] bg-[#eef7ff] text-[#14324a] hover:bg-[#dbeafe]'
                    }`}
                  >
                    {['A. ', 'B. ', 'C. '][idx]}
                    {opt}
                  </button>
                );
              })}
            </div>
            {chosen !== null && (
              <div className="mt-3 space-y-3">
                <p className="rounded-xl bg-[#fff8d6] p-2.5 text-sm font-extrabold text-[#14324a]">
                  {chosen === curQ.a ? `✅ ${curQ.why}` : `💡 ${curQ.why}`}
                </p>
                <button
                  type="button"
                  onClick={handleNextQuestion}
                  className="font-display min-h-[48px] cursor-pointer rounded-2xl border-[3px] border-[#14324a] bg-[#2a9d8f] px-6 py-2.5 text-base font-bold text-white shadow-[0_4px_0_#14324a]"
                >
                  {qIdx + 1 < questions.length ? 'Câu tiếp theo ➜' : 'Xem Nhật ký cuối ngày 🎉'}
                </button>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="rounded-2xl border-[3px] border-dashed border-[#eab308] bg-[#fffdf2] p-4">
              <h2 className="font-display text-2xl font-bold text-[#1463a8]">
                🎉 Hoàn thành {summary.dayTitle}!
              </h2>
              <div className="my-1 text-5xl tracking-widest text-[#f5a300]">
                {[0, 1, 2].map((i) => (
                  <span key={i} className={i < summary.stars ? '' : 'text-[#d4d4d8]'}>
                    ★
                  </span>
                ))}
              </div>
              <p className="mt-2 text-sm font-extrabold text-[#14324a]">
                ⭐ Điểm An Toàn ngày này: <b>+{summary.safetyPointsEarned + bonusEarned}</b> · 🪙 Xu kiếm được:{' '}
                <b>+{summary.coinsEarned}</b>
              </p>
              <p className="mt-1 text-xs font-extrabold text-[#475569]">
                Nhiệm vụ phụ: {summary.completedSideQuests}/{summary.totalSideQuests} · Lỗi va chạm/vội vàng:{' '}
                {summary.mistakes}
              </p>
            </div>

            <div className="mt-3 rounded-2xl border-2 border-[#14324a] bg-[#eef7ff] p-3 text-left text-sm font-extrabold text-[#14324a]">
              👩 <b>Lời nhắn của Mẹ:</b> “{summary.momMessage}”
            </div>

            {(summary.newBadges.length > 0 || summary.newSigns.length > 0) && (
              <div className="mt-3 flex flex-wrap justify-center gap-2 text-xs font-extrabold">
                {summary.newBadges.map((bid) => {
                  const b = BADGE_DEFS.find((x) => x.id === bid);
                  return b ? (
                    <span
                      key={bid}
                      className="rounded-xl border-2 border-[#14324a] bg-[#fef3c7] px-3 py-1"
                    >
                      {b.icon} Huy hiệu mới: {b.name}
                    </span>
                  ) : null;
                })}
                {summary.newSigns.map((sid) => {
                  const s = TRAFFIC_SIGNS.find((x) => x.id === sid);
                  return s ? (
                    <span
                      key={sid}
                      className="rounded-xl border-2 border-[#14324a] bg-[#dcfce7] px-3 py-1"
                    >
                      📖 Biển mới: {s.name}
                    </span>
                  ) : null;
                })}
              </div>
            )}

            {summary.ending && (
              <div
                className={`mt-3 rounded-2xl border-[3px] p-4 text-left ${
                  summary.ending.tier === 'ambassador'
                    ? 'border-[#ca8a04] bg-[#fef9c3]'
                    : summary.ending.tier === 'careful_friend'
                      ? 'border-[#0284c7] bg-[#e0f2fe]'
                      : 'border-[#d97706] bg-[#ffedd5]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border-2 border-[#14324a] bg-white text-3xl">
                    {summary.ending.badgeEmoji}
                  </div>
                  <div>
                    <div className="font-display text-xl font-bold text-[#14324a]">
                      {summary.ending.title}
                    </div>
                    <div className="text-xs font-extrabold text-[#1463a8]">
                      {summary.ending.subtitle}
                    </div>
                  </div>
                </div>
                <p className="mt-2.5 text-sm leading-relaxed font-bold text-[#14324a]">
                  {summary.ending.message}
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs font-extrabold sm:grid-cols-4">
                  <div className="rounded-xl border-2 border-[#14324a]/30 bg-white px-2.5 py-1.5 text-center">
                    <div className="text-[#475569]">Lựa chọn an toàn</div>
                    <div className="text-base text-[#15803d]">{summary.ending.safeRatioPct}%</div>
                  </div>
                  <div className="rounded-xl border-2 border-[#14324a]/30 bg-white px-2.5 py-1.5 text-center">
                    <div className="text-[#475569]">Tổng Điểm AT</div>
                    <div className="text-base text-[#1463a8]">{summary.ending.totalSafetyPoints}</div>
                  </div>
                  <div className="rounded-xl border-2 border-[#14324a]/30 bg-white px-2.5 py-1.5 text-center">
                    <div className="text-[#475569]">Huy hiệu</div>
                    <div className="text-base text-[#b45309]">
                      {summary.ending.unlockedBadgesCount}/{BADGE_DEFS.length}
                    </div>
                  </div>
                  <div className="rounded-xl border-2 border-[#14324a]/30 bg-white px-2.5 py-1.5 text-center">
                    <div className="text-[#475569]">Biển báo</div>
                    <div className="text-base text-[#0f766e]">
                      {summary.ending.unlockedSignsCount}/{TRAFFIC_SIGNS.length}
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {summary.day < 7 && (() => {
                const nextDay = (summary.day + 1) as DayId;
                const nextMeta = STORY_DAYS.find((d) => d.day === nextDay);
                const shortTitle = nextMeta?.title.split('·')[1]?.trim() ?? '';
                return (
                  <button
                    type="button"
                    onClick={() => onNextDay(nextDay)}
                    className="font-display min-h-[50px] cursor-pointer rounded-2xl border-[3px] border-[#14324a] bg-[#1463a8] px-5 py-2.5 text-lg font-bold whitespace-nowrap text-white shadow-[0_4px_0_#14324a]"
                  >
                    Sang Ngày {nextDay}{shortTitle ? `: ${shortTitle}` : ''} ➜
                  </button>
                );
              })()}
              <button
                type="button"
                onClick={onReplay}
                className="font-display min-h-[50px] cursor-pointer rounded-2xl border-[3px] border-[#14324a] bg-[#2a9d8f] px-5 py-2.5 text-lg font-bold whitespace-nowrap text-white shadow-[0_4px_0_#14324a]"
              >
                ↺ Chơi lại ngày này
              </button>
              <button
                type="button"
                onClick={onHome}
                className="font-display min-h-[50px] cursor-pointer rounded-2xl border-[3px] border-[#14324a] bg-[#64748b] px-5 py-2.5 text-lg font-bold whitespace-nowrap text-white shadow-[0_4px_0_#14324a]"
              >
                🏠 Màn hình chính
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
