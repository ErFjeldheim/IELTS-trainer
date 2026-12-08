import type { Metadata } from "next";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { ThemeProvider } from "@/components/ThemeContext";
import { TrainingModeProvider } from "@/components/TrainingModeContext";

export const metadata: Metadata = {
  title: "IELTS Academic Trainer — Target Band 6.5+",
  description:
    "Personal IELTS Academic preparation platform with AI Writing & Speaking evaluation, timed Reading & Listening exams, and Academic Vocabulary bank.",
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("ielts_theme");var d=t==="dark"||(t!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);document.documentElement.style.colorScheme=d?"dark":"light";}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-slate-50 text-slate-900 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">
        <ThemeProvider>
          <TrainingModeProvider>
            <Navbar />
            <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
              {children}
            </main>
          </TrainingModeProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
