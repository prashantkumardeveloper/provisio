"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  type: "success" | "error" | "info";
}

const ToastContext = createContext<{
  toast: (t: Omit<ToastItem, "id">) => void;
}>({
  toast: () => {},
});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const toast = useCallback((t: Omit<ToastItem, "id">) => {
    const id = Math.random().toString(36).slice(2);
    setItems((prev) => [...prev, { ...t, id }]);
    setTimeout(() => {
      setItems((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
        {items.map((item) => (
          <div
            key={item.id}
            className={cn(
              "pointer-events-auto flex items-start gap-3 rounded-lg border bg-white dark:bg-zinc-950 p-3.5 shadow-lg",
              item.type === "error"
                ? "border-red-200 dark:border-red-900"
                : item.type === "success"
                  ? "border-emerald-200 dark:border-emerald-900"
                  : "border-zinc-200 dark:border-zinc-800"
            )}
          >
            {item.type === "success" && (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
            )}
            {item.type === "error" && (
              <AlertCircle className="h-4 w-4 text-red-600 mt-0.5 shrink-0" />
            )}
            {item.type === "info" && (
              <Info className="h-4 w-4 text-blue-600 mt-0.5 shrink-0" />
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                {item.title}
              </p>
              {item.description && (
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  {item.description}
                </p>
              )}
            </div>
            <button
              onClick={() =>
                setItems((prev) => prev.filter((x) => x.id !== item.id))
              }
              className="text-zinc-400 hover:text-zinc-600 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
