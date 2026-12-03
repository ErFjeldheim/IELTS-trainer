import type { Metadata } from "next";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { TrainingModeProvider } from "@/components/TrainingModeContext";

export const metadata: Metadata = {
  title: "IELTS Academic Trainer — Target Band 6.5+",
  description:
    "Personal IELTS Academic preparation platform with AI Writing & Speaking evaluation, timed Reading & Listening exams, and Academic Vocabulary bank.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900">
        <TrainingModeProvider>
          <Navbar />
          <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
            {children}
          </main>
        </TrainingModeProvider>
      </body>
    </html>
  );
}
