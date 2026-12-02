"use client";

import * as React from "react";
import {
  Eye,
  Loader2,
  RotateCcw,
  Save,
  Send,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { SlideOverPanel } from "@/components/ui/slide-over-panel";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import {
  EMAIL_TEMPLATE_VARIABLES,
  getSamplePreviewVariables,
  renderEmailTemplate,
} from "@/lib/email/template-renderer";
import type { EmailTemplate } from "@/features/email-templates/schema";
import {
  EmailRichTextEditor,
  type EmailRichTextEditorHandle,
} from "./email-rich-text-editor";

interface EmailTemplateEditorDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: EmailTemplate | null;
  defaultTestEmail: string;
  onUpdated: (updated: EmailTemplate) => void;
}

export function EmailTemplateEditorDrawer({
  open,
  onOpenChange,
  target,
  defaultTestEmail,
  onUpdated,
}: EmailTemplateEditorDrawerProps) {
  const [name, setName] = React.useState("");
  const [subjectTemplate, setSubjectTemplate] = React.useState("");
  const [bodyHtmlTemplate, setBodyHtmlTemplate] = React.useState("");
  const [isActive, setIsActive] = React.useState(true);
  const [activeView, setActiveView] = React.useState<"edit" | "preview">("edit");
  const [testEmail, setTestEmail] = React.useState(defaultTestEmail);
  const [saving, setSaving] = React.useState(false);
  const [sendingTest, setSendingTest] = React.useState(false);
  const [resetOpen, setResetOpen] = React.useState(false);
  const [resetting, setResetting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const richEditorRef = React.useRef<EmailRichTextEditorHandle | null>(null);

  React.useEffect(() => {
    if (!open || !target) return;
    setName(target.name);
    setSubjectTemplate(target.subjectTemplate);
    setBodyHtmlTemplate(target.bodyHtmlTemplate);
    setIsActive(target.isActive);
    setTestEmail(defaultTestEmail);
    setActiveView("edit");
    setErrorMsg(null);
  }, [open, target, defaultTestEmail]);

  const livePreview = React.useMemo(() => {
    return renderEmailTemplate(
      subjectTemplate || "Xem trước tiêu đề",
      bodyHtmlTemplate || "<p></p>",
      getSamplePreviewVariables(),
    );
  }, [subjectTemplate, bodyHtmlTemplate]);

  function insertVariable(varKey: string) {
    const token = `{{${varKey}}}`;
    if (richEditorRef.current) {
      richEditorRef.current.insertVariableToken(token);
      return;
    }
    setBodyHtmlTemplate((prev) => `${prev}${token}`);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!target || saving) return;
    setErrorMsg(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/email-templates/${target.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          subjectTemplate,
          bodyHtmlTemplate,
          isActive,
        }),
      });
      const json = (await res.json()) as { data?: EmailTemplate; error?: string };
      if (!res.ok || !json.data) {
        setErrorMsg(json.error ?? "Không thể lưu mẫu email.");
        return;
      }
      onUpdated(json.data);
      toast.success("Đã lưu thay đổi mẫu email.");
      onOpenChange(false);
    } catch {
      setErrorMsg("Lỗi kết nối khi lưu mẫu email.");
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmReset() {
    if (!target || resetting) return;
    setResetting(true);
    try {
      const res = await fetch(`/api/admin/email-templates/${target.id}/reset`, {
        method: "POST",
      });
      const json = (await res.json()) as { data?: EmailTemplate; error?: string };
      if (!res.ok || !json.data) {
        toast.error(json.error ?? "Không thể khôi phục mặc định.");
        return;
      }
      onUpdated(json.data);
      setName(json.data.name);
      setSubjectTemplate(json.data.subjectTemplate);
      setBodyHtmlTemplate(json.data.bodyHtmlTemplate);
      setIsActive(json.data.isActive);
      toast.success("Đã khôi phục nội dung chuẩn mặc định của hệ thống.");
      setResetOpen(false);
    } catch {
      toast.error("Lỗi kết nối khi khôi phục mẫu mặc định.");
    } finally {
      setResetting(false);
    }
  }

  async function handleSendTest() {
    if (!target || sendingTest) return;
    if (!testEmail.trim()) {
      toast.error("Vui lòng nhập email nhận thư thử.");
      return;
    }
    setSendingTest(true);
    try {
      const res = await fetch(`/api/admin/email-templates/${target.id}/send-test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientEmail: testEmail.trim(),
          subjectTemplate,
          bodyHtmlTemplate,
        }),
      });
      const json = (await res.json()) as {
        data?: { log: { status: string; errorMessage: string | null } };
        error?: string;
      };
      if (!res.ok || !json.data) {
        toast.error(json.error ?? "Không thể gửi email thử.");
        return;
      }
      if (json.data.log.status === "sent") {
        toast.success(`Đã gửi thư thử tới ${testEmail.trim()} và ghi vào Lịch sử Email.`);
      } else {
        toast.error(json.data.log.errorMessage ?? "Thư thử gặp lỗi khi gửi.");
      }
    } catch {
      toast.error("Lỗi kết nối khi gửi thư thử.");
    } finally {
      setSendingTest(false);
    }
  }

  return (
    <>
      <SlideOverPanel
        open={open}
        onOpenChange={onOpenChange}
        size="xl"
        title={target ? target.code : "Chỉnh sửa mẫu Email"}
        description={target?.name}
        footer={
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            {target?.isSystemTemplate ? (
              <button
                type="button"
                onClick={() => setResetOpen(true)}
                className="btn-secondary-cic h-9 px-3 text-xs"
                disabled={saving}
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Khôi phục mặc định</span>
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="btn-secondary-cic"
                disabled={saving}
              >
                Đóng
              </button>
              <button
                type="submit"
                form="email-template-editor-form"
                disabled={saving}
                className="btn-primary-cic"
                data-testid="save-email-template-btn"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" strokeWidth={1.75} />
                )}
                <span>Lưu mẫu</span>
              </button>
            </div>
          </div>
        }
      >
        <div className="space-y-4">
          {/* Switch Edit / Live Preview */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
            <div className="flex items-center gap-4 text-[13px] font-semibold">
              <button
                type="button"
                onClick={() => setActiveView("edit")}
                className={`pb-1 transition-colors ${
                  activeView === "edit"
                    ? "border-b-2 border-brand-500 text-brand-600"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Soạn nội dung
              </button>
              <button
                type="button"
                onClick={() => setActiveView("preview")}
                data-testid="template-live-preview-tab"
                className={`inline-flex items-center gap-1.5 pb-1 transition-colors ${
                  activeView === "preview"
                    ? "border-b-2 border-brand-500 text-brand-600"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Xem trước trực tiếp</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="email"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                placeholder="email@cic.com.vn"
                className="input-cic h-8 w-48 text-xs"
                data-testid="template-test-email-input"
              />
              <button
                type="button"
                onClick={() => void handleSendTest()}
                disabled={sendingTest}
                className="btn-secondary-cic h-8 px-2.5 text-xs"
                data-testid="send-test-template-btn"
              >
                {sendingTest ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" strokeWidth={1.75} />
                )}
                <span>Gửi thử</span>
              </button>
            </div>
          </div>

          {errorMsg ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700"
            >
              <XCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span>{errorMsg}</span>
            </div>
          ) : null}

          {activeView === "edit" ? (
            <form
              id="email-template-editor-form"
              onSubmit={handleSave}
              className="space-y-4"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label htmlFor="tpl-name" className="label-cic">
                    Tên mẫu email
                  </label>
                  <input
                    id="tpl-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="input-cic"
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                    />
                    <span>Đang kích hoạt gửi</span>
                  </label>
                </div>
              </div>

              <div>
                <label htmlFor="tpl-subject" className="label-cic">
                  Tiêu đề Email (Subject)
                </label>
                <input
                  id="tpl-subject"
                  type="text"
                  required
                  value={subjectTemplate}
                  onChange={(e) => setSubjectTemplate(e.target.value)}
                  className="input-cic"
                />
              </div>

              {/* Whitelisted Variables Click-to-Insert (Friendly Vietnamese Labels -> inserts {{token}}) */}
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <span>Chèn thông tin tự động vào vị trí con trỏ</span>
                  <InfoTooltip content="Bấm vào tên thông tin để chèn mã biến tương ứng ({{...}}) vào đúng vị trí con trỏ trong nội dung thư. Hệ thống sẽ tự điền dữ liệu thật khi gửi và tự chống XSS." />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {EMAIL_TEMPLATE_VARIABLES.map((v) => (
                    <button
                      key={v.key}
                      type="button"
                      onClick={() => insertVariable(v.key)}
                      title={`Chèn {{${v.key}}} — ${v.label}`}
                      data-testid={`insert-var-${v.key}`}
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11.5px] font-medium text-slate-700 transition-colors hover:border-brand-300 hover:bg-brand-50/50 hover:text-brand-700"
                    >
                      + {v.shortLabel}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="label-cic inline-flex items-center gap-1">
                  <span>Nội dung thân Email</span>
                  <InfoTooltip content="Soạn trực quan như Word. Khung banner cam và thông tin chân trang CIC sẽ tự động bao ngoài khi gửi. Bấm 'Mã HTML' ở góc phải thanh công cụ nếu cần chỉnh mã nguồn." />
                </div>
                <EmailRichTextEditor
                  value={bodyHtmlTemplate}
                  onChange={setBodyHtmlTemplate}
                  editorRef={richEditorRef}
                />
              </div>
            </form>
          ) : (
            <div className="space-y-3" data-testid="template-live-preview-pane">
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                <span className="font-semibold text-slate-400">Tiêu đề hiển thị: </span>
                <span className="font-semibold text-slate-900">
                  {livePreview.subject}
                </span>
              </div>
              <iframe
                title="Xem trước mẫu email an toàn"
                sandbox=""
                srcDoc={livePreview.bodyHtml}
                className="h-[460px] w-full rounded-xl border border-slate-200 bg-white"
              />
            </div>
          )}
        </div>
      </SlideOverPanel>

      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Khôi phục mẫu email mặc định?"
        description="Toàn bộ chỉnh sửa tiêu đề và nội dung HTML hiện tại của mẫu này sẽ được thay bằng bản chuẩn mặc định ban đầu của hệ thống."
        confirmLabel="Khôi phục mặc định"
        loading={resetting}
        onConfirm={handleConfirmReset}
      />
    </>
  );
}
