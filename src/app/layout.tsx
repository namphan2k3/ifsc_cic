import type { Metadata } from "next";
import { Roboto } from "next/font/google";
import { siteConfig } from "@/config/site";
import { ToastProvider } from "@/components/ui/toast-provider";
import "./globals.css";

const roboto = Roboto({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "700"],
  display: "swap",
  variable: "--font-roboto",
});

export const metadata: Metadata = {
  title: siteConfig.adminTitle,
  description: siteConfig.companyFullName,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={`${roboto.variable} ${roboto.className}`}>
      <body className="min-h-screen bg-slate-50 font-sans tabular-nums text-slate-900 antialiased">
        {children}
        <ToastProvider />
      </body>
    </html>
  );
}
