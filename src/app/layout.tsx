import type { Metadata, Viewport } from "next";
import { Host_Grotesk } from "next/font/google";
import "./globals.css";
import { SCRIPT_TEMA } from "@/lib/tema";

const host = Host_Grotesk({ variable: "--font-host", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Nossas Tarefas", template: "%s · Nossas Tarefas" },
  description: "Tarefas domésticas divididas entre a família, com pontos e conquistas.",
  applicationName: "Nossas Tarefas",
  appleWebApp: { capable: true, title: "Nossas Tarefas", statusBarStyle: "default" },
  icons: {
    icon: [
      { url: "/icons/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#f8f8f8",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: o script de tema muda data-tema antes do React hidratar
    <html lang="pt-BR" className={`${host.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
      </head>
      <body className="min-h-full flex flex-col text-slate-900">{children}</body>
    </html>
  );
}
