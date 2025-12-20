import type { Metadata } from "next";
import { Nunito, Quicksand } from "next/font/google";
import "./globals.css";

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
  weight: ["400", "700"],
});

const quicksand = Quicksand({
  variable: "--font-quicksand",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

import Header from "@/components/Header";

export const metadata: Metadata = {
  title: "DreamBees v9",
  description: "A retro-style video sharing platform",
};

import { AuthProvider } from "@/context/AuthContext";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${nunito.variable} ${quicksand.variable} antialiased`}
      >
        <AuthProvider>
          <Header />
          <main className="container mx-auto px-4 pb-12">
            {children}
          </main>
        </AuthProvider>
      </body>
    </html>
  );
}
