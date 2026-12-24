import type { Metadata, Viewport } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import "@fontsource/ibm-plex-sans-arabic/400.css";
import "@fontsource/ibm-plex-sans-arabic/500.css";
import "@fontsource/ibm-plex-sans-arabic/600.css";
import "@fontsource/ibm-plex-sans-arabic/700.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "KinAtlas | Family Tree",
  description:
    "Private multi-generation family tree with multi-dimension branches, member profiles, and relationship finder in English, French, and Arabic.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0f0e" },
  ],
  width: "device-width",
  initialScale: 1,
};

const THEME_INIT_SCRIPT = `(function(){try{var k='kinatlas_theme_v1';var p=localStorage.getItem(k)||'system';var d=p==='dark'||(p==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;r.classList.toggle('dark',d);r.style.colorScheme=d?'dark':'light';var lk='kinatlas_locale_v1';var sp=new URLSearchParams(window.location.search).get('lang');var l=(sp==='ar'||sp==='fr'||sp==='en')?sp:localStorage.getItem(lk);if(!l){var nav=(navigator.languages&&navigator.languages[0])||navigator.language||'en';var low=nav.toLowerCase();l=low.startsWith('ar')?'ar':low.startsWith('fr')?'fr':'en';}r.lang=l;r.dir=l==='ar'?'rtl':'ltr';}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      dir="ltr"
      suppressHydrationWarning
      className={`${GeistSans.variable} ${GeistMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-[100dvh] bg-white text-[#111827] antialiased selection:bg-[#14533c]/20 selection:text-[#14533c] dark:bg-[#0b0f0e] dark:text-[#f3f4f6] dark:selection:bg-[#34d399]/25 dark:selection:text-[#a7f3d0]">
        {children}
      </body>
    </html>
  );
}
