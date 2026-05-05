import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "KickTalk",
  description: "聞く、解く、話す",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
