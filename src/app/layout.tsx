import type { Metadata } from "next";
import { DM_Sans, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { AppErrorBoundary } from "@/components/providers/app-error-boundary";
import { AuthWorkspaceProvider } from "@/components/providers/auth-workspace-provider";
import { BriefsProvider } from "@/components/providers/briefs-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-dm-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "BriefReady — Turn Unclear Client Requests into Clear Project Requirements",
  description:
    "AI-powered requirement intelligence and project briefing platform for freelancers, clients, and software agencies.",
  openGraph: {
    title: "BriefReady — Requirement Intelligence for Software Teams",
    description:
      "Stop guessing what your clients actually want. Extract confirmed, unclear, and missing requirements with verifiable evidence and prioritized clarification questions.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${dmSans.variable} ${jetbrainsMono.variable} h-full`}
      suppressHydrationWarning
    >
      <body className="min-h-full bg-background text-foreground font-sans antialiased">
        <ThemeProvider>
          <AppErrorBoundary>
            <AuthWorkspaceProvider>
              <BriefsProvider>{children}</BriefsProvider>
            </AuthWorkspaceProvider>
          </AppErrorBoundary>
        </ThemeProvider>
      </body>
    </html>
  );
}
