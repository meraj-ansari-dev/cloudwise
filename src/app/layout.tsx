import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { Providers } from "@/components/shared/theme-provider";
import { WorkloadProvider } from "@/components/shared/workload-context";
import { AppShell } from "@/components/layout/app-shell";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "CloudWise — Intelligent Cloud Service Model & Cost Advisor",
  description:
    "Evaluate cloud service and deployment models, compare ABES Cloud costs in INR, simulate 24-hour elastic scaling, optimize hybrid pricing, and analyze break-even costs.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body className="font-sans antialiased">
        <Providers>
          <WorkloadProvider>
            <AppShell>{children}</AppShell>
          </WorkloadProvider>
        </Providers>
      </body>
    </html>
  );
}
