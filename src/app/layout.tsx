import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/Providers";

export const metadata: Metadata = {
  title: "ELEKTRA CREDITS · Team Elektra, RVCE",
  description:
    "Member Intelligence & Contribution Management Platform for Team Elektra (RVCE).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-elektra-bg font-sans text-white antialiased selection:bg-elektra-purple selection:text-white">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
