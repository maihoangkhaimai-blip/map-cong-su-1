import React, { useEffect, useRef, useState } from 'react';
import { StoryMiniGameResult } from '../game/engine';
import { MiniGameId } from '../game/storyTypes';
import { BakeryWorkbench3D } from './BakeryWorkbench3D';
import { ChessMiniGame } from './ChessMiniGame';

interface StoryMiniGamesProps {
  gameId: MiniGameId;
  onComplete: (result: StoryMiniGameResult) => void;
  onClose: () => void;
}

export const StoryMiniGames: React.FC<StoryMiniGamesProps> = ({ gameId, onComplete, onClose }) => {
  const wideModal = gameId === 'day2_bakery' || gameId === 'day4_ball_safety';
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#14324a]/65 p-3 sm:p-4"
    >
      <div
        className={`max-h-[calc(100dvh-24px)] w-full ${
          wideModal ? 'max-w-[780px]' : 'max-w-[600px]'
        } overflow-y-auto rounded-[24px] border-4 border-[#14324a] bg-white p-4 shadow-[0_12px_0_rgba(20,50,74,0.35)] sm:p-6`}
      >
        {gameId === 'day1_crosswalk' && (
          <CrosswalkMiniGame onComplete={onComplete} onClose={onClose} />
        )}
        {gameId === 'day1_traffic_light' && (
          <TrafficLightMiniGame onComplete={onComplete} onClose={onClose} />
        )}
        {gameId === 'day2_bakery' && <BakeryMiniGame onComplete={onComplete} onClose={onClose} />}
        {gameId === 'day2_meat_market' && (
          <MeatMarketMiniGame onComplete={onComplete} onClose={onClose} />
        )}
        {gameId === 'day2_basket_pack' && (
          <BasketPackMiniGame onComplete={onComplete} onClose={onClose} />
        )}
        {(gameId === 'day2_evening_ride' || gameId === 'day2_phone_stop') && (
          <EveningRideMiniGame onComplete={onComplete} onClose={onClose} />
        )}
        {gameId === 'day3_bike_check' && (
          <BikeCheckMiniGame onComplete={onComplete} onClose={onClose} />
        )}
        {gameId === 'day3_turn_signal' && (
          <TurnSignalMiniGame onComplete={onComplete} onClose={onClose} />
        )}
        {gameId === 'day3_bookstore_match' && (
          <BookstoreMatchMiniGame onComplete={onComplete} onClose={onClose} />
        )}
        {gameId === 'day4_helmet_fit' && (
          <HelmetFitMiniGame onComplete={onComplete} onClose={onClose} />
        )}
        {gameId === 'day4_ball_safety' && (
          <ChessMiniGame onComplete={onComplete} onClose={onClose} />
        )}
        {gameId === 'day5_bus_boarding' && (
          <BusBoardingMiniGame onComplete={onComplete} onClose={onClose} />
        )}
        {gameId === 'day5_bus_blind_spot' && (
          <BusBlindSpotMiniGame onComplete={onComplete} onClose={onClose} />
        )}
        {gameId === 'day6_rain_prep' && (
          <RainPrepMiniGame onComplete={onComplete} onClose={onClose} />
        )}
        {gameId === 'day6_rain_escort' && (
          <RainEscortMiniGame onComplete={onComplete} onClose={onClose} />
        )}
        {gameId === 'day7_than_toc_debate' && (
          <ThanTocDebateMiniGame onComplete={onComplete} onClose={onClose} />
        )}
      </div>
    </div>
  );
};

// === 1. DAY 1: CROSSWALK LOOK LEFT-RIGHT-LEFT ===
interface SimCar {
  id: number;
  lane: 0 | 1;
  x: number;
  speed: number;
  color: string;
}

const CrosswalkMiniGame: React.FC<{
  onComplete: (res: StoryMiniGameResult) => void;
  onClose: () => void;
}> = ({ onComplete, onClose }) => {
  const [lookStep, setLookStep] = useState<0 | 1 | 2 | 3>(0); // 0->L->1->R->2->L->3
  const [cars, setCars] = useState<SimCar[]>([
    { id: 1, lane: 0, x: 10, speed: 34, color: '#ef4444' },
    { id: 2, lane: 0, x: 64, speed: 34, color: '#3b82f6' },
    { id: 3, lane: 1, x: 88, speed: -32, color: '#f59e0b' },
    { id: 4, lane: 1, x: 34, speed: -32, color: '#10b981' },
  ]);
  const [crossingY, setCrossingY] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<string>('Nhìn 👈 TRÁI → 👉 PHẢI → 👈 TRÁI trước khi qua vạch trắng!');
  const [mistakes, setMistakes] = useState(0);
  const [done, setDone] = useState(false);

  const carsRef = useRef(cars);
  carsRef.current = cars;
  const crossingRef = useRef(crossingY);
  crossingRef.current = crossingY;

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setCars((prev) =>
        prev.map((c) => {
          let nx = c.x + c.speed * dt;
          if (c.speed > 0 && nx > 112) nx = -18;
          if (c.speed < 0 && nx < -18) nx = 112;
          return { ...c, x: nx };
        }),
      );
      if (crossingRef.current !== null) {
        const nextY = crossingRef.current - dt * 55;
        const inZone = carsRef.current.some((c) => c.x > 34 && c.x < 66);
        if (nextY < 68 && nextY > 22 && inZone) {
          setCrossingY(null);
          setMistakes((m) => m + 1);
          setLookStep(0);
          setFeedback('⚠️ Suýt va chạm xe đang chạy qua vạch! Hãy đợi khoảng trống thật an toàn rồi nhìn lại nhé.');
        } else if (nextY <= 8) {
          setCrossingY(8);
          setDone(true);
          setFeedback('🎉 Tuyệt vời! An đã quan sát 3 hướng và qua vạch kẻ trắng an toàn!');
          return;
        } else {
          setCrossingY(nextY);
        }
      }
      raf = window.requestAnimationFrame(loop);
    };
    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const handleLook = (dir: 'left' | 'right') => {
    if (done || crossingY !== null) return;
    if (lookStep === 0 && dir === 'left') {
      setLookStep(1);
      setFeedback('Đã nhìn 👈 TRÁI! Giờ hãy nhìn 👉 PHẢI.');
    } else if (lookStep === 1 && dir === 'right') {
      setLookStep(2);
      setFeedback('Đã nhìn 👉 PHẢI! Nhìn 👈 TRÁI lần nữa cho chắc nhé.');
    } else if (lookStep === 2 && dir === 'left') {
      setLookStep(3);
      setFeedback('✅ Đủ 3 bước! Chờ cả 2 làn vắng xe ở giữa rồi bấm QUA ĐƯỜNG!');
    } else {
      setFeedback('Thực hiện đúng thứ tự: 👈 TRÁI → 👉 PHẢI → 👈 TRÁI nhé!');
    }
  };

  const handleCross = () => {
    if (done || crossingY !== null) return;
    if (lookStep < 3) {
      setMistakes((m) => m + 1);
      setFeedback('⚠️ Chưa nhìn đủ Trái – Phải – Trái! Không bước xuống đường khi chưa quan sát!');
      return;
    }
    const danger = cars.some((c) => c.x > 26 && c.x < 74);
    if (danger) {
      setMistakes((m) => m + 1);
      setFeedback('⚠️ Xe đang ở gần vạch trắng! Chờ thêm một nhịp cho xe chạy qua hẳn đã.');
      return;
    }
    setCrossingY(90);
    setFeedback('🚶 Đang đi qua vạch kẻ trắng…');
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="font-display text-xl font-bold text-[#1463a8]">
          🦓 Thực hành Qua đường cùng Cô Lan
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded-xl border-2 border-[#14324a] bg-[#eef7ff] px-3 py-1 text-sm font-extrabold"
        >
          Đóng
        </button>
      </div>
      <p className="mb-3 text-sm font-bold text-[#14324a]">
        Bước {Math.min(3, lookStep)}/3 quan sát · Lỗi: {mistakes}
      </p>

      {/* Mini 2D Street */}
      <div className="relative h-48 w-full overflow-hidden rounded-2xl border-[3px] border-[#14324a] bg-[#3d4450]">
        {/* Top & Bottom Sidewalks */}
        <div className="absolute top-0 right-0 left-0 h-7 border-b-2 border-[#94a3b8] bg-[#e2e8f0] px-2 text-center text-xs leading-7 font-extrabold text-[#14324a]">
          🏫 Bên đường tới Trường
        </div>
        <div className="absolute right-0 bottom-0 left-0 h-7 border-t-2 border-[#94a3b8] bg-[#e2e8f0] px-2 text-center text-xs leading-7 font-extrabold text-[#14324a]">
          🚶 Vỉa hè xuất phát
        </div>
        {/* Center dashed divider */}
        <div className="absolute top-1/2 right-0 left-0 border-t-2 border-dashed border-[#fde047]" />
        {/* Zebra Crosswalk */}
        <div className="absolute top-7 bottom-7 left-[42%] flex w-[16%] flex-col justify-around py-1">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-3.5 w-full rounded-sm bg-white/95" />
          ))}
        </div>
        {/* Moving Cars */}
        {cars.map((c) => (
          <div
            key={c.id}
            style={{
              left: `${c.x}%`,
              top: c.lane === 0 ? '26%' : '58%',
              backgroundColor: c.color,
            }}
            className="absolute h-7 w-12 -translate-x-1/2 rounded-lg border-2 border-white shadow-sm flex items-center justify-center text-xs font-black text-white"
          >
            {c.speed > 0 ? '🚗▶' : '◀🚙'}
          </div>
        ))}
        {/* Player An */}
        <div
          style={{ top: `${crossingY ?? 86}%` }}
          className="absolute left-1/2 grid h-8 w-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-[#14324a] bg-[#ffb703] text-base font-black shadow"
        >
          🧒
        </div>
      </div>

      <div className="mt-3 rounded-xl border-2 border-[#14324a] bg-[#fff8d6] p-2.5 text-center text-sm font-extrabold text-[#14324a]">
        {feedback}
      </div>

      {!done ? (
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={() => handleLook('left')}
            className={`font-display min-h-[48px] cursor-pointer rounded-xl border-[3px] border-[#14324a] px-4 py-2 text-base font-bold whitespace-nowrap shadow-[0_3px_0_#14324a] ${
              lookStep === 0 || lookStep === 2 ? 'bg-[#ffb703]' : 'bg-[#eef7ff]'
            }`}
          >
            👈 Nhìn TRÁI
          </button>
          <button
            type="button"
            onClick={() => handleLook('right')}
            className={`font-display min-h-[48px] cursor-pointer rounded-xl border-[3px] border-[#14324a] px-4 py-2 text-base font-bold whitespace-nowrap shadow-[0_3px_0_#14324a] ${
              lookStep === 1 ? 'bg-[#ffb703]' : 'bg-[#eef7ff]'
            }`}
          >
            👉 Nhìn PHẢI
          </button>
          <button
            type="button"
            onClick={handleCross}
            className={`font-display min-h-[48px] cursor-pointer rounded-xl border-[3px] border-[#14324a] px-5 py-2 text-base font-bold whitespace-nowrap shadow-[0_3px_0_#14324a] ${
              lookStep === 3 ? 'bg-[#2a9d8f] text-white' : 'bg-[#e2e8f0] text-[#475569]'
            }`}
          >
            🚶 Qua đường ngay!
          </button>
        </div>
      ) : (
        <div className="mt-3 text-center">
          <button
            type="button"
            onClick={() =>
              onComplete({
                passed: true,
                score: Math.max(30, 60 - mistakes * 10),
                safetyDelta: Math.max(30, 60 - mistakes * 10),
                coins: 15,
                summary: 'Quan sát Trái–Phải–Trái và qua vạch trắng an toàn',
              })
            }
            className="font-display min-h-[50px] cursor-pointer rounded-2xl border-[3px] border-[#14324a] bg-[#2a9d8f] px-6 py-2.5 text-lg font-bold text-white shadow-[0_4px_0_#14324a]"
          >
            Nhận +60 Điểm An Toàn &amp; +15 Xu 🎉
          </button>
        </div>
      )}
    </div>
  );
};

// === 2. DAY 1: TRAFFIC LIGHT PATIENCE ===
const TrafficLightMiniGame: React.FC<{
  onComplete: (res: StoryMiniGameResult) => void;
  onClose: () => void;
}> = ({ onComplete, onClose }) => {
  const [phase, setPhase] = useState<'red' | 'yellow' | 'green'>('red');
  const [secLeft, setSecLeft] = useState(3);
  const [round, setRound] = useState(1);
  const [mistakes, setMistakes] = useState(0);
  const [msg, setMsg] = useState('Thần Tốc đang rủ vượt đèn! Chỉ bấm BƯỚC QUA khi đèn chuyển XANH (đèn vàng phải dừng chờ).');

  useEffect(() => {
    const id = window.setInterval(() => {
      setSecLeft((s) => {
        if (s > 1) return s - 1;
        if (phase === 'red') {
          setPhase('green');
          return 4;
        }
        if (phase === 'green') {
          setPhase('yellow');
          return 2;
        }
        setPhase('red');
        return 3;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  const handleStep = () => {
    if (phase === 'red') {
      setMistakes((m) => m + 1);
      setMsg('🚨 Đèn ĐỎ đang bật! Suýt bị xe rẽ va trúng — kiên nhẫn chờ đèn XANH nhé!');
      return;
    }
    if (phase === 'yellow') {
      setMistakes((m) => m + 1);
      setMsg('🟡 Đèn VÀNG sắp chuyển ĐỎ! Phải dừng lại trước vạch, không được cố chạy qua!');
      return;
    }
    if (round >= 3) {
      setRound(4);
      setMsg('🎉 Hoàn hảo! Cả 3 lượt An đều tuân thủ đúng đèn tín hiệu Xanh – Vàng – Đỏ!');
    } else {
      setRound((r) => r + 1);
      setPhase('red');
      setSecLeft(3);
      setMsg(`✅ Chuẩn xác lượt ${round}/3! Chờ đợt đèn xanh tiếp theo nhé.`);
    }
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-display text-xl font-bold text-[#1463a8]">
          🚦 Thử thách Đèn tín hiệu (Lượt {Math.min(3, round)}/3)
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded-xl border-2 border-[#14324a] bg-[#eef7ff] px-3 py-1 text-sm font-extrabold"
        >
          Đóng
        </button>
      </div>

      <div className="my-3 flex flex-col items-center gap-3 rounded-2xl border-[3px] border-[#14324a] bg-[#f8fafc] p-4 sm:flex-row sm:justify-around">
        <div className="flex flex-col items-center gap-2 rounded-2xl border-4 border-[#14324a] bg-[#1e293b] p-3">
          <div
            className={`grid h-13 w-13 place-items-center rounded-full border-2 border-black text-2xl ${
              phase === 'red' ? 'bg-[#ef4444] shadow-[0_0_18px_#ef4444]' : 'bg-[#451a1a] opacity-40'
            }`}
          >
            🧍
          </div>
          <div
            className={`grid h-13 w-13 place-items-center rounded-full border-2 border-black text-2xl ${
              phase === 'yellow' ? 'bg-[#facc15] shadow-[0_0_18px_#facc15]' : 'bg-[#42360c] opacity-40'
            }`}
          >
            ✋
          </div>
          <div
            className={`grid h-13 w-13 place-items-center rounded-full border-2 border-black text-2xl ${
              phase === 'green' ? 'bg-[#22c55e] shadow-[0_0_18px_#22c55e]' : 'bg-[#14331e] opacity-40'
            }`}
          >
            🚶
          </div>
          <span className="font-mono text-sm font-black text-white">{secLeft}s</span>
        </div>

        <div className="max-w-[300px] space-y-2 text-center sm:text-left">
          <div className="rounded-xl border-2 border-[#dc2626] bg-[#fee2e2] p-2.5 text-sm font-extrabold text-[#991b1b]">
            ⚡ Thần Tốc: “
            {phase === 'red'
              ? 'Đường đang thoáng kìa, vượt lẹ đi!'
              : phase === 'yellow'
                ? 'Đèn vàng còn kịp chạy à nha!'
                : 'À đèn xanh rồi à…'}
            ”
          </div>
          <div className="rounded-xl border-2 border-[#14324a] bg-[#fff8d6] p-2.5 text-sm font-extrabold text-[#14324a]">
            {msg}
          </div>
        </div>
      </div>

      {round <= 3 ? (
        <div className="flex justify-center gap-3">
          <button
            type="button"
            onClick={handleStep}
            className={`font-display min-h-[52px] cursor-pointer rounded-2xl border-[3px] border-[#14324a] px-6 py-2.5 text-lg font-bold shadow-[0_4px_0_#14324a] ${
              phase === 'green' ? 'bg-[#2a9d8f] text-white' : 'bg-[#ffb703] text-[#14324a]'
            }`}
          >
            🚶 Bước qua đường ngay!
          </button>
        </div>
      ) : (
        <div className="text-center">
          <button
            type="button"
            onClick={() =>
              onComplete({
                passed: true,
                score: Math.max(35, 60 - mistakes * 10),
                safetyDelta: Math.max(35, 60 - mistakes * 10),
                coins: 15,
                summary: 'Hoàn thành 3 lượt chờ đèn tín hiệu Xanh – Vàng – Đỏ an toàn',
              })
            }
            className="font-display min-h-[50px] cursor-pointer rounded-2xl border-[3px] border-[#14324a] bg-[#2a9d8f] px-6 py-2.5 text-lg font-bold text-white shadow-[0_4px_0_#14324a]"
          >
            Hoàn thành +60 Điểm An Toàn 🎉
          </button>
        </div>
      )}
    </div>
  );
};

// === 3. DAY 2: BAKERY (3D WORKBENCH + MEMORIZE + ASSEMBLE + CHANGE) ===
const TOPPING_ITEMS = [
  { id: 'Pate', icon: '🥫', label: 'Pate' },
  { id: 'Chả lụa', icon: '🍖', label: 'Chả lụa' },
  { id: 'Dưa leo', icon: '🥒', label: 'Dưa leo' },
  { id: 'Trứng ốp', icon: '🍳', label: 'Trứng ốp' },
  { id: 'Ớt cay', icon: '🌶️', label: 'Ớt cay' },
];
const ORDER_TARGET = ['Chả lụa', 'Dưa leo', 'Pate'];

const BakeryMiniGame: React.FC<{
  onComplete: (res: StoryMiniGameResult) => void;
  onClose: () => void;
}> = ({ onComplete, onClose }) => {
  const [step, setStep] = useState<'memorize' | 'build' | 'pay' | 'done'>('memorize');
  const [loafNum, setLoafNum] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [msg, setMsg] = useState('Ghi nhớ đơn bánh mì mẹ dặn trong 4 giây nhé!');
  const [mistakes, setMistakes] = useState(0);

  useEffect(() => {
    if (step !== 'memorize') return;
    const t = window.setTimeout(() => {
      setStep('build');
      setMsg('Chạm khay đồ ăn trên bàn 3D hoặc bấm nút để kẹp đúng 3 nhân vào ổ #1!');
    }, 4000);
    return () => window.clearTimeout(t);
  }, [step]);

  const toggleTopping = (name: string) => {
    setSelected((prev) =>
      prev.includes(name) ? prev.filter((x) => x !== name) : prev.length < 3 ? [...prev, name] : prev,
    );
  };

  const confirmLoaf = () => {
    const ok =
      selected.length === 3 && ORDER_TARGET.every((item) => selected.includes(item));
    if (!ok) {
      setMistakes((m) => m + 1);
      setMsg('⚠️ Chưa đúng nhân mẹ dặn rồi! Nhớ lại: Chả lụa + Dưa leo + Pate.');
      return;
    }
    if (loafNum === 1) {
      setLoafNum(2);
      setSelected([]);
      setMsg('✅ Đã gói xong ổ #1 cho vào giỏ! Tiếp tục kẹp nhân cho ổ #2 nhé.');
    } else {
      setStep('pay');
      setMsg('2 ổ bánh mì giá 36.000đ. An đưa Cô Ba tờ 50.000đ — tiền thối đúng là bao nhiêu?');
    }
  };

  const pickChange = (val: number) => {
    if (val === 14000) {
      setStep('done');
      setMsg('🎉 Chính xác 14.000đ! Cô Ba khen An làm bánh khéo tay và tính nhẩm nhanh!');
    } else {
      setMistakes((m) => m + 1);
      setMsg('💡 Tính lại nhẹ nhàng nào: 50.000đ − 36.000đ = ?');
    }
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="font-display text-xl font-bold text-[#be123c]">🥖 Bàn làm bánh mì Cô Ba 3D</h3>
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded-xl border-2 border-[#14324a] bg-[#eef7ff] px-3 py-1 text-sm font-extrabold"
        >
          Đóng
        </button>
      </div>

      <div className="mb-2.5 rounded-xl border-2 border-[#14324a] bg-[#fff8d6] p-2.5 text-center text-sm font-extrabold text-[#14324a]">
        {msg}
      </div>

      <BakeryWorkbench3D
        step={step}
        loafNum={loafNum}
        selected={selected}
        mistakes={mistakes}
        onToggleTopping={toggleTopping}
      />

      {step === 'memorize' && (
        <div className="mt-3 rounded-2xl border-[3px] border-[#14324a] bg-[#fff1f2] p-3.5 text-center">
          <p className="text-sm font-extrabold text-[#9f1239]">📝 Đơn mẹ dặn (2 ổ giống nhau):</p>
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            {ORDER_TARGET.map((t) => (
              <span
                key={t}
                className="rounded-xl border-2 border-[#14324a] bg-white px-3 py-1.5 text-base font-black text-[#14324a]"
              >
                ✅ {t}
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              setStep('build');
              setMsg('Chạm khay đồ ăn trên bàn 3D hoặc bấm nút để kẹp đúng 3 nhân vào ổ #1!');
            }}
            className="font-display mt-3 cursor-pointer rounded-xl border-2 border-[#14324a] bg-[#ffb703] px-4 py-2 text-sm font-bold text-[#14324a]"
          >
            Em nhớ rồi, bắt đầu làm bánh!
          </button>
        </div>
      )}

      {step === 'build' && (
        <div className="mt-3 space-y-2.5">
          <div className="flex items-center justify-between text-sm font-extrabold text-[#14324a]">
            <span>🥖 Đang kẹp ổ #{loafNum}/2</span>
            <span>Đã chọn {selected.length}/3 nhân</span>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {TOPPING_ITEMS.map((item) => {
              const active = selected.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleTopping(item.id)}
                  className={`cursor-pointer rounded-xl border-[3px] border-[#14324a] px-3.5 py-2 text-sm font-extrabold whitespace-nowrap transition-transform active:translate-y-0.5 ${
                    active ? 'bg-[#2a9d8f] text-white' : 'bg-[#eef7ff] text-[#14324a]'
                  }`}
                >
                  {active ? '✓ ' : `${item.icon} `}
                  {item.label}
                </button>
              );
            })}
          </div>
          <div className="pt-1 text-center">
            <button
              type="button"
              onClick={confirmLoaf}
              className="font-display cursor-pointer rounded-2xl border-[3px] border-[#14324a] bg-[#ffb703] px-6 py-2.5 text-lg font-bold text-[#14324a] shadow-[0_3px_0_#14324a]"
            >
              Gói ổ bánh mì #{loafNum} 🥖
            </button>
          </div>
        </div>
      )}

      {step === 'pay' && (
        <div className="mt-3 space-y-3 text-center">
          <div className="text-base font-extrabold text-[#14324a]">
            Tổng tiền: <span className="text-[#be123c]">36.000đ</span> · Đưa Cô Ba:{' '}
            <span className="text-[#1463a8]">50.000đ</span>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            {[12000, 14000, 16000].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => pickChange(v)}
                className="font-display cursor-pointer rounded-2xl border-[3px] border-[#14324a] bg-[#eef7ff] px-5 py-3 text-lg font-bold text-[#14324a] hover:bg-[#dbeafe]"
              >
                {v.toLocaleString('vi-VN')}đ
              </button>
            ))}
          </div>
        </div>
      )}

      {step === 'done' && (
        <div className="mt-3 text-center">
          <button
            type="button"
            onClick={() =>
              onComplete({
                passed: true,
                score: Math.max(30, 50 - mistakes * 5),
                safetyDelta: Math.max(30, 50 - mistakes * 5),
                coins: 20,
                summary: 'Tự tay làm 2 ổ bánh mì trên bàn 3D và kiểm tra đúng tiền thối',
              })
            }
            className="font-display min-h-[50px] cursor-pointer rounded-2xl border-[3px] border-[#14324a] bg-[#2a9d8f] px-6 py-2.5 text-lg font-bold text-white shadow-[0_4px_0_#14324a]"
          >
            Nhận 2 ổ bánh mì &amp; +50 Điểm 🎉
          </button>
        </div>
      )}
    </div>
  );
};

// === 4. DAY 2: MEAT MARKET (INSPECT + WEIGH 500G + PAY) ===
const MeatMarketMiniGame: React.FC<{
  onComplete: (res: StoryMiniGameResult) => void;
  onClose: () => void;
}> = ({ onComplete, onClose }) => {
  const [step, setStep] = useState<'inspect' | 'weigh' | 'pay' | 'done'>('inspect');
  const [weight, setWeight] = useState(0);
  const [msg, setMsg] = useState('Chọn khay thịt hồng tươi CÓ DẤU KIỂM DỊCH màu tím!');
  const [mistakes, setMistakes] = useState(0);

  const pickTray = (fresh: boolean) => {
    if (fresh) {
      setStep('weigh');
      setMsg('✅ Thịt tươi có dấu kiểm dịch! Giờ hãy đặt quả cân để đủ đúng 500g.');
    } else {
      setMistakes((m) => m + 1);
      setMsg('⚠️ Khay này màu nhợt hoặc không có dấu kiểm dịch! Chọn khay hồng tươi có tem tím nhé.');
    }
  };

  const addWeight = (g: number) => {
    const next = weight + g;
    if (next === 500) {
      setWeight(500);
      setStep('pay');
      setMsg('⚖️ Đúng 500g rồi! Giá 65.000đ, An đưa 100.000đ — chọn tiền thối đúng nhé.');
    } else if (next > 500) {
      setMistakes((m) => m + 1);
      setWeight(0);
      setMsg('Quá 500g rồi! Cân được đặt lại về 0g, thử lại nào.');
    } else {
      setWeight(next);
    }
  };

  const pickChange = (val: number) => {
    if (val === 35000) {
      setStep('done');
      setMsg('🎉 Chuẩn 35.000đ! Giờ mang bánh mì và thịt ra xếp gọn vào giỏ xe đạp nhé!');
    } else {
      setMistakes((m) => m + 1);
      setMsg('💡 100.000đ − 65.000đ bằng bao nhiêu nhỉ?');
    }
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-display text-xl font-bold text-[#c2410c]">🥩 Quầy thịt sạch Dì Sáu</h3>
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded-xl border-2 border-[#14324a] bg-[#eef7ff] px-3 py-1 text-sm font-extrabold"
        >
          Đóng
        </button>
      </div>

      <div className="mb-3 rounded-xl border-2 border-[#14324a] bg-[#fff8d6] p-3 text-center text-sm font-extrabold text-[#14324a]">
        {msg}
      </div>

      {step === 'inspect' && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => pickTray(false)}
            className="cursor-pointer rounded-2xl border-[3px] border-[#14324a] bg-[#e2e8f0] p-3 text-center"
          >
            <div className="text-3xl">🥩</div>
            <div className="mt-1 font-extrabold text-[#475569]">Màu nhợt</div>
            <div className="text-xs font-bold text-[#64748b]">Không có dấu</div>
          </button>
          <button
            type="button"
            onClick={() => pickTray(true)}
            className="cursor-pointer rounded-2xl border-[3px] border-[#14324a] bg-[#ffe4e6] p-3 text-center hover:bg-[#fecdd3]"
          >
            <div className="text-3xl">🥩</div>
            <div className="mt-1 font-extrabold text-[#be123c]">Hồng tươi</div>
            <div className="mt-1 inline-block rounded-md bg-[#7e22ce] px-2 py-0.5 text-xs font-black text-white">
              ✓ KIỂM DỊCH
            </div>
          </button>
          <button
            type="button"
            onClick={() => pickTray(false)}
            className="cursor-pointer rounded-2xl border-[3px] border-[#14324a] bg-[#ecfccb] p-3 text-center"
          >
            <div className="text-3xl">🍖</div>
            <div className="mt-1 font-extrabold text-[#4d7c0f]">Hơi tái xanh</div>
            <div className="text-xs font-bold text-[#65a30d]">Không rõ nguồn</div>
          </button>
        </div>
      )}

      {step === 'weigh' && (
        <div className="space-y-3 text-center">
          <div className="font-display text-2xl font-bold text-[#1463a8]">
            Cân hiện tại: {weight}g / 500g
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {[200, 100, 50].map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => addWeight(g)}
                className="font-display cursor-pointer rounded-xl border-[3px] border-[#14324a] bg-[#ffb703] px-4 py-2 text-base font-bold shadow-[0_3px_0_#14324a]"
              >
                + {g}g
              </button>
            ))}
            <button
              type="button"
              onClick={() => setWeight(0)}
              className="cursor-pointer rounded-xl border-2 border-[#14324a] bg-[#eef7ff] px-3 py-2 text-sm font-extrabold"
            >
              Đặt lại 0g
            </button>
          </div>
        </div>
      )}

      {step === 'pay' && (
        <div className="space-y-3 text-center">
          <div className="text-base font-extrabold">
            Hóa đơn: <span className="text-[#c2410c]">65.000đ</span> · Đưa: <span className="text-[#1463a8]">100.000đ</span>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            {[25000, 35000, 45000].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => pickChange(v)}
                className="font-display cursor-pointer rounded-2xl border-[3px] border-[#14324a] bg-[#eef7ff] px-5 py-3 text-lg font-bold"
              >
                {v.toLocaleString('vi-VN')}đ
              </button>
            ))}
          </div>
        </div>
      )}

      {step === 'done' && (
        <div className="text-center">
          <button
            type="button"
            onClick={() =>
              onComplete({
                passed: true,
                score: Math.max(30, 50 - mistakes * 5),
                safetyDelta: Math.max(30, 50 - mistakes * 5),
                coins: 20,
                summary: 'Chọn thịt tươi có dấu kiểm dịch và cân chuẩn 500g',
              })
            }
            className="font-display min-h-[50px] cursor-pointer rounded-2xl border-[3px] border-[#14324a] bg-[#2a9d8f] px-6 py-2.5 text-lg font-bold text-white shadow-[0_4px_0_#14324a]"
          >
            Mang ra xếp giỏ xe đạp ➜
          </button>
        </div>
      )}
    </div>
  );
};

// === 5. DAY 2: BASKET PACKING (BALANCE + CLEAR HEADLIGHT) ===
interface BasketItem {
  id: string;
  label: string;
  grams: number;
}
const BASKET_ITEMS: BasketItem[] = [
  { id: 'bread', label: '🥖 Bánh mì', grams: 300 },
  { id: 'meat', label: '🥩 Thịt sạch', grams: 500 },
  { id: 'veg', label: '🥬 Rau cải', grams: 300 },
  { id: 'water', label: '💧 Bình nước', grams: 500 },
];

type SlotKey = 'L1' | 'L2' | 'HEADLIGHT' | 'R1' | 'R2';

const BasketPackMiniGame: React.FC<{
  onComplete: (res: StoryMiniGameResult) => void;
  onClose: () => void;
}> = ({ onComplete, onClose }) => {
  const [pickedId, setPickedId] = useState<string | null>('bread');
  const [slots, setSlots] = useState<Record<SlotKey, string | null>>({
    L1: null,
    L2: null,
    HEADLIGHT: null,
    R1: null,
    R2: null,
  });
  const [msg, setMsg] = useState('Xếp cả 4 món vào bên TRÁI & PHẢI sao cho cân bằng (800g = 800g) và KHÔNG che Đèn xe!');

  const placedIds = new Set(Object.values(slots).filter(Boolean) as string[]);
  const gramsOf = (id: string | null) => BASKET_ITEMS.find((b) => b.id === id)?.grams ?? 0;
  const leftTotal = gramsOf(slots.L1) + gramsOf(slots.L2);
  const rightTotal = gramsOf(slots.R1) + gramsOf(slots.R2);
  const lightBlocked = slots.HEADLIGHT !== null;
  const allFourPlaced = placedIds.size === 4;
  const isReady = allFourPlaced && leftTotal === rightTotal && !lightBlocked;

  const clickSlot = (key: SlotKey) => {
    if (slots[key]) {
      const removed = slots[key];
      setSlots((prev) => ({ ...prev, [key]: null }));
      setPickedId(removed);
      return;
    }
    if (!pickedId) return;
    if (key === 'HEADLIGHT') {
      setMsg('⚠️ Đừng đặt đồ vào vị trí ĐÈN XE ĐẠP — trời sắp tối, che đèn sẽ rất nguy hiểm!');
    }
    setSlots((prev) => {
      const next = { ...prev };
      (Object.keys(next) as SlotKey[]).forEach((k) => {
        if (next[k] === pickedId) next[k] = null;
      });
      next[key] = pickedId;
      return next;
    });
    const nextUnplaced = BASKET_ITEMS.find((i) => i.id !== pickedId && !placedIds.has(i.id));
    setPickedId(nextUnplaced?.id ?? null);
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-display text-xl font-bold text-[#1463a8]">🧺 Xếp giỏ xe đạp an toàn</h3>
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded-xl border-2 border-[#14324a] bg-[#eef7ff] px-3 py-1 text-sm font-extrabold"
        >
          Đóng
        </button>
      </div>

      <div className="mb-3 rounded-xl border-2 border-[#14324a] bg-[#fff8d6] p-2.5 text-center text-sm font-extrabold text-[#14324a]">
        {msg}
      </div>

      <div className="mb-3 flex flex-wrap justify-center gap-2">
        {BASKET_ITEMS.map((item) => {
          const used = placedIds.has(item.id);
          const active = pickedId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              disabled={used}
              onClick={() => setPickedId(item.id)}
              className={`cursor-pointer rounded-xl border-[3px] px-3 py-2 text-sm font-extrabold ${
                used
                  ? 'border-[#cbd5e1] bg-[#f1f5f9] text-[#94a3b8]'
                  : active
                    ? 'border-[#14324a] bg-[#ffb703] text-[#14324a]'
                    : 'border-[#14324a] bg-[#eef7ff] text-[#14324a]'
              }`}
            >
              {item.label} ({item.grams}g)
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-3 gap-2 rounded-2xl border-[3px] border-[#14324a] bg-[#f8fafc] p-3">
        {(['L1', 'HEADLIGHT', 'R1', 'L2', 'R2'] as SlotKey[]).map((key) => {
          const item = BASKET_ITEMS.find((b) => b.id === slots[key]);
          const isLight = key === 'HEADLIGHT';
          return (
            <button
              key={key}
              type="button"
              onClick={() => clickSlot(key)}
              className={`min-h-[68px] cursor-pointer rounded-xl border-[3px] p-2 text-center text-xs font-extrabold ${
                isLight
                  ? lightBlocked
                    ? 'border-[#dc2626] bg-[#fee2e2] text-[#991b1b]'
                    : 'border-dashed border-[#eab308] bg-[#fef9c3] text-[#854d0e]'
                  : item
                    ? 'border-[#14324a] bg-[#dcfce7] text-[#14324a]'
                    : 'border-dashed border-[#64748b] bg-white text-[#475569]'
              }`}
            >
              <div className="text-[11px] opacity-75">
                {key === 'HEADLIGHT' ? '🔦 TRƯỚC ĐÈN XE' : key.startsWith('L') ? '◀ BÊN TRÁI' : 'BÊN PHẢI ▶'}
              </div>
              <div className="mt-1 text-sm font-black">
                {item ? `${item.label} (${item.grams}g)` : isLight ? 'Để trống cho đèn sáng!' : '+ Đặt đồ vào'}
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm font-extrabold">
        <span>◀ Trái: {leftTotal}g</span>
        <span className={lightBlocked ? 'text-[#dc2626]' : 'text-[#15803d]'}>
          {lightBlocked ? '🔦 Đèn xe đang BỊ CHE!' : '🔦 Đèn xe thông thoáng ✅'}
        </span>
        <span>Phải: {rightTotal}g ▶</span>
      </div>

      <div className="mt-3 text-center">
        <button
          type="button"
          disabled={!isReady}
          onClick={() =>
            onComplete({
              passed: true,
              score: 50,
              safetyDelta: 50,
              coins: 15,
              summary: 'Xếp giỏ xe đạp cân bằng 2 bên và không che đèn',
            })
          }
          className={`font-display min-h-[50px] rounded-2xl border-[3px] border-[#14324a] px-6 py-2.5 text-lg font-bold shadow-[0_4px_0_#14324a] ${
            isReady
              ? 'cursor-pointer bg-[#2a9d8f] text-white'
              : 'cursor-not-allowed bg-[#e2e8f0] text-[#64748b]'
          }`}
        >
          {isReady ? 'Cân bằng hoàn hảo! Lên đường về nhà 🎉' : 'Xếp đều 2 bên & không che đèn'}
        </button>
      </div>
    </div>
  );
};

// === 6. DAY 2: EVENING TWILIGHT CYCLING ===
interface ObstacleItem {
  id: number;
  lane: 0 | 1 | 2;
  y: number;
  kind: 'pothole' | 'puddle';
}

const EveningRideMiniGame: React.FC<{
  onComplete: (res: StoryMiniGameResult) => void;
  onClose: () => void;
}> = ({ onComplete, onClose }) => {
  const [lightOn, setLightOn] = useState(false);
  const [lane, setLane] = useState<0 | 1 | 2>(1);
  const [timeLeft, setTimeLeft] = useState(18);
  const [hearts, setHearts] = useState(3);
  const [obstacles, setObstacles] = useState<ObstacleItem[]>([]);
  const [hazardAlert, setHazardAlert] = useState<{ active: boolean; timer: number }>({
    active: false,
    timer: 0,
  });
  const [msg, setMsg] = useState('Trời chập tối rồi! Bấm BẬT ĐÈN XE trước, né ổ gà (◀/▶) và PHANH khi có cảnh báo!');
  const [finished, setFinished] = useState(false);

  const laneRef = useRef(lane);
  laneRef.current = lane;
  const lightRef = useRef(lightOn);
  lightRef.current = lightOn;
  const alertRef = useRef(hazardAlert);
  alertRef.current = hazardAlert;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') setLane((l) => (l > 0 ? ((l - 1) as 0 | 1 | 2) : l));
      if (e.code === 'ArrowRight' || e.code === 'KeyD') setLane((l) => (l < 2 ? ((l + 1) as 0 | 1 | 2) : l));
      if (e.code === 'Space') {
        e.preventDefault();
        if (alertRef.current.active) {
          setHazardAlert({ active: false, timer: 0 });
          setMsg('✅ Phanh kịp thời trước cửa xe / người đi bộ!');
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (finished) return;
    let raf = 0;
    let last = performance.now();
    let spawnT = 0.8;
    let alertCooldown = 5.5;
    let secAccum = 0;
    let nextId = 1;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      secAccum += dt;
      if (secAccum >= 1) {
        secAccum -= 1;
        setTimeLeft((t) => {
          if (t <= 1) {
            setFinished(true);
            return 0;
          }
          return t - 1;
        });
      }

      spawnT -= dt;
      if (spawnT <= 0) {
        spawnT = 1.15;
        const newLane = Math.floor(Math.random() * 3) as 0 | 1 | 2;
        const kind = Math.random() < 0.5 ? 'pothole' : 'puddle';
        setObstacles((prev) => [...prev, { id: nextId++, lane: newLane, y: -10, kind }]);
      }

      alertCooldown -= dt;
      if (alertCooldown <= 0 && !alertRef.current.active) {
        alertCooldown = 7.5;
        setHazardAlert({ active: true, timer: 2.0 });
        setMsg('🚨 CẢNH BÁO! Có người băng qua / xe mở cửa — BẤM PHANH NGAY!');
      } else if (alertRef.current.active) {
        const nextAlertT = alertRef.current.timer - dt;
        if (nextAlertT <= 0) {
          setHazardAlert({ active: false, timer: 0 });
          setHearts((h) => Math.max(1, h - 1));
          setMsg('⚠️ Phanh hơi trễ rồi! Lần sau thấy cảnh báo hãy nhấn PHANH ngay nhé.');
        } else {
          setHazardAlert({ active: true, timer: nextAlertT });
        }
      }

      setObstacles((prev) => {
        const next: ObstacleItem[] = [];
        for (const o of prev) {
          const ny = o.y + dt * 46;
          if (ny >= 74 && ny <= 88 && o.lane === laneRef.current) {
            setHearts((h) => Math.max(1, h - 1));
            setMsg(
              lightRef.current
                ? '⚠️ Đụng trúng ổ gà / vũng nước! Nhớ đổi làn sớm nhé.'
                : '⚠️ Tối quá không thấy đường! Hãy BẬT ĐÈN XE ĐẠP lên ngay!',
            );
            continue;
          }
          if (ny < 108) next.push({ ...o, y: ny });
        }
        return next;
      });

      raf = window.requestAnimationFrame(loop);
    };

    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, [finished]);

  const handleBrake = () => {
    if (hazardAlert.active) {
      setHazardAlert({ active: false, timer: 0 });
      setMsg('✅ Phanh chuẩn lắm! An giữ khoảng cách an toàn thành công.');
    }
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-display text-xl font-bold text-[#1463a8]">
          🌆 Đạp xe chập tối về nhà · ⏱ {timeLeft}s
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded-xl border-2 border-[#14324a] bg-[#eef7ff] px-3 py-1 text-sm font-extrabold"
        >
          Đóng
        </button>
      </div>

      <div className="mb-2 flex items-center justify-between text-sm font-extrabold">
        <span>Tim an toàn: {'💛'.repeat(hearts)}</span>
        <button
          type="button"
          onClick={() => setLightOn((v) => !v)}
          className={`cursor-pointer rounded-xl border-2 border-[#14324a] px-3 py-1 font-extrabold ${
            lightOn ? 'bg-[#fde047] text-[#14324a]' : 'bg-[#1e293b] text-white'
          }`}
        >
          {lightOn ? '🔦 Đèn xe: ĐANG BẬT' : '🌑 BẬT ĐÈN XE'}
        </button>
      </div>

      <div className="relative h-52 w-full overflow-hidden rounded-2xl border-[3px] border-[#14324a] bg-[#1e293b]">
        {!lightOn && <div className="pointer-events-none absolute inset-0 z-10 bg-black/55" />}
        <div className="absolute inset-0 grid grid-cols-3">
          <div className="border-r border-dashed border-white/35" />
          <div className="border-r border-dashed border-white/35" />
          <div />
        </div>
        {obstacles.map((o) => (
          <div
            key={o.id}
            style={{ left: `${o.lane * 33.33 + 16.66}%`, top: `${o.y}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 text-2xl"
          >
            {o.kind === 'pothole' ? '🕳️' : '💧'}
          </div>
        ))}
        {/* Player Bike */}
        <div
          style={{ left: `${lane * 33.33 + 16.66}%`, top: '80%' }}
          className="absolute z-20 -translate-x-1/2 -translate-y-1/2 text-center"
        >
          {lightOn && (
            <div className="mx-auto -mb-1 h-8 w-8 rounded-t-full bg-[#fef08a]/55" />
          )}
          <div className="text-2xl">🚲</div>
        </div>
        {hazardAlert.active && (
          <div className="absolute inset-x-4 top-4 z-30 rounded-xl border-2 border-white bg-[#dc2626] px-3 py-2 text-center text-sm font-black text-white shadow">
            🚨 CỬA XE MỞ / NGƯỜI QUA ĐƯỜNG — BẤM PHANH NGAY!
          </div>
        )}
      </div>

      <div className="mt-2.5 rounded-xl border-2 border-[#14324a] bg-[#fff8d6] p-2 text-center text-sm font-extrabold">
        {msg}
      </div>

      {!finished ? (
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={() => setLane((l) => (l > 0 ? ((l - 1) as 0 | 1 | 2) : l))}
            className="font-display cursor-pointer rounded-xl border-[3px] border-[#14324a] bg-[#eef7ff] px-5 py-2.5 text-base font-bold"
          >
            ◀ Trái
          </button>
          <button
            type="button"
            onClick={handleBrake}
            className={`font-display cursor-pointer rounded-xl border-[3px] border-[#14324a] px-6 py-2.5 text-base font-bold ${
              hazardAlert.active ? 'bg-[#ef4444] text-white' : 'bg-[#ffb703] text-[#14324a]'
            }`}
          >
            🛑 PHANH (Space)
          </button>
          <button
            type="button"
            onClick={() => setLane((l) => (l < 2 ? ((l + 1) as 0 | 1 | 2) : l))}
            className="font-display cursor-pointer rounded-xl border-[3px] border-[#14324a] bg-[#eef7ff] px-5 py-2.5 text-base font-bold"
          >
            Phải ▶
          </button>
        </div>
      ) : (
        <div className="mt-3 text-center">
          <button
            type="button"
            onClick={() =>
              onComplete({
                passed: true,
                score: (lightOn ? 55 : 35) + hearts * 10,
                safetyDelta: (lightOn ? 55 : 35) + hearts * 10,
                coins: 25,
                summary: 'Bật đèn xe chập tối, né ổ gà và phanh kịp thời về nhà',
              })
            }
            className="font-display min-h-[50px] cursor-pointer rounded-2xl border-[3px] border-[#14324a] bg-[#2a9d8f] px-6 py-2.5 text-lg font-bold text-white shadow-[0_4px_0_#14324a]"
          >
            Về tới cổng Nhà của An! 🎉
          </button>
        </div>
      )}
    </div>
  );
};

// === 7. DAY 3: BÁC TƯ BIKE SAFETY CHECK (5 PARTS) ===
const BIKE_PARTS = [
  { id: 'brake', icon: '🛑', name: 'Phanh trước & sau', fix: 'Siết lại dây phanh ăn khớp', issue: 'Dây phanh hơi chùng!' },
  { id: 'bell', icon: '🔔', name: 'Chuông xe đạp', fix: 'Thử bấm kêu leng keng rõ tiếng', issue: 'Kiểm tra độ vang của chuông' },
  { id: 'tire', icon: '🛞', name: 'Lốp & van xe', fix: 'Bơm căng hơi vừa đủ', issue: 'Lốp sau hơi non hơi!' },
  { id: 'reflector', icon: '🔆', name: 'Đèn & tấm phản quang', fix: 'Lau sạch bụi phản quang sau xe', issue: 'Bị bụi che mờ phản quang' },
  { id: 'saddle', icon: '🪑', name: 'Yên xe & tay lái', fix: 'Chỉnh độ cao vừa chân chạm đất', issue: 'Cân chỉnh khớp siết cổ lái' },
];

const BikeCheckMiniGame: React.FC<{
  onComplete: (res: StoryMiniGameResult) => void;
  onClose: () => void;
}> = ({ onComplete, onClose }) => {
  const [fixed, setFixed] = useState<string[]>([]);
  const [msg, setMsg] = useState('Chạm từng bộ phận để kiểm tra & bảo dưỡng cùng Bác Tư:');
  const done = fixed.length === BIKE_PARTS.length;

  const inspect = (p: (typeof BIKE_PARTS)[number]) => {
    if (fixed.includes(p.id)) return;
    setFixed((prev) => [...prev, p.id]);
    setMsg(`🔧 ${p.name}: ${p.issue} ➜ Đã xử lý: ${p.fix}!`);
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="font-display text-xl font-bold text-[#1463a8]">
          🔧 Kiểm tra 5 bộ phận xe đạp (Ngày 3)
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded-xl border-2 border-[#14324a] bg-[#f1f5f9] px-3 py-1 text-sm font-bold whitespace-nowrap"
        >
          Đóng
        </button>
      </div>
      <p className="mb-3 text-sm font-extrabold text-[#14324a]">
        Đã kiểm tra: {fixed.length}/{BIKE_PARTS.length} bộ phận
      </p>

      <div className="space-y-2">
        {BIKE_PARTS.map((p) => {
          const ok = fixed.includes(p.id);
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => inspect(p)}
              className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border-[3px] px-4 py-3 text-left ${
                ok
                  ? 'border-[#15803d] bg-[#dcfce7] text-[#14532d]'
                  : 'border-[#14324a] bg-[#eef7ff] text-[#14324a] hover:bg-[#dbeafe]'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="text-2xl">{p.icon}</span>
                <div>
                  <div className="font-extrabold">{p.name}</div>
                  <div className="text-xs font-bold text-[#475569]">
                    {ok ? `✅ ${p.fix}` : `⚠️ ${p.issue}`}
                  </div>
                </div>
              </div>
              <span className="rounded-xl border-2 border-[#14324a] bg-white px-3 py-1 text-xs font-black whitespace-nowrap">
                {ok ? 'Đạt ✓' : 'Kiểm tra'}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 rounded-xl border-2 border-[#14324a] bg-[#fff8d6] p-2.5 text-center text-sm font-extrabold">
        {msg}
      </div>

      {done && (
        <div className="mt-3 text-center">
          <button
            type="button"
            onClick={() =>
              onComplete({
                passed: true,
                score: 55,
                safetyDelta: 55,
                coins: 20,
                summary: 'Kiểm tra đủ 5 bộ phận an toàn xe đạp cùng Bác Tư',
              })
            }
            className="font-display min-h-[48px] cursor-pointer rounded-2xl border-[3px] border-[#14324a] bg-[#2a9d8f] px-6 py-2.5 text-base font-bold text-white shadow-[0_4px_0_#14324a]"
          >
            Lên đường tới Nhà Sách! 🚲
          </button>
        </div>
      )}
    </div>
  );
};

// === 8. DAY 3: TURN SIGNAL AT INTERSECTION ===
const TURN_SCENARIOS = [
  {
    prompt: 'Ngã ba đầu tiên: An cần RẼ TRÁI vào đường ra đại lộ. Em làm thế nào?',
    options: [
      'Giảm tốc, nhìn gương/ngoái sau, giơ TAY TRÁI sang ngang rồi mới rẽ',
      'Đang chạy nhanh cứ ngoặt gấp sang trái luôn',
      'Giơ tay phải rồi lại bẻ lái sang trái',
    ],
    correct: 0,
    why: 'Đúng rồi! Giơ tay trái sang ngang báo rõ cho xe phía sau biết em sắp rẽ trái.',
  },
  {
    prompt: 'Tới góc Nhà Sách: An muốn RẼ PHẢI tấp vào vỉa hè. Em chọn thao tác nào?',
    options: [
      'Không cần ra hiệu vì rẽ phải sát lề rồi',
      'Giảm tốc, quan sát xe máy đi thẳng phía sau và giơ TAY PHẢI ra hiệu',
      'Bóp còi inh ỏi rồi cắt mặt xe đang đi thẳng',
    ],
    correct: 1,
    why: 'Tuyệt vời! Dù rẽ phải vẫn luôn phải quan sát xe phía sau và giơ tay phải báo hiệu.',
  },
  {
    prompt: 'Khi muốn DỪNG XE lại nhường người qua đường, em ra hiệu thế nào?',
    options: [
      'Bóp phanh sớm từ xa, giữ tay lái vững và hạ tốc độ từ từ',
      'Phóng sát vạch rồi bóp phanh trước thật mạnh cho bốc đuôi',
      'Thả cả hai tay khỏi ghi đông',
    ],
    correct: 0,
    why: 'Chính xác! Phanh sớm, giữ thẳng tay lái giúp dừng êm ái và an toàn.',
  },
];

const TurnSignalMiniGame: React.FC<{
  onComplete: (res: StoryMiniGameResult) => void;
  onClose: () => void;
}> = ({ onComplete, onClose }) => {
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [mistakes, setMistakes] = useState(0);

  const cur = TURN_SCENARIOS[step];

  const handlePick = (idx: number) => {
    if (picked !== null) return;
    setPicked(idx);
    if (idx !== cur.correct) setMistakes((m) => m + 1);
  };

  const handleNext = () => {
    if (step + 1 < TURN_SCENARIOS.length) {
      setStep((s) => s + 1);
      setPicked(null);
    } else {
      onComplete({
        passed: true,
        score: Math.max(25, 55 - mistakes * 10),
        safetyDelta: Math.max(25, 55 - mistakes * 10),
        coins: 20,
        summary: 'Thực hành ra hiệu tay an toàn khi rẽ qua ngã ba',
      });
    }
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="font-display text-xl font-bold text-[#1463a8]">
          ✋ Ra hiệu tay khi rẽ (Tình huống {step + 1}/{TURN_SCENARIOS.length})
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded-xl border-2 border-[#14324a] bg-[#f1f5f9] px-3 py-1 text-sm font-bold whitespace-nowrap"
        >
          Đóng
        </button>
      </div>
      <div className="my-2 rounded-2xl border-2 border-[#cbd5e1] bg-[#eef7ff] p-3.5 text-[16px] font-black text-[#14324a]">
        {cur.prompt}
      </div>
      <div className="space-y-2">
        {cur.options.map((opt, idx) => {
          const locked = picked !== null;
          const ok = idx === cur.correct;
          const wrong = locked && picked === idx && !ok;
          return (
            <button
              key={opt}
              type="button"
              disabled={locked}
              onClick={() => handlePick(idx)}
              className={`block w-full cursor-pointer rounded-2xl border-[3px] px-4 py-3 text-left text-sm font-extrabold ${
                locked && ok
                  ? 'border-[#15803d] bg-[#dcfce7] text-[#14532d]'
                  : wrong
                    ? 'border-[#dc2626] bg-[#fee2e2] text-[#7f1d1d]'
                    : 'border-[#14324a] bg-white text-[#14324a] hover:bg-[#f8fafc]'
              }`}
            >
              {opt}
            </button>
          );
        })}
      </div>
      {picked !== null && (
        <div className="mt-3 space-y-2.5 text-center">
          <div className="rounded-xl border-2 border-[#14324a] bg-[#fff8d6] p-2.5 text-sm font-extrabold">
            {picked === cur.correct ? `✅ ${cur.why}` : `⚠️ ${cur.why}`}
          </div>
          <button
            type="button"
            onClick={handleNext}
            className="font-display min-h-[46px] cursor-pointer rounded-2xl border-[3px] border-[#14324a] bg-[#2a9d8f] px-6 py-2 text-base font-bold text-white shadow-[0_4px_0_#14324a]"
          >
            {step + 1 < TURN_SCENARIOS.length ? 'Tình huống tiếp theo ➜' : 'Hoàn thành! 🚲'}
          </button>
        </div>
      )}
    </div>
  );
};

// === 9. DAY 3: BOOKSTORE SIGN MATCHING ===
const BOOKSTORE_PAIRS = [
  { id: 'p1', badge: '🚫🚲', title: 'Biển tròn viền đỏ có hình xe đạp gạch chéo', match: 'Cấm xe đạp (P.110a)' },
  { id: 'p2', badge: '🚫🚶', title: 'Biển tròn viền đỏ có hình người đi bộ gạch chéo', match: 'Cấm người đi bộ (P.112)' },
  { id: 'p3', badge: '⚠️➕', title: 'Biển tam giác vàng viền đỏ có dấu cộng giao cắt', match: 'Đường giao nhau (W.205a)' },
  { id: 'p4', badge: '⛔', title: 'Biển tròn đỏ có vạch ngang trắng ở giữa', match: 'Cấm đi ngược chiều (P.102)' },
];

const BookstoreMatchMiniGame: React.FC<{
  onComplete: (res: StoryMiniGameResult) => void;
  onClose: () => void;
}> = ({ onComplete, onClose }) => {
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [matched, setMatched] = useState<string[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [msg, setMsg] = useState('Chọn 1 mô tả hình dáng ở cột trái rồi ghép với tên biển đúng ở cột phải!');

  const shuffledRight = useRef([BOOKSTORE_PAIRS[2], BOOKSTORE_PAIRS[0], BOOKSTORE_PAIRS[3], BOOKSTORE_PAIRS[1]]);
  const done = matched.length === BOOKSTORE_PAIRS.length;

  const pickRight = (pairId: string) => {
    if (!selectedLeft || matched.includes(pairId)) return;
    if (selectedLeft === pairId) {
      setMatched((m) => [...m, pairId]);
      setSelectedLeft(null);
      setMsg('✅ Ghép chính xác! Chọn tấm biển tiếp theo nhé.');
    } else {
      setMistakes((m) => m + 1);
      setMsg('❌ Chưa khớp rồi! Nhìn kỹ hình dáng & biểu tượng biển báo nhé.');
    }
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="font-display text-xl font-bold text-[#1463a8]">
          📖 Nhà Sách: Ghép đôi Biển báo ({matched.length}/4)
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded-xl border-2 border-[#14324a] bg-[#f1f5f9] px-3 py-1 text-sm font-bold whitespace-nowrap"
        >
          Đóng
        </button>
      </div>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div className="space-y-2">
          {BOOKSTORE_PAIRS.map((p) => {
            const ok = matched.includes(p.id);
            const active = selectedLeft === p.id;
            return (
              <button
                key={p.id}
                type="button"
                disabled={ok}
                onClick={() => setSelectedLeft(p.id)}
                className={`flex w-full cursor-pointer items-center gap-2 rounded-xl border-[3px] p-2.5 text-left text-xs font-extrabold ${
                  ok
                    ? 'border-[#15803d] bg-[#dcfce7] text-[#14532d]'
                    : active
                      ? 'border-[#1463a8] bg-[#dbeafe] text-[#14324a]'
                      : 'border-[#14324a] bg-[#f8fafc] text-[#14324a]'
                }`}
              >
                <span className="text-xl">{p.badge}</span>
                <span>{p.title}</span>
              </button>
            );
          })}
        </div>
        <div className="space-y-2">
          {shuffledRight.current.map((p) => {
            const ok = matched.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                disabled={ok}
                onClick={() => pickRight(p.id)}
                className={`flex min-h-[54px] w-full cursor-pointer items-center justify-center rounded-xl border-[3px] p-2.5 text-center text-sm font-extrabold ${
                  ok
                    ? 'border-[#15803d] bg-[#dcfce7] text-[#14532d]'
                    : 'border-[#14324a] bg-[#fff8d6] text-[#14324a] hover:bg-[#fef08a]'
                }`}
              >
                {ok ? `✅ ${p.match}` : p.match}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-2.5 rounded-xl border-2 border-[#14324a] bg-[#eef7ff] p-2 text-center text-sm font-extrabold">
        {msg}
      </div>

      {done && (
        <div className="mt-3 text-center">
          <button
            type="button"
            onClick={() =>
              onComplete({
                passed: true,
                score: Math.max(35, 65 - mistakes * 5),
                safetyDelta: Math.max(35, 65 - mistakes * 5),
                coins: 25,
                summary: 'Hoàn thành ghép đôi biển báo tại Nhà Sách',
              })
            }
            className="font-display min-h-[48px] cursor-pointer rounded-2xl border-[3px] border-[#14324a] bg-[#2a9d8f] px-6 py-2.5 text-base font-bold text-white shadow-[0_4px_0_#14324a]"
          >
            Nhận Cẩm nang Biển báo &amp; Kết thúc Ngày 3! 🎉
          </button>
        </div>
      )}
    </div>
  );
};

// === 10. DAY 4: HELMET FIT ("QUY TẮC 2 NGÓN TAY") ===
const HelmetFitMiniGame: React.FC<{
  onComplete: (res: StoryMiniGameResult) => void;
  onClose: () => void;
}> = ({ onComplete, onClose }) => {
  const [tilt, setTilt] = useState<'back' | 'level' | 'front'>('back');
  const [strapGap, setStrapGap] = useState<'loose' | 'two_fingers' | 'tight'>('loose');
  const [buckled, setBuckled] = useState(false);

  const isPerfect = tilt === 'level' && strapGap === 'two_fingers' && buckled;

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="font-display text-xl font-bold text-[#1463a8]">
          🪖 Đội mũ bảo hiểm chuẩn “2 ngón tay” (Ngày 4)
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded-xl border-2 border-[#14324a] bg-[#f1f5f9] px-3 py-1 text-sm font-bold whitespace-nowrap"
        >
          Đóng
        </button>
      </div>

      <div className="mb-3 rounded-2xl border-[3px] border-[#14324a] bg-[#eef7ff] p-4 text-center">
        <div className="text-4xl">
          {tilt === 'level' ? '⛑️' : '🧢'} {buckled ? '🔒' : '🔓'}
        </div>
        <div className="mt-1 text-sm font-extrabold text-[#14324a]">
          Trạng thái:{' '}
          {tilt === 'back'
            ? 'Mũ đang ngửa lộ trán!'
            : tilt === 'front'
              ? 'Mũ sụp che mắt rồi!'
              : 'Vành mũ ngang trán, cách chân mày 2 ngón tay 👍'}{' '}
          ·{' '}
          {strapGap === 'loose'
            ? 'Quai quá lỏng'
            : strapGap === 'tight'
              ? 'Quai siết quá chặt'
              : 'Quai vừa khít 2 ngón tay 👍'}
        </div>
      </div>

      <div className="space-y-3 text-sm font-extrabold">
        <div>
          <div className="mb-1 text-[#14324a]">1. Chỉnh độ nghiêng vành mũ:</div>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['back', 'Ngửa ra sau'],
                ['level', 'Ngang trán (cách mày 2 ngón)'],
                ['front', 'Sụp xuống mắt'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTilt(k)}
                className={`flex-1 cursor-pointer rounded-xl border-2 border-[#14324a] px-3 py-2 text-xs font-extrabold ${
                  tilt === k ? 'bg-[#ffb703] text-[#14324a]' : 'bg-white text-[#475569]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-1 text-[#14324a]">2. Chỉnh độ rộng quai dưới cằm:</div>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['loose', 'Lỏng thõng 4 ngón'],
                ['two_fingers', 'Vừa khít 2 ngón tay'],
                ['tight', 'Siết nghẹt cổ'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setStrapGap(k)}
                className={`flex-1 cursor-pointer rounded-xl border-2 border-[#14324a] px-3 py-2 text-xs font-extrabold ${
                  strapGap === k ? 'bg-[#ffb703] text-[#14324a]' : 'bg-white text-[#475569]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div>
          <button
            type="button"
            onClick={() => setBuckled((b) => !b)}
            className={`font-display w-full cursor-pointer rounded-xl border-[3px] border-[#14324a] py-2.5 text-base font-bold ${
              buckled ? 'bg-[#dcfce7] text-[#14532d]' : 'bg-[#f8fafc] text-[#14324a]'
            }`}
          >
            {buckled ? '🔒 Đã cài khóa cằm nghe tiếng “CÁCH!”' : '🔓 Bấm để cài khóa quai mũ'}
          </button>
        </div>
      </div>

      {isPerfect && (
        <div className="mt-3 text-center">
          <button
            type="button"
            onClick={() =>
              onComplete({
                passed: true,
                score: 55,
                safetyDelta: 55,
                coins: 20,
                summary: 'Chỉnh mũ bảo hiểm chuẩn 2 ngón tay và cài khóa chắc chắn',
              })
            }
            className="font-display min-h-[48px] cursor-pointer rounded-2xl border-[3px] border-[#14324a] bg-[#2a9d8f] px-6 py-2.5 text-base font-bold text-white shadow-[0_4px_0_#14324a]"
          >
            Chuẩn rồi! Vào bàn cờ vua thôi ♟️
          </button>
        </div>
      )}
    </div>
  );
};

// === 12. DAY 5: BUS BOARDING ETIQUETTE ===
const BUS_STEPS = [
  'Đứng xếp hàng gọn sau vạch vàng trên vỉa hè chờ xe dừng hẳn',
  'Mở cửa xe: Đứng sang hai bên nhường hành khách trên xe bước xuống hết',
  'Bước lên xe theo hàng, quẹt thẻ/chào bác tài và bám chắc tay vịn',
];

const BusBoardingMiniGame: React.FC<{
  onComplete: (res: StoryMiniGameResult) => void;
  onClose: () => void;
}> = ({ onComplete, onClose }) => {
  const [step, setStep] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [msg, setMsg] = useState('Chọn đúng thứ tự 3 bước lên xe buýt văn minh!');

  const options =
    step === 0
      ? [
          { label: 'Đứng sau vạch vàng chờ xe buýt dừng hẳn', ok: true },
          { label: 'Tràn xuống lòng đường vẫy xe từ xa', ok: false },
          { label: 'Chạy bám vào cửa khi xe chưa dừng hẳn', ok: false },
        ]
      : step === 1
        ? [
            { label: 'Chen ngay lên cửa giữa khi mọi người đang bước xuống', ok: false },
            { label: 'Đứng nép sang hai bên nhường người trên xe xuống hết trước', ok: true },
            { label: 'Đẩy bạn đứng trước cho nhanh có chỗ', ok: false },
          ]
        : [
            { label: 'Xếp hàng bước lên, giữ trật tự và bám chắc tay vịn', ok: true },
            { label: 'Thò đầu và tay ra ngoài cửa sổ xe buýt', ok: false },
            { label: 'Chạy nhảy dọc lối đi giữa hai hàng ghế', ok: false },
          ];

  const handlePick = (ok: boolean) => {
    if (ok) {
      if (step + 1 < BUS_STEPS.length) {
        setStep((s) => s + 1);
        setMsg(`✅ Chuẩn! Bước tiếp theo (${step + 2}/3):`);
      } else {
        setStep(3);
        setMsg('🎉 Tuyệt vời! An đã thực hành lên xe buýt văn minh!');
      }
    } else {
      setMistakes((m) => m + 1);
      setMsg('⚠️ Chưa văn minh/an toàn đâu! Thử chọn lại bước đúng nhé.');
    }
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="font-display text-xl font-bold text-[#1463a8]">
          🚌 Trạm xe buýt: Thứ tự lên xuống an toàn
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded-xl border-2 border-[#14324a] bg-[#f1f5f9] px-3 py-1 text-sm font-bold whitespace-nowrap"
        >
          Đóng
        </button>
      </div>

      <div className="mb-3 flex justify-center gap-2 text-xs font-extrabold">
        {BUS_STEPS.map((_, idx) => (
          <span
            key={idx}
            className={`rounded-xl border-2 border-[#14324a] px-3 py-1 ${
              idx < step ? 'bg-[#dcfce7] text-[#14532d]' : idx === step ? 'bg-[#ffb703]' : 'bg-[#f1f5f9]'
            }`}
          >
            Bước {idx + 1}
          </span>
        ))}
      </div>

      {step < 3 ? (
        <div className="space-y-2">
          {options.map((o) => (
            <button
              key={o.label}
              type="button"
              onClick={() => handlePick(o.ok)}
              className="block w-full cursor-pointer rounded-2xl border-[3px] border-[#14324a] bg-[#eef7ff] px-4 py-3 text-left text-sm font-extrabold hover:bg-[#dbeafe]"
            >
              {o.label}
            </button>
          ))}
        </div>
      ) : (
        <div className="text-center">
          <button
            type="button"
            onClick={() =>
              onComplete({
                passed: true,
                score: Math.max(30, 55 - mistakes * 5),
                safetyDelta: Math.max(30, 55 - mistakes * 5),
                coins: 20,
                summary: 'Xếp hàng sau vạch vàng và nhường người xuống xe buýt trước',
              })
            }
            className="font-display min-h-[48px] cursor-pointer rounded-2xl border-[3px] border-[#14324a] bg-[#2a9d8f] px-6 py-2.5 text-base font-bold text-white shadow-[0_4px_0_#14324a]"
          >
            Tiếp theo: Bấm phím V soi Điểm mù xe buýt! 👁️
          </button>
        </div>
      )}

      <div className="mt-3 rounded-xl border-2 border-[#14324a] bg-[#fff8d6] p-2.5 text-center text-sm font-extrabold">
        {msg}
      </div>
    </div>
  );
};

// === 13. DAY 5: BUS BLIND SPOT IDENTIFIER (AFTER FPS V INSPECTION) ===
const BLIND_ZONES = [
  { id: 'front', label: 'Ngay sát mũi xe buýt (Đầu xe)', danger: true },
  { id: 'side', label: 'Sát hai bên hông thân xe buýt', danger: true },
  { id: 'rear', label: 'Ngay phía sau đuôi xe buýt', danger: true },
  { id: 'sidewalk', label: 'Đứng trên vỉa hè cách xe buýt hơn 3 mét', danger: false },
];

const BusBlindSpotMiniGame: React.FC<{
  onComplete: (res: StoryMiniGameResult) => void;
  onClose: () => void;
}> = ({ onComplete, onClose }) => {
  const [picked, setPicked] = useState<string[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [msg, setMsg] = useState(
    'Từ Góc nhìn thứ nhất (FPS), chọn ĐỦ 3 vùng ĐIỂM MÙ nơi tài xế xe buýt không thể nhìn thấy em:',
  );

  const toggle = (z: (typeof BLIND_ZONES)[number]) => {
    if (!z.danger) {
      setMistakes((m) => m + 1);
      setMsg('✅ Trên vỉa hè cách xa >3m là vùng AN TOÀN, tài xế và người đi đường dễ thấy nhau!');
      return;
    }
    if (!picked.includes(z.id)) {
      const next = [...picked, z.id];
      setPicked(next);
      setMsg(
        next.length === 3
          ? '🎉 Chính xác 100%! Đầu, hai bên hông và đuôi xe buýt đều là điểm mù nguy hiểm!'
          : `Đã đánh dấu ${next.length}/3 vùng điểm mù!`,
      );
    }
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="font-display text-xl font-bold text-[#1463a8]">
          👁️ Nhận diện 3 Điểm mù quanh Xe buýt ({picked.length}/3)
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded-xl border-2 border-[#14324a] bg-[#f1f5f9] px-3 py-1 text-sm font-bold whitespace-nowrap"
        >
          Đóng
        </button>
      </div>

      <div className="mb-3 rounded-2xl border-[3px] border-[#14324a] bg-[#fee2e2] p-3 text-center text-xs font-extrabold text-[#7f1d1d]">
        🚌 Xe buýt cao lớn có phần thân dài che khuất tầm nhìn gương chiếu hậu ở sát đầu, hông và đuôi xe!
      </div>

      <div className="space-y-2">
        {BLIND_ZONES.map((z) => {
          const ok = picked.includes(z.id);
          return (
            <button
              key={z.id}
              type="button"
              onClick={() => toggle(z)}
              className={`flex w-full cursor-pointer items-center justify-between rounded-2xl border-[3px] px-4 py-3 text-left text-sm font-extrabold ${
                ok
                  ? 'border-[#dc2626] bg-[#fecaca] text-[#7f1d1d]'
                  : 'border-[#14324a] bg-[#eef7ff] text-[#14324a] hover:bg-[#dbeafe]'
              }`}
            >
              <span>{z.label}</span>
              <span className="text-xs font-black">{ok ? '🔴 Điểm mù!' : 'Chọn'}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-2.5 rounded-xl border-2 border-[#14324a] bg-[#fff8d6] p-2.5 text-center text-sm font-extrabold">
        {msg}
      </div>

      {picked.length === 3 && (
        <div className="mt-3 text-center">
          <button
            type="button"
            onClick={() =>
              onComplete({
                passed: true,
                score: Math.max(35, 65 - mistakes * 5),
                safetyDelta: Math.max(35, 65 - mistakes * 5),
                coins: 25,
                summary: 'Hoàn thành kiểm tra điểm mù xe buýt từ Góc nhìn thứ nhất',
              })
            }
            className="font-display min-h-[48px] cursor-pointer rounded-2xl border-[3px] border-[#14324a] bg-[#2a9d8f] px-6 py-2.5 text-base font-bold text-white shadow-[0_4px_0_#14324a]"
          >
            Đi thăm Bà ngoại ở Đông Nam thôi! 🏡
          </button>
        </div>
      )}
    </div>
  );
};

// === 14. DAY 6: RAIN GEAR PREP ===
const RainPrepMiniGame: React.FC<{
  onComplete: (res: StoryMiniGameResult) => void;
  onClose: () => void;
}> = ({ onComplete, onClose }) => {
  const [chosen, setChosen] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState(0);

  const items = [
    {
      id: 'umbrella',
      icon: '☂️',
      title: 'Một tay cầm ô (dù), một tay lái xe đạp',
      safe: false,
      why: 'Cực kỳ nguy hiểm! Gió dễ thổi lật ô và mất thăng bằng tay lái.',
    },
    {
      id: 'dark_poncho',
      icon: '🖤',
      title: 'Áo mưa cánh dơi màu đen tối che kín tay lái & đèn xe',
      safe: false,
      why: 'Màu tối khó nhìn thấy trong mưa và tà áo rộng dễ cuốn vào bánh xe / che đèn!',
    },
    {
      id: 'bright_raincoat',
      icon: '🧥',
      title: 'Áo mưa bộ gọn màu vàng sáng có dải phản quang + Mũ bảo hiểm',
      safe: true,
      why: 'Chính xác! Áo mưa gọn giữ hai tay lái vững vàng, màu sáng phản quang giúp ô tô dễ nhận ra trong mưa!',
    },
  ];

  const pickedItem = items.find((i) => i.id === chosen);

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="font-display text-xl font-bold text-[#1463a8]">
          🌧️ Chuẩn bị đi mưa an toàn (Ngày 6)
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded-xl border-2 border-[#14324a] bg-[#f1f5f9] px-3 py-1 text-sm font-bold whitespace-nowrap"
        >
          Đóng
        </button>
      </div>
      <p className="mb-3 text-sm font-extrabold text-[#14324a]">
        Trời đang mưa to! Chọn bộ trang phục giúp An đạp xe đi đón bé Bin an toàn nhất:
      </p>

      <div className="space-y-2">
        {items.map((it) => (
          <button
            key={it.id}
            type="button"
            onClick={() => {
              setChosen(it.id);
              if (!it.safe) setMistakes((m) => m + 1);
            }}
            className={`flex w-full cursor-pointer items-center gap-3 rounded-2xl border-[3px] p-3 text-left ${
              chosen === it.id
                ? it.safe
                  ? 'border-[#15803d] bg-[#dcfce7] text-[#14532d]'
                  : 'border-[#dc2626] bg-[#fee2e2] text-[#7f1d1d]'
                : 'border-[#14324a] bg-[#eef7ff] text-[#14324a] hover:bg-[#dbeafe]'
            }`}
          >
            <span className="text-3xl">{it.icon}</span>
            <span className="text-sm font-extrabold">{it.title}</span>
          </button>
        ))}
      </div>

      {pickedItem && (
        <div className="mt-3 space-y-2.5 text-center">
          <div className="rounded-xl border-2 border-[#14324a] bg-[#fff8d6] p-2.5 text-sm font-extrabold">
            {pickedItem.safe ? `✅ ${pickedItem.why}` : `⚠️ ${pickedItem.why}`}
          </div>
          {pickedItem.safe && (
            <button
              type="button"
              onClick={() =>
                onComplete({
                  passed: true,
                  score: Math.max(30, 55 - mistakes * 5),
                  safetyDelta: Math.max(30, 55 - mistakes * 5),
                  coins: 20,
                  summary: 'Chọn áo mưa gọn sáng màu phản quang khi đi xe đạp dưới mưa',
                })
              }
              className="font-display min-h-[48px] cursor-pointer rounded-2xl border-[3px] border-[#14324a] bg-[#2a9d8f] px-6 py-2.5 text-base font-bold text-white shadow-[0_4px_0_#14324a]"
            >
              Mặc áo mưa &amp; Đi đón Bé Bin! 🚲
            </button>
          )}
        </div>
      )}
    </div>
  );
};

// === 15. DAY 6: RAIN ESCORT WITH LONGER SLIPPERY BRAKING ===
const RainEscortMiniGame: React.FC<{
  onComplete: (res: StoryMiniGameResult) => void;
  onClose: () => void;
}> = ({ onComplete, onClose }) => {
  const [lane, setLane] = useState<0 | 1 | 2>(1);
  const [progress, setProgress] = useState(0);
  const [speedFactor, setSpeedFactor] = useState(1); // slows gradually on wet surface
  const [brakingHeld, setBrakingHeld] = useState(false);
  const [hearts, setHearts] = useState(3);
  const [puddles, setPuddles] = useState<Array<{ id: number; lane: 0 | 1 | 2; y: number }>>([
    { id: 1, lane: 1, y: 12 },
    { id: 2, lane: 0, y: -38 },
  ]);
  const [slipZone, setSlipZone] = useState<{ active: boolean; timer: number }>({ active: false, timer: 0 });
  const [finished, setFinished] = useState(false);
  const [msg, setMsg] = useState('🌧️ Đường mưa trơn — phanh trượt xa hơn! Né vũng nước & bấm Phanh SỚM khi có cảnh báo!');

  const laneRef = useRef(lane);
  laneRef.current = lane;
  const brakeRef = useRef(brakingHeld);
  brakeRef.current = brakingHeld;
  const speedRef = useRef(speedFactor);
  speedRef.current = speedFactor;
  const slipRef = useRef(slipZone);
  slipRef.current = slipZone;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') setLane((l) => (l > 0 ? ((l - 1) as 0 | 1 | 2) : l));
      if (e.code === 'ArrowRight' || e.code === 'KeyD') setLane((l) => (l < 2 ? ((l + 1) as 0 | 1 | 2) : l));
      if (e.code === 'Space') {
        e.preventDefault();
        setBrakingHeld(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setBrakingHeld(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let nextAlert = 3.2;
    let idSeq = 3;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      // Wet braking inertia: takes ~0.7s to slide to a stop
      setSpeedFactor((s) => {
        const target = brakeRef.current ? 0.12 : 1;
        return s + (target - s) * Math.min(1, dt * (brakeRef.current ? 3.2 : 2.8));
      });

      const effSpd = speedRef.current;
      nextAlert -= dt;
      if (nextAlert <= 0 && !slipRef.current.active) {
        nextAlert = 5.4;
        setSlipZone({ active: true, timer: 2.3 });
        setMsg('⚠️ VẠCH QUA ĐƯỜNG TRƠN PHÍA TRƯỚC — GIỮ PHANH (Space) SỚM!');
      }
      if (slipRef.current.active) {
        setSlipZone((sz) => {
          const nt = sz.timer - dt;
          if (nt <= 0) {
            if (speedRef.current > 0.45) {
              setHearts((h) => Math.max(1, h - 1));
              setMsg('⚠️ Phanh muộn quá! Xe trượt qua vạch vì đường ướt trơn!');
            } else {
              setMsg('✅ Phanh sớm chuẩn rồi! Giữ an toàn cho cả Bé Bin!');
            }
            return { active: false, timer: 0 };
          }
          return { active: true, timer: nt };
        });
      }

      setPuddles((prev) => {
        const next: Array<{ id: number; lane: 0 | 1 | 2; y: number }> = [];
        for (const p of prev) {
          const ny = p.y + dt * 36 * effSpd;
          if (ny >= 74 && ny <= 86 && p.lane === laneRef.current) {
            setHearts((h) => Math.max(1, h - 1));
            setMsg('💦 Chạy trúng vũng nước sâu làm loạng choạng tay lái!');
            continue;
          }
          if (ny < 105) next.push({ ...p, y: ny });
        }
        if (next.length < 2) {
          next.push({ id: idSeq++, lane: Math.floor(Math.random() * 3) as 0 | 1 | 2, y: -15 });
        }
        return next;
      });

      setProgress((pr) => {
        const np = Math.min(100, pr + dt * 9.0 * Math.max(0.25, effSpd));
        if (np >= 100) {
          setFinished(true);
          setMsg('🎉 Tuyệt vời! An & Bé Bin đã về tới nhà an toàn giữa cơn mưa!');
          return 100;
        }
        return np;
      });

      if (!finished) raf = window.requestAnimationFrame(tick);
    };

    if (!finished) raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [finished]);

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="font-display text-xl font-bold text-[#1463a8]">
          🌧️ Đưa Bé Bin về trong mưa (Phanh sớm đường trơn)
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded-xl border-2 border-[#14324a] bg-[#f1f5f9] px-3 py-1 text-sm font-bold whitespace-nowrap"
        >
          Đóng
        </button>
      </div>

      <div className="mb-2 flex items-center justify-between text-xs font-extrabold">
        <span>An toàn: {'❤️'.repeat(hearts)}</span>
        <span>Tốc độ: {Math.round(speedFactor * 18)} km/h</span>
        <span>Quãng đường: {Math.floor(progress)}%</span>
      </div>

      <div className="relative h-56 overflow-hidden rounded-2xl border-[3px] border-[#14324a] bg-[#334155]">
        <div className="absolute inset-y-0 left-1/3 border-l-2 border-dashed border-white/50" />
        <div className="absolute inset-y-0 left-2/3 border-l-2 border-dashed border-white/50" />

        {puddles.map((o) => (
          <div
            key={o.id}
            style={{ left: `${o.lane * 33.33 + 16.66}%`, top: `${o.y}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 text-2xl"
          >
            💧
          </div>
        ))}

        <div
          style={{ left: `${lane * 33.33 + 16.66}%`, top: '80%' }}
          className="absolute z-20 -translate-x-1/2 -translate-y-1/2 text-center"
        >
          <div className="text-2xl">🧥🚲</div>
        </div>

        {slipZone.active && (
          <div className="absolute inset-x-4 top-3 z-30 rounded-xl border-2 border-white bg-[#dc2626] px-3 py-2 text-center text-sm font-black text-white">
            ⚠️ ĐƯỜNG TRƠN — GIỮ PHANH (Space) ĐỂ GIẢM TỐC!
          </div>
        )}
      </div>

      <div className="mt-2.5 rounded-xl border-2 border-[#14324a] bg-[#fff8d6] p-2 text-center text-sm font-extrabold">
        {msg}
      </div>

      {!finished ? (
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={() => setLane((l) => (l > 0 ? ((l - 1) as 0 | 1 | 2) : l))}
            className="font-display cursor-pointer rounded-xl border-[3px] border-[#14324a] bg-[#eef7ff] px-5 py-2.5 text-base font-bold"
          >
            ◀ Trái
          </button>
          <button
            type="button"
            onPointerDown={() => setBrakingHeld(true)}
            onPointerUp={() => setBrakingHeld(false)}
            onPointerLeave={() => setBrakingHeld(false)}
            className={`font-display cursor-pointer rounded-xl border-[3px] border-[#14324a] px-6 py-2.5 text-base font-bold ${
              brakingHeld || slipZone.active ? 'bg-[#ef4444] text-white' : 'bg-[#ffb703] text-[#14324a]'
            }`}
          >
            🛑 GIỮ PHANH (Space)
          </button>
          <button
            type="button"
            onClick={() => setLane((l) => (l < 2 ? ((l + 1) as 0 | 1 | 2) : l))}
            className="font-display cursor-pointer rounded-xl border-[3px] border-[#14324a] bg-[#eef7ff] px-5 py-2.5 text-base font-bold"
          >
            Phải ▶
          </button>
        </div>
      ) : (
        <div className="mt-3 text-center">
          <button
            type="button"
            onClick={() =>
              onComplete({
                passed: true,
                score: 40 + hearts * 10,
                safetyDelta: 40 + hearts * 10,
                coins: 25,
                summary: 'Phanh sớm trên đường trơn và đưa Bé Bin về nhà an toàn',
              })
            }
            className="font-display min-h-[50px] cursor-pointer rounded-2xl border-[3px] border-[#14324a] bg-[#2a9d8f] px-6 py-2.5 text-lg font-bold text-white shadow-[0_4px_0_#14324a]"
          >
            Về tới Nhà của An! 🎉
          </button>
        </div>
      )}
    </div>
  );
};

// === 16. DAY 7: FINAL DEBATE SHOWDOWN WITH THẦN TỐC ===
const DEBATE_ROUNDS = [
  {
    claim: 'Thần Tốc nói: "Đèn đi bộ vừa chuyển ĐỎ, chỉ còn 1 giây trước khi xe đi ngang — chạy ù qua vẫn kịp!"',
    opts: [
      'Sai rồi! Đèn đỏ dù vắng vẫn phải đứng chờ trên vỉa hè, vì xe từ góc khuất có thể rẽ tới bất ngờ!',
      'Đúng, miễn chạy thật nhanh là được.',
      'Đi xuống lòng đường đứng chờ cho gần.',
    ],
    correct: 0,
    why: 'Cô Lan vỗ tay: "Tuyệt đối không vượt đèn đỏ — một giây vội vàng không bao giờ đáng đánh đổi an toàn!"',
  },
  {
    claim: 'Thần Tốc nói: "Đạp xe trời mưa thì một tay cầm ô (dù), áo mưa đen cho ngầu, phanh sát vạch mới thích!"',
    opts: [
      'Càng chạy nhanh càng mau tới nhà đỡ ướt.',
      'Sai hoàn toàn! Phải mặc áo mưa gọn sáng màu có phản quang, đi chậm và phanh sớm vì đường trơn trượt xa hơn!',
      'Cầm ô bằng hai tay thả lỏng ghi đông.',
    ],
    correct: 1,
    why: 'Bác Tư gật gù: "Đường ướt mất ma sát nên quãng đường phanh dài hơn — áo sáng màu giúp xe khác nhận ra ngay!"',
  },
  {
    claim: 'Thần Tốc nói: "Vừa xuống xe buýt cứ chạy băng ngay sát đầu xe buýt sang đường, bác tài thấy hết mà!"',
    opts: [
      'Đúng, ngồi trên cao nhìn xuống càng rõ.',
      'Chỉ cần chạy thật nhanh qua mũi xe.',
      'Sai! Ngay sát đầu, hai hông và đuôi xe buýt là ĐIỂM MÙ — phải chờ xe rời bến rồi đi đúng vạch kẻ trắng!',
    ],
    correct: 2,
    why: 'Cô Lan khen ngợi: "Nhờ góc nhìn thứ nhất (FPS), An hiểu rất rõ những góc khuất mà tài xế xe lớn không thể nhìn thấy!"',
  },
  {
    claim: 'Thần Tốc nói: "Đánh cờ hay đi đường cứ đi thật vội, vừa đạp xe vừa nghe điện thoại cho kịp giờ!"',
    opts: [
      'Sai! Cả khi chơi cờ lẫn tham gia giao thông đều cần bình tĩnh quan sát kỹ, và phải tấp vào lề dừng xe an toàn mới nghe điện thoại!',
      'Một tay lái xe, một tay nghe máy để đỡ trễ.',
      'Đi thật nhanh không cần quan sát hai bên.',
    ],
    correct: 0,
    why: 'Cả sân trường reo hò! Thần Tốc đành tâm phục khẩu phục trước bản lĩnh bình tĩnh của An!',
  },
];

const ThanTocDebateMiniGame: React.FC<{
  onComplete: (res: StoryMiniGameResult) => void;
  onClose: () => void;
}> = ({ onComplete, onClose }) => {
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);

  const cur = DEBATE_ROUNDS[idx];

  const handlePick = (optIdx: number) => {
    if (picked !== null) return;
    setPicked(optIdx);
    if (optIdx === cur.correct) setCorrectCount((c) => c + 1);
  };

  const nextRound = () => {
    if (idx + 1 < DEBATE_ROUNDS.length) {
      setIdx((i) => i + 1);
      setPicked(null);
    } else {
      onComplete({
        passed: true,
        score: correctCount * 25,
        safetyDelta: correctCount * 25,
        coins: correctCount * 10,
        summary: `Phản biện thắng Thần Tốc ${correctCount}/${DEBATE_ROUNDS.length} hiệp`,
      });
    }
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="font-display text-xl font-bold text-[#1463a8]">
          🏆 Tranh luận cuối cùng với Thần Tốc ({idx + 1}/{DEBATE_ROUNDS.length})
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded-xl border-2 border-[#14324a] bg-[#f1f5f9] px-3 py-1 text-sm font-bold whitespace-nowrap"
        >
          Đóng
        </button>
      </div>

      <div className="my-2 rounded-2xl border-[3px] border-[#dc2626] bg-[#fee2e2] p-3.5 text-sm font-extrabold text-[#7f1d1d]">
        ⚡ {cur.claim}
      </div>

      <div className="space-y-2">
        {cur.opts.map((opt, oi) => {
          const locked = picked !== null;
          const ok = oi === cur.correct;
          const wrong = locked && picked === oi && !ok;
          return (
            <button
              key={opt}
              type="button"
              disabled={locked}
              onClick={() => handlePick(oi)}
              className={`block w-full cursor-pointer rounded-2xl border-[3px] px-4 py-3 text-left text-sm font-extrabold ${
                locked && ok
                  ? 'border-[#15803d] bg-[#dcfce7] text-[#14532d]'
                  : wrong
                    ? 'border-[#dc2626] bg-[#fee2e2] text-[#7f1d1d]'
                    : 'border-[#14324a] bg-[#eef7ff] text-[#14324a] hover:bg-[#dbeafe]'
              }`}
            >
              {opt}
            </button>
          );
        })}
      </div>

      {picked !== null && (
        <div className="mt-3 space-y-2.5 text-center">
          <div className="rounded-xl border-2 border-[#14324a] bg-[#fff8d6] p-2.5 text-sm font-extrabold">
            {picked === cur.correct ? `✅ ${cur.why}` : `💡 ${cur.why}`}
          </div>
          <button
            type="button"
            onClick={nextRound}
            className="font-display min-h-[48px] cursor-pointer rounded-2xl border-[3px] border-[#14324a] bg-[#2a9d8f] px-6 py-2.5 text-base font-bold text-white shadow-[0_4px_0_#14324a]"
          >
            {idx + 1 < DEBATE_ROUNDS.length ? 'Hiệp tiếp theo ➜' : 'Xem Kết thúc Hành trình 7 Ngày! 🏆'}
          </button>
        </div>
      )}
    </div>
  );
};

