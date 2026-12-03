import type { Metadata } from "next";
import "./globals.css";
import { Nav } from "./ui.tsx";

export const metadata: Metadata = {
  title: "RxShield",
  description: "Privacy-first e-prescriptions with single-use dispensing on Sethu (hackathon demo, test data only)",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Nav />
        {children}
        <footer className="mx-auto max-w-6xl px-4 pb-8 pt-4 text-xs text-slate-500">
          Hackathon demo. Test data only. Drug clash rules are a small demo set, not clinical advice.
        </footer>
      </body>
    </html>
  );
}
