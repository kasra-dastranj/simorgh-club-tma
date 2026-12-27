import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "@fontsource-variable/estedad";
import "./globals.css";

export const metadata: Metadata = {
  title: "باشگاه کوهنوردی سیمرغ | سامانه ثبت صعود و طرح سیمرغ",
  description:
    "مینی‌اپ تلگرام باشگاه کوهنوردی سیمرغ — ثبت صعود با فایل GPX، طرح سیمرغ ۳۱ قله ایران، نشان‌های افتخار، لیدربورد و مدیریت برنامه‌های باشگاه",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#0a0d12",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fa" dir="rtl" className="dark">
      <body className="font-sans bg-[#0a0d12] text-[#f5f3ee] antialiased">
        <Script
          src="https://telegram.org/js/telegram-web-app.js"
          strategy="beforeInteractive"
        />
        {children}
      </body>
    </html>
  );
}
