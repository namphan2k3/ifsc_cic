import type { Metadata } from "next";
import { siteConfig } from "@/config/site";
import { ToastProvider } from "@/components/ui/toast-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: siteConfig.adminTitle,
  description: siteConfig.companyFullName,
  icons: {
    icon: "/favicon.ico",
    shortcut: "/favicon.ico",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body className="min-h-screen bg-slate-50 font-sans tabular-nums text-slate-900 antialiased">
        {children}
        <ToastProvider />
      </body>
    </html>
  );
}
