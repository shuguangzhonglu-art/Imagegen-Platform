import type { Metadata } from "next";

import { ensureRuntimeSetup, startTaskWorker } from "@/lib/bootstrap";

import "./globals.css";

export const metadata: Metadata = {
  title: "Flux Image",
  description: "面向普通用户的 AI 图片生成网站",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await ensureRuntimeSetup();
  startTaskWorker();

  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
