import type { Metadata } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";

export const metadata: Metadata = {
  title: "LernRaum A1 — Bahasa Jerman 4-Stage Pipeline",
  description:
    "Aplikasi belajar Bahasa Jerman A1 berbasis 4-Stage Pipeline (Pattern Injection, Slot Drill, Listening & Shadowing, Boss Fight Roleplay).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Archivo:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Red+Hat+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block"
          rel="stylesheet"
        />
      </head>
      <body className="bg-light-background dark:bg-dark-background text-light-on-background dark:text-dark-on-background font-body antialiased selection:bg-light-primary-container selection:text-light-on-primary-container">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
