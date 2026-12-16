import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";

import { getVisitor } from "@/lib/auth/session";
import { getAbout } from "@/lib/content";
import { parseTheme, themeAttributes } from "@/lib/theme";

import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  axes: ["opsz"],
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export function generateMetadata(): Metadata {
  const about = getAbout();
  const name = about.name;
  return {
    title: { default: name, template: `%s · ${name}` },
    description: `${name}'s portfolio. Ask the assistant about their work.`,
    robots: { index: false, follow: false },
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  /* The visitor's theme (restyle_view) is rendered on the server, so there's
     no flash of the default look. Signed-out pages get the default. */
  const visitor = await getVisitor().catch(() => null);
  const { style, ...attrs } = themeAttributes(parseTheme(visitor?.theme));
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${inter.variable} h-full antialiased`}
      style={style as React.CSSProperties}
      {...attrs}
    >
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
