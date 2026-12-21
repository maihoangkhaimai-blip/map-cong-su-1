import React, { useEffect, useRef, useState } from 'react';

interface CommandConsoleProps {
  flyMode: boolean;
  onExecute: (cmd: string) => { ok: boolean; message: string };
  onClose: () => void;
}

export const CommandConsole: React.FC<CommandConsoleProps> = ({
  flyMode,
  onExecute,
  onClose,
}) => {
  const [input, setInput] = useState('/');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const id = window.setTimeout(() => {
      const el = inputRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    }, 10);
    return () => window.clearTimeout(id);
  }, []);

  const submit = (raw: string) => {
    const res = onExecute(raw);
    if (res.ok) {
      onClose();
    } else {
      setFeedback({ ok: false, text: res.message });
    }
  };

  return (
    <div
      role="dialog"
      aria-label="Bảng nhập lệnh"
      className="fixed bottom-24 left-1/2 z-45 w-[min(92vw,460px)] -translate-x-1/2 rounded-2xl border-[3px] border-[#14324a] bg-[#0f172a] p-3.5 text-white shadow-[0_10px_0_rgba(15,23,42,0.55)]"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="font-display text-[15px] font-bold text-[#fde68a]">
          ⌨️ Nhập lệnh nhanh
        </div>
        <div className="flex items-center gap-2 text-[11.5px] font-bold text-[#94a3b8]">
          <span>Bay: {flyMode ? 'ĐANG BẬT' : 'Đang tắt'}</span>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-[#475569] bg-[#1e293b] px-2 py-0.5 text-[11px] font-extrabold text-[#e2e8f0] hover:bg-[#334155]"
          >
            Esc · Đóng
          </button>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(input);
        }}
        className="flex gap-2"
      >
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => {
            const cleaned = e.target.value.replace(/^\/{2,}/, '/');
            setInput(cleaned);
            if (feedback) setFeedback(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              onClose();
            }
          }}
          placeholder="/fly"
          aria-label="Ô nhập lệnh"
          className="min-w-0 flex-1 rounded-xl border-2 border-[#38bdf8] bg-[#1e293b] px-3 py-2 font-mono text-[15px] font-bold text-white outline-none focus:border-[#ffb703]"
        />
        <button
          type="submit"
          className="font-display cursor-pointer rounded-xl border-2 border-[#fde68a] bg-[#2a9d8f] px-4 py-2 text-[14px] font-bold whitespace-nowrap text-white hover:bg-[#23867a]"
        >
          Chạy ↵
        </button>
      </form>

      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12px] font-extrabold">
        <span className="text-[#94a3b8]">Gợi ý:</span>
        {['/fly', '/fly on', '/fly off', '/help'].map((cmd) => (
          <button
            key={cmd}
            type="button"
            onClick={() => submit(cmd)}
            className="cursor-pointer rounded-lg border border-[#334155] bg-[#1e293b] px-2 py-0.5 font-mono text-[#bae6fd] hover:border-[#38bdf8] hover:bg-[#273549]"
          >
            {cmd}
          </button>
        ))}
      </div>

      {feedback && (
        <div
          className={`mt-2 rounded-lg px-2.5 py-1.5 text-[12.5px] font-bold ${
            feedback.ok ? 'bg-[#14532d] text-[#bbf7d0]' : 'bg-[#7f1d1d] text-[#fecaca]'
          }`}
        >
          {feedback.text}
        </div>
      )}
    </div>
  );
};
