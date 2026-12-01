"use client";

import { Toaster, toast } from "sonner";

export function ToastProvider() {
  return (
    <Toaster
      position="bottom-right"
      richColors
      duration={3200}
      visibleToasts={3}
      toastOptions={{
        duration: 3200,
        className: "font-sans text-[13px] border border-slate-200 shadow-lg rounded-xl",
      }}
    />
  );
}

export { toast };
