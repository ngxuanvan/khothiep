import type { Metadata } from "next";
import { Be_Vietnam_Pro, Lora } from "next/font/google";
import { MotionGate } from "@/components/motion-gate";
import "./globals.css";

const beVietnamPro = Be_Vietnam_Pro({
  variable: "--font-text",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const lora = Lora({
  variable: "--font-display",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "KhoThiệp — Tạo thiệp cưới online tinh tế bằng tiếng Việt",
    template: "%s | KhoThiệp",
  },
  description:
    "Tự tạo thiệp cưới online bằng tiếng Việt trong vài phút. Gửi lời mời qua một đường dẫn, nhận xác nhận tham dự (RSVP) và lưu giữ lời chúc ngày vui.",
  metadataBase: new URL("http://127.0.0.1:3001"),
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      data-scroll-behavior="smooth"
      className={`${beVietnamPro.variable} ${lora.variable}`}
    >
      <body className="min-h-screen bg-white text-[#1c171a] antialiased selection:bg-brand-contrast selection:text-white">
        <a
          href="#noi-dung-chinh"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[1100] focus:rounded-full focus:bg-brand-contrast focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
        >
          Chuyển đến nội dung chính
        </a>
        <MotionGate />
        {children}
      </body>
    </html>
  );
}
