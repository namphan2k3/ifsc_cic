import { Suspense } from "react";
import { ResetPasswordCard } from "@/components/portal/auth/forgot-reset-forms";

export default function PortalResetPasswordPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-slate-500">Đang tải...</div>}>
      <ResetPasswordCard />
    </Suspense>
  );
}
