import type { Metadata } from "next";
import localFont from "next/font/local";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import "./header/header.css";
import "./footer/footer.css";
import SiteHeader from "./header/SiteHeader";
import SiteFooter from "./footer/SiteFooter";
import CartDrawer from "./cart/CartDrawer";
import { getNavigationData, type NavigationData } from "./catalog.server";

export const instant = false;

const optika = localFont({
  src: [
    { path: "../Optika/Optika-Regular.otf", weight: "400", style: "normal" },
    { path: "../Optika/Optika-Medium.otf", weight: "500", style: "normal" },
    { path: "../Optika/Optika-SemiBold.otf", weight: "600", style: "normal" },
    { path: "../Optika/Optika-Bold.otf", weight: "700", style: "normal" },
  ],
  variable: "--font-optika",
  display: "swap",
});

export const metadata: Metadata = { title: "MONTAGEPK", description: "Thoughtfully selected everyday essentials." };
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const navigation: NavigationData = await getNavigationData().catch(() => ({ brand: "MONTAGEPK", categories: [], features: [], products: [], hasFeatured: false }));
  return <html lang="en" className={optika.variable}><body><SiteHeader data={navigation} />{children}<SiteFooter navigation={navigation} /><CartDrawer /><Analytics /></body></html>;
}
