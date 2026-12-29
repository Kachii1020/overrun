import type { Metadata, Viewport } from "next";
import "@fontsource-variable/schibsted-grotesk";
import "./globals.css";

export const metadata: Metadata = {
  title: "Overrun",
  description: "Time a team talk, split the cut fairly, and re-split it live when someone runs late.",
};
export const viewport: Viewport = { themeColor: "#e9ecf7" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
