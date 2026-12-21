import type { Metadata } from "next";
import "./globals.css";
import "./workspace.css";
import "./hero-motion.css";
import "./color-motion.css";
import "./motion.css";
import Motion from "./motion";

export const metadata: Metadata = {
  title: "FRAME / Student Film Challenge",
  description: "Make a short film. Share a new perspective.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <Motion />
        {children}
      </body>
    </html>
  );
}