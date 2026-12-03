"use client";

import { AnimatePresence, motion } from "motion/react";
import { createContext, useCallback, useContext, useRef, useState } from "react";
import { CheckCircleIcon } from "../Icons";

/** How long a toast stays up. */
const TOAST_MS = 3500;

type ShowToast = (message: string) => void;

const ToastContext = createContext<ShowToast>(() => {});

/** Shows a short confirmation in the bottom-right corner, e.g. "Round closed." */
export const useToast = () => useContext(ToastContext);

/** Holds the toasts for everything inside it and renders them bottom-right. */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<{ id: number; message: string }[]>([]);
  const nextId = useRef(0);

  const show = useCallback<ShowToast>((message) => {
    const id = ++nextId.current;
    setToasts((list) => [...list, { id, message }]);
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), TOAST_MS);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed right-4 bottom-4 z-[70] flex w-[min(24rem,calc(100%-2rem))] flex-col items-end gap-2"
      >
        <AnimatePresence initial={false}>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ x: 40, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 40, opacity: 0, transition: { duration: 0.2 } }}
              transition={{ type: "spring", stiffness: 380, damping: 28 }}
              className="pointer-events-auto flex items-center gap-2.5 rounded-xl bg-pine px-4 py-3 text-sm font-bold text-on-accent shadow-[0_10px_24px_-8px_rgb(var(--shadow-tint)/0.55)]"
            >
              <CheckCircleIcon className="h-5 w-5" />
              {t.message}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}
