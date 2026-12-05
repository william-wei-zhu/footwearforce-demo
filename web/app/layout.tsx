import type { Metadata } from "next";
import { Montserrat } from "next/font/google";
import copy from "@/content/copy.json";
import { AssistantPanel } from "@/components/assistant-panel";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { Shell } from "@/components/shell";
import "./globals.css";

const montserrat = Montserrat({ variable: "--font-montserrat", subsets: ["latin"], weight: ["500", "600", "700", "800"] });

export const metadata: Metadata = {
  metadataBase: new URL("https://footwearforce.space"),
  title: { default: `FootwearForce: ${copy.tagline}`, template: "%s | FootwearForce" },
  description: copy.tagline,
  openGraph: { title: "FootwearForce", description: copy.tagline, siteName: "FootwearForce", type: "website" },
  twitter: { card: "summary_large_image", title: "FootwearForce", description: copy.tagline },
};

// Applies the saved theme before the first paint, so the page never flashes the wrong one.
const themeScript = `try{var t=localStorage.getItem("ff-theme")||"system";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d)}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${montserrat.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full">
        <Shell>
          <Header />
          <main className="flex-1">{children}</main>
          <Footer />
        </Shell>
        <AssistantPanel />
      </body>
    </html>
  );
}
