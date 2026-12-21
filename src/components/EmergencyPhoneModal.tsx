import React, { useEffect, useRef, useState } from 'react';
import { EMERGENCY_SAMPLE_NUMBERS } from '../game/cityTrafficHelpers';

interface EmergencyPhoneModalProps {
  accidentTitle: string;
  alreadyResolved: boolean;
  onKeyTone: (digit: string) => void;
  onDial: (numberStr: string) => { ok: boolean; message: string };
  onClose: () => void;
}

const KEYPAD = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'];

export const EmergencyPhoneModal: React.FC<EmergencyPhoneModalProps> = ({
  accidentTitle,
  alreadyResolved,
  onKeyTone,
  onDial,
  onClose,
}) => {
  const [dialValue, setDialValue] = useState('');
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(
    alreadyResolved
      ? { ok: true, text: '🚑 Tổng đài đã tiếp nhận tin báo và đang điều xe tới!' }
      : null,
  );
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const id = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(id);
  }, []);

  const handlePadClick = (key: string) => {
    if (key === 'C') {
      setDialValue('');
      setStatus(null);
      return;
    }
    if (key === '⌫') {
      setDialValue((prev) => prev.slice(0, -1));
      return;
    }
    onKeyTone(key);
    setDialValue((prev) => (prev.length < 10 ? prev + key : prev));
    if (status && !status.ok) setStatus(null);
  };

  const handleCall = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const res = onDial(dialValue);
    setStatus({ ok: res.ok, text: res.message });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Móc điện thoại gọi khẩn cấp"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#091220]/70 p-3.5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[360px] overflow-hidden rounded-[28px] border-[4px] border-[#14324a] bg-[#0f172a] text-white shadow-[0_14px_0_rgba(9,18,32,0.55)]">
        {/* Top Phone Speaker Notch */}
        <div className="flex items-center justify-between border-b-2 border-[#1e293b] bg-[#162238] px-4 py-2.5">
          <span className="font-display text-[15px] font-bold text-[#fde68a]">
            📱 Điện thoại khẩn cấp
          </span>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-[#475569] bg-[#1e293b] px-2.5 py-0.5 text-[12px] font-extrabold text-[#e2e8f0] hover:bg-[#334155]"
          >
            ✕ Đóng
          </button>
        </div>

        <div className="space-y-3 p-4">
          {/* Incident Alert */}
          <div className="rounded-xl border-2 border-[#ef4444] bg-[#450a0a] px-3 py-2 text-left">
            <div className="text-[12px] font-black tracking-wide text-[#fca5a5]">
              🚨 TÌNH HUỐNG KHẨN CẤP
            </div>
            <div className="text-[13.5px] leading-snug font-bold text-white">
              {accidentTitle || 'Phát hiện người đi xe máy gặp tai nạn trên phố!'}
            </div>
          </div>

          {/* Sample Emergency Numbers */}
          <div className="rounded-xl border border-[#334155] bg-[#1e293b] p-2.5 text-left">
            <div className="mb-1.5 text-[11.5px] font-extrabold text-[#bae6fd]">
              📋 Mẫu số khẩn cấp Việt Nam (nhập số hoặc bấm chọn):
            </div>
            <div className="flex flex-wrap gap-1.5">
              {EMERGENCY_SAMPLE_NUMBERS.map((sample) => (
                <button
                  key={sample.code}
                  type="button"
                  onClick={() => {
                    onKeyTone(sample.code[sample.code.length - 1]);
                    setDialValue(sample.code);
                    setStatus(null);
                  }}
                  title={sample.role}
                  className="cursor-pointer rounded-lg border border-[#38bdf8] bg-[#0f172a] px-2.5 py-1 text-[12.5px] font-extrabold text-[#fde68a] hover:bg-[#1e3a5f]"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>

          {/* Editable Dial Input */}
          <form onSubmit={handleCall} className="space-y-2.5">
            <input
              ref={inputRef}
              type="tel"
              inputMode="numeric"
              value={dialValue}
              onChange={(e) => {
                setDialValue(e.target.value.replace(/[^\d]/g, '').slice(0, 10));
                if (status && !status.ok) setStatus(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault();
                  e.stopPropagation();
                  onClose();
                }
              }}
              placeholder="Nhập số cần gọi (vd: 115)"
              aria-label="Nhập số điện thoại khẩn cấp"
              className="w-full rounded-xl border-2 border-[#38bdf8] bg-[#020617] px-3 py-2.5 text-center font-mono text-[22px] font-black tracking-[0.2em] text-[#f8fafc] outline-none focus:border-[#ffb703]"
            />

            {/* Numeric Keypad */}
            <div className="grid grid-cols-3 gap-2">
              {KEYPAD.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => handlePadClick(k)}
                  className={`cursor-pointer rounded-xl border border-[#334155] py-2.5 text-[18px] font-black shadow-[0_2px_0_#020617] active:translate-y-[1px] ${
                    k === 'C'
                      ? 'bg-[#7f1d1d] text-[#fecaca]'
                      : k === '⌫'
                        ? 'bg-[#334155] text-[#e2e8f0]'
                        : 'bg-[#1e293b] text-white hover:bg-[#2a3950]'
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>

            {status && (
              <div
                role="status"
                className={`rounded-xl border px-3 py-2 text-center text-[13px] font-extrabold ${
                  status.ok
                    ? 'border-[#22c55e] bg-[#14532d] text-[#dcfce7]'
                    : 'border-[#ef4444] bg-[#7f1d1d] text-[#fee2e2]'
                }`}
              >
                {status.text}
              </div>
            )}

            {status?.ok ? (
              <button
                type="button"
                onClick={onClose}
                className="font-display w-full cursor-pointer rounded-2xl border-2 border-[#bbf7d0] bg-[#16a34a] py-3 text-[16px] font-bold text-white shadow-[0_4px_0_#14532d]"
              >
                ✅ Đã gọi cấp cứu · Tiếp tục
              </button>
            ) : (
              <button
                type="submit"
                className="font-display w-full cursor-pointer rounded-2xl border-2 border-[#fde68a] bg-[#dc2626] py-3 text-[17px] font-bold text-white shadow-[0_4px_0_#7f1d1d] hover:bg-[#b91c1c] active:translate-y-[2px]"
              >
                📞 GỌI NGAY
              </button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
};
