import { Extension, Mark, Node, mergeAttributes, type AnyExtension } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyle } from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import Placeholder from "@tiptap/extension-placeholder";

export interface EmailColorSwatch {
  label: string;
  hex: string;
  swatchClass: string;
}

export const EMAIL_COLOR_SWATCHES: readonly EmailColorSwatch[] = [
  { label: "Đen xám mặc định", hex: "#1e293b", swatchClass: "bg-slate-800" },
  { label: "Cam thương hiệu CIC", hex: "#ea580c", swatchClass: "bg-brand-600" },
  { label: "Xanh dương liên kết", hex: "#0284c7", swatchClass: "bg-sky-600" },
  { label: "Xanh lá xác nhận", hex: "#059669", swatchClass: "bg-emerald-600" },
  { label: "Đỏ cảnh báo", hex: "#e11d48", swatchClass: "bg-rose-600" },
  { label: "Xám ghi chú", hex: "#64748b", swatchClass: "bg-slate-500" },
] as const;

export const QUICK_LINK_VARIABLES: ReadonlyArray<{ label: string; value: string }> = [
  { label: "Cổng Khách hàng", value: "{{portalUrl}}" },
  { label: "Tra cứu QR NĐ 30", value: "{{verifyUrl}}" },
  { label: "Đặt lại mật khẩu", value: "{{resetUrl}}" },
];

/**
 * Preserves inline `style="..."` on email-safe block & link nodes so existing
 * corporate CTA links, headings, and paragraph spacing survive rich-text round trips.
 */
const EmailStylePreserver = Extension.create({
  name: "emailStylePreserver",
  addGlobalAttributes() {
    return [
      {
        types: ["paragraph", "heading", "blockquote", "link"],
        attributes: {
          style: {
            default: null,
            parseHTML: (el) => el.getAttribute("style"),
            renderHTML: (attrs) =>
              attrs.style ? { style: String(attrs.style) } : {},
          },
        },
      },
    ];
  },
});

/**
 * Preserves styled `<div style="...">` boxes (OTP container, Portal Welcome card,
 * CTA button wrapper, CIC reply callout) during rich-text editing.
 */
const EmailDivBlock = Node.create({
  name: "emailDivBlock",
  group: "block",
  content: "block*",
  defining: true,
  addAttributes() {
    return {
      style: {
        default: null,
        parseHTML: (el) => el.getAttribute("style"),
        renderHTML: (attrs) =>
          attrs.style ? { style: String(attrs.style) } : {},
      },
    };
  },
  parseHTML() {
    return [{ tag: "div[style]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes), 0];
  },
});

/**
 * Preserves styled inline `<span style="...">` badges (e.g. OTP 6-digit pill).
 */
const EmailInlineSpan = Mark.create({
  name: "emailInlineSpan",
  addAttributes() {
    return {
      style: {
        default: null,
        parseHTML: (el) => el.getAttribute("style"),
        renderHTML: (attrs) =>
          attrs.style ? { style: String(attrs.style) } : {},
      },
    };
  },
  parseHTML() {
    return [
      {
        tag: "span[style]",
        getAttrs: (el) => {
          if (typeof el === "string") return false;
          const style = el.getAttribute("style") ?? "";
          // Let TextStyle/Color handle simple color-only spans to avoid duplicate marks
          if (/^\s*color\s*:\s*[^;]+;?\s*$/i.test(style)) return false;
          return { style };
        },
      },
    ];
  },
  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes(HTMLAttributes), 0];
  },
});

export function createEmailEditorExtensions(placeholderText: string): AnyExtension[] {
  return [
    StarterKit.configure({
      heading: { levels: [2, 3] },
      link: false,
      underline: false,
    }),
    Underline,
    Link.configure({
      openOnClick: false,
      autolink: false,
      HTMLAttributes: {
        rel: "noopener noreferrer",
      },
    }),
    TextStyle,
    Color,
    TextAlign.configure({
      types: ["heading", "paragraph"],
    }),
    Placeholder.configure({
      placeholder: placeholderText,
    }),
    EmailStylePreserver,
    EmailDivBlock,
    EmailInlineSpan,
  ];
}
