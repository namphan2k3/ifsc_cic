"use client";

import * as React from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Code2,
  Heading2,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Palette,
  Quote,
  Redo2,
  RemoveFormatting,
  Underline as UnderlineIcon,
  Undo2,
  Unlink,
} from "lucide-react";
import { normalizeEmailTemplateHtml } from "@/lib/email/template-renderer";
import {
  createEmailEditorExtensions,
  EMAIL_COLOR_SWATCHES,
  QUICK_LINK_VARIABLES,
} from "./email-rich-editor-extensions";

export interface EmailRichTextEditorHandle {
  insertVariableToken: (token: string) => void;
}

interface EmailRichTextEditorProps {
  value: string;
  onChange: (nextHtml: string) => void;
  editorRef?: React.MutableRefObject<EmailRichTextEditorHandle | null>;
}

export function EmailRichTextEditor({
  value,
  onChange,
  editorRef,
}: EmailRichTextEditorProps) {
  const [sourceMode, setSourceMode] = React.useState(false);
  const [colorMenuOpen, setColorMenuOpen] = React.useState(false);
  const [linkPopoverOpen, setLinkPopoverOpen] = React.useState(false);
  const [linkUrlInput, setLinkUrlInput] = React.useState("");
  const sourceTextareaRef = React.useRef<HTMLTextAreaElement | null>(null);
  const lastEmittedRef = React.useRef<string>(value);

  const extensions = React.useMemo(
    () =>
      createEmailEditorExtensions(
        "Nhập nội dung thân thư email (khung banner cam & chân trang CIC tự động ghép kèm)...",
      ),
    [],
  );

  const editor = useEditor({
    extensions,
    content: value,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class:
          "cic-email-prosemirror min-h-[260px] max-h-[420px] overflow-y-auto px-4 py-3 text-[13.5px] leading-relaxed text-slate-800 focus:outline-none",
        "data-testid": "email-tiptap-editor",
      },
    },
    onUpdate({ editor: instance }) {
      const normalized = normalizeEmailTemplateHtml(instance.getHTML());
      lastEmittedRef.current = normalized;
      onChange(normalized);
    },
  });

  // Sync external updates (template switch / reset to default / source toggle)
  React.useEffect(() => {
    if (!editor) return;
    if (value === lastEmittedRef.current) return;
    lastEmittedRef.current = value;
    editor.commands.setContent(value, { emitUpdate: false });
  }, [editor, value]);

  // Register cursor-aware variable inserter for parent drawer pills
  React.useEffect(() => {
    if (!editorRef) return;
    editorRef.current = {
      insertVariableToken(token: string) {
        if (sourceMode) {
          const el = sourceTextareaRef.current;
          if (!el) {
            onChange(`${value}${token}`);
            return;
          }
          const start = el.selectionStart ?? value.length;
          const end = el.selectionEnd ?? value.length;
          const next = value.slice(0, start) + token + value.slice(end);
          lastEmittedRef.current = next;
          onChange(next);
          requestAnimationFrame(() => {
            el.focus();
            el.setSelectionRange(start + token.length, start + token.length);
          });
          return;
        }
        if (!editor) {
          onChange(`${value}${token}`);
          return;
        }
        editor.chain().focus().insertContent(token).run();
      },
    };
  }, [editor, editorRef, onChange, sourceMode, value]);

  function openLinkPopover() {
    if (!editor) return;
    const currentHref = (editor.getAttributes("link").href as string | undefined) ?? "";
    setLinkUrlInput(currentHref);
    setColorMenuOpen(false);
    setLinkPopoverOpen((prev) => !prev);
  }

  function applyLink(rawHref: string) {
    if (!editor) return;
    const trimmed = rawHref.trim();
    if (!trimmed) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      setLinkPopoverOpen(false);
      return;
    }
    editor
      .chain()
      .focus()
      .extendMarkRange("link")
      .setLink({ href: trimmed })
      .run();
    setLinkPopoverOpen(false);
  }

  function toggleSourceMode() {
    setColorMenuOpen(false);
    setLinkPopoverOpen(false);
    if (sourceMode && editor) {
      const normalized = normalizeEmailTemplateHtml(value);
      lastEmittedRef.current = normalized;
      editor.commands.setContent(normalized, { emitUpdate: false });
    }
    setSourceMode((prev) => !prev);
  }

  const toolBtn = (active: boolean) =>
    `inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
      active
        ? "bg-brand-50 text-brand-600 ring-1 ring-brand-200"
        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
    }`;

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white focus-within:border-brand-400 focus-within:ring-2 focus-within:ring-brand-500/20">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-200 bg-slate-50/90 px-2.5 py-2">
        <div className="flex flex-wrap items-center gap-0.5">
          <button
            type="button"
            disabled={sourceMode || !editor}
            onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
            title="Tiêu đề mục (H2)"
            aria-label="Tiêu đề mục"
            className={toolBtn(Boolean(editor?.isActive("heading", { level: 2 })))}
          >
            <Heading2 className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>

          <button
            type="button"
            disabled={sourceMode || !editor}
            onClick={() => editor?.chain().focus().toggleBold().run()}
            title="In đậm (Ctrl+B)"
            aria-label="In đậm"
            data-testid="tiptap-bold-btn"
            className={toolBtn(Boolean(editor?.isActive("bold")))}
          >
            <Bold className="h-3.5 w-3.5" strokeWidth={2} />
          </button>

          <button
            type="button"
            disabled={sourceMode || !editor}
            onClick={() => editor?.chain().focus().toggleItalic().run()}
            title="In nghiêng (Ctrl+I)"
            aria-label="In nghiêng"
            className={toolBtn(Boolean(editor?.isActive("italic")))}
          >
            <Italic className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>

          <button
            type="button"
            disabled={sourceMode || !editor}
            onClick={() => editor?.chain().focus().toggleUnderline().run()}
            title="Gạch chân (Ctrl+U)"
            aria-label="Gạch chân"
            className={toolBtn(Boolean(editor?.isActive("underline")))}
          >
            <UnderlineIcon className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>

          <span className="mx-1 h-4 w-px bg-slate-200" />

          {/* Text Color Picker */}
          <div className="relative">
            <button
              type="button"
              disabled={sourceMode || !editor}
              onClick={() => {
                setLinkPopoverOpen(false);
                setColorMenuOpen((prev) => !prev);
              }}
              title="Màu chữ"
              aria-label="Màu chữ"
              className={toolBtn(colorMenuOpen)}
            >
              <Palette className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
            {colorMenuOpen ? (
              <div className="absolute left-0 top-8 z-20 flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white p-2 shadow-lg">
                {EMAIL_COLOR_SWATCHES.map((swatch) => (
                  <button
                    key={swatch.hex}
                    type="button"
                    title={swatch.label}
                    aria-label={swatch.label}
                    onClick={() => {
                      editor?.chain().focus().setColor(swatch.hex).run();
                      setColorMenuOpen(false);
                    }}
                    className={`h-5 w-5 rounded-full border border-slate-200 transition-transform hover:scale-110 ${swatch.swatchClass}`}
                  />
                ))}
              </div>
            ) : null}
          </div>

          <span className="mx-1 h-4 w-px bg-slate-200" />

          <button
            type="button"
            disabled={sourceMode || !editor}
            onClick={() => editor?.chain().focus().setTextAlign("left").run()}
            title="Căn trái"
            aria-label="Căn trái"
            className={toolBtn(Boolean(editor?.isActive({ textAlign: "left" })))}
          >
            <AlignLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>

          <button
            type="button"
            disabled={sourceMode || !editor}
            onClick={() => editor?.chain().focus().setTextAlign("center").run()}
            title="Căn giữa"
            aria-label="Căn giữa"
            className={toolBtn(Boolean(editor?.isActive({ textAlign: "center" })))}
          >
            <AlignCenter className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>

          <button
            type="button"
            disabled={sourceMode || !editor}
            onClick={() => editor?.chain().focus().setTextAlign("right").run()}
            title="Căn phải"
            aria-label="Căn phải"
            className={toolBtn(Boolean(editor?.isActive({ textAlign: "right" })))}
          >
            <AlignRight className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>

          <span className="mx-1 h-4 w-px bg-slate-200" />

          <button
            type="button"
            disabled={sourceMode || !editor}
            onClick={() => editor?.chain().focus().toggleBulletList().run()}
            title="Danh sách gạch đầu dòng"
            aria-label="Danh sách gạch đầu dòng"
            className={toolBtn(Boolean(editor?.isActive("bulletList")))}
          >
            <List className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>

          <button
            type="button"
            disabled={sourceMode || !editor}
            onClick={() => editor?.chain().focus().toggleOrderedList().run()}
            title="Danh sách đánh số"
            aria-label="Danh sách đánh số"
            className={toolBtn(Boolean(editor?.isActive("orderedList")))}
          >
            <ListOrdered className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>

          <button
            type="button"
            disabled={sourceMode || !editor}
            onClick={() => editor?.chain().focus().toggleBlockquote().run()}
            title="Khung trích dẫn nổi bật"
            aria-label="Khung trích dẫn"
            className={toolBtn(Boolean(editor?.isActive("blockquote")))}
          >
            <Quote className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>

          <button
            type="button"
            disabled={sourceMode || !editor}
            onClick={() => editor?.chain().focus().setHorizontalRule().run()}
            title="Đường kẻ ngang phân tách"
            aria-label="Đường kẻ ngang"
            className={toolBtn(false)}
          >
            <Minus className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>

          <span className="mx-1 h-4 w-px bg-slate-200" />

          <button
            type="button"
            disabled={sourceMode || !editor}
            onClick={openLinkPopover}
            title="Chèn hoặc sửa liên kết"
            aria-label="Chèn liên kết"
            data-testid="tiptap-link-btn"
            className={toolBtn(Boolean(editor?.isActive("link")) || linkPopoverOpen)}
          >
            <Link2 className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>

          {editor?.isActive("link") ? (
            <button
              type="button"
              disabled={sourceMode}
              onClick={() => editor.chain().focus().unsetLink().run()}
              title="Gỡ liên kết"
              aria-label="Gỡ liên kết"
              className={toolBtn(false)}
            >
              <Unlink className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          ) : null}

          <button
            type="button"
            disabled={sourceMode || !editor}
            onClick={() =>
              editor?.chain().focus().clearNodes().unsetAllMarks().run()
            }
            title="Xóa định dạng"
            aria-label="Xóa định dạng"
            className={toolBtn(false)}
          >
            <RemoveFormatting className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>

          <span className="mx-1 h-4 w-px bg-slate-200" />

          <button
            type="button"
            disabled={sourceMode || !editor?.can().undo()}
            onClick={() => editor?.chain().focus().undo().run()}
            title="Hoàn tác (Ctrl+Z)"
            aria-label="Hoàn tác"
            className={`${toolBtn(false)} disabled:opacity-35`}
          >
            <Undo2 className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>

          <button
            type="button"
            disabled={sourceMode || !editor?.can().redo()}
            onClick={() => editor?.chain().focus().redo().run()}
            title="Làm lại (Ctrl+Y)"
            aria-label="Làm lại"
            className={`${toolBtn(false)} disabled:opacity-35`}
          >
            <Redo2 className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Toggle Raw HTML Source Mode for IT */}
        <button
          type="button"
          onClick={toggleSourceMode}
          data-testid="tiptap-source-toggle"
          className={`inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-semibold transition-colors ${
            sourceMode
              ? "bg-brand-50 text-brand-700 ring-1 ring-brand-200"
              : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          }`}
        >
          <Code2 className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span>{sourceMode ? "Trở về Soạn trực quan" : "Mã HTML"}</span>
        </button>
      </div>

      {/* Inline Link Editor Popover (zero window.prompt) */}
      {linkPopoverOpen && !sourceMode ? (
        <div
          className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-brand-50/40 px-3 py-2"
          data-testid="tiptap-link-popover"
        >
          <input
            type="text"
            value={linkUrlInput}
            onChange={(e) => setLinkUrlInput(e.target.value)}
            placeholder="https://... hoặc {{portalUrl}}"
            className="input-cic h-8 min-w-[200px] flex-1 bg-white text-xs"
            data-testid="tiptap-link-input"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                applyLink(linkUrlInput);
              }
            }}
          />
          <div className="flex flex-wrap items-center gap-1">
            {QUICK_LINK_VARIABLES.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setLinkUrlInput(item.value)}
                className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:border-brand-300 hover:text-brand-700"
              >
                {item.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => applyLink(linkUrlInput)}
            className="btn-primary-cic h-8 px-3 text-xs"
            data-testid="tiptap-link-apply-btn"
          >
            Áp dụng
          </button>
        </div>
      ) : null}

      {/* Editor Body or Raw HTML Fallback */}
      {sourceMode ? (
        <textarea
          ref={sourceTextareaRef}
          rows={12}
          value={value}
          onChange={(e) => {
            lastEmittedRef.current = e.target.value;
            onChange(e.target.value);
          }}
          className="block w-full resize-y bg-slate-50 px-3.5 py-3 text-xs leading-relaxed text-slate-800 focus:bg-white focus:outline-none"
          data-testid="email-raw-html-textarea"
        />
      ) : (
        <EditorContent editor={editor} />
      )}
    </div>
  );
}
