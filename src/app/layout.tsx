import type { Metadata } from "next";
import { Familjen_Grotesk, Instrument_Serif } from "next/font/google";
import "./globals.css";

const display = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-display",
  display: "swap",
});

const sans = Familjen_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.aarize.in"),
  title: {
    default: "Aarize South Drive · 3D tour · Sector 69, Gurugram",
    template: "%s · Aarize South Drive",
  },
  description:
    "3D tour of Aarize South Drive, Sector 69, Gurugram: the 41 SCO plots from the architect's site plan, the neighbouring societies, the road network and 3, 5 and 8 km catchment rings.",
  openGraph: {
    type: "website",
    siteName: "Aarize Group",
    images: ["/renders/aerial-day.webp"],
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable}`}>
      <body>
        <main id="main">{children}</main>
      </body>
    </html>
  );
}
