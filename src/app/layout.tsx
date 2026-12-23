import { Analytics } from "@vercel/analytics/next";
import localFont from "next/font/local";
import BackButton from "~/components/back-button";
import ContentWrapper from "~/components/content-wrapper";
import { createMetadata } from "~/lib/metadata";
import "~/styles/globals.css";

// Apple devices use SF Pro, which they already have. Inter is only downloaded by
// the others, so it isn't preloaded.
const inter = localFont({
  src: [
    {
      path: "../../node_modules/inter-ui/variable/InterVariable.woff2",
      style: "normal",
    },
    {
      path: "../../node_modules/inter-ui/variable/InterVariable-Italic.woff2",
      style: "italic",
    },
  ],
  variable: "--font-inter",
  display: "swap",
  weight: "100 900",
  preload: false,
});

export const metadata = createMetadata({ path: "/" });

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={inter.variable}>
      <body>
        <main className="min-h-screen bg-neutral-50 font-sans text-neutral-900 antialiased">
          <ContentWrapper>
            <BackButton />
            {children}
          </ContentWrapper>
        </main>
        <Analytics />
      </body>
    </html>
  );
}
