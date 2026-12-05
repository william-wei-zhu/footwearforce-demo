import type { Metadata } from "next";
import { Inter } from "next/font/google";
import copy from "@/content/copy.json";
import { AssistantPanel } from "@/components/assistant-panel";
import { ChatLauncher } from "@/components/chat-launcher";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { Shell } from "@/components/shell";
import { Tour } from "@/components/tour";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL("https://footwearforce.space"),
  title: { default: `FootwearForce: ${copy.tagline}`, template: "%s | FootwearForce" },
  description: copy.tagline,
  openGraph: { title: "FootwearForce", description: copy.tagline, siteName: "FootwearForce", type: "website" },
  twitter: { card: "summary_large_image", title: "FootwearForce", description: copy.tagline },
};

// Applies the saved theme before the first paint, so the page never flashes the wrong one, and on
// wide screens reserves room for the assistant panel, which is open unless the visitor closed it.
const themeScript = `try{var t=localStorage.getItem("ff-theme")||"system";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);if(innerWidth>=1024&&localStorage.getItem("ff-assistant")!=="closed"){var w=Math.max(340,Math.min(780,Math.round(innerWidth*0.6),Number(localStorage.getItem("ff-side-2"))||560));document.documentElement.style.setProperty("--side-open",w+"px")}}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full">
        <Shell>
          <Header />
          <main className="flex-1">{children}</main>
          <Footer />
        </Shell>
        <ChatLauncher />
        <AssistantPanel />
        <Tour />
      </body>
    </html>
  );
}
