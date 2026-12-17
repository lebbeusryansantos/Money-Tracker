import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/lib/auth";
import { ExpensesProvider } from "@/components/ExpensesProvider";
import AppShell from "@/components/AppShell";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const viewport: Viewport = {
  themeColor: "#EAF1FB",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export const metadata: Metadata = {
  title: "Tracker — Daily Expense Tracker",
  description:
    "Refined iOS 18 glassmorphic daily expense tracker with customizable themes, statistics, PDF/Excel reports, and real-time Supabase cloud sync.",
  icons: {
    icon: "/favicon.ico",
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
      data-theme="sky-glass"
      className={`${inter.variable} antialiased`}
    >
      <body className="min-h-screen font-sans antialiased selection:bg-[#007AFF]/20 selection:text-[#007AFF] dark:selection:text-[#0A84FF] transition-colors duration-300">
        <AuthProvider>
          <ExpensesProvider>
            <AppShell>{children}</AppShell>
          </ExpensesProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
