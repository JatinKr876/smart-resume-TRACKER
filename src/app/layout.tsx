import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Smart Resume & Interview Preparation Assistant",
  description:
    "Analyze your resume against ATS standards, structure technical projects, and practice personalized technical & HR interviews.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-zinc-50 text-zinc-950 font-sans">
        {children}
      </body>
    </html>
  );
}
