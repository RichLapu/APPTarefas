import type { Metadata, Viewport } from "next";
import { Lexend } from "next/font/google";
import "./globals.css";

const lexend = Lexend({ variable: "--font-lexend", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Nossas Tarefas", template: "%s · Nossas Tarefas" },
  description: "Tarefas domésticas divididas entre a família, com pontos e conquistas.",
  applicationName: "Nossas Tarefas",
  appleWebApp: { capable: true, title: "Nossas Tarefas", statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#2563eb",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${lexend.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col text-slate-900">{children}</body>
    </html>
  );
}
