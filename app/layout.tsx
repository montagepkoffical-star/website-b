import type { Metadata } from "next";
import localFont from "next/font/local";
import Script from "next/script";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import "./header/header.css";
import "./footer/footer.css";
import SiteHeader from "./header/SiteHeader";
import SiteFooter from "./footer/SiteFooter";
import CartDrawer from "./cart/CartDrawer";
import { MetaPixel } from "./meta-pixel";
import StorefrontShell from "./StorefrontShell";
import WhatsappFloat from "./WhatsappFloat";
import { getNavigationData, type NavigationData } from "./catalog.server";

const DEFAULT_WHATSAPP_URL = "https://api.whatsapp.com/message/FRZGQ24OKTLFJ1?autoload=1&app_absent=0";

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
  const whatsappHref = navigation.whatsappUrl || (navigation.whatsappNumber ? `https://wa.me/${navigation.whatsappNumber}?text=${encodeURIComponent("Hello, I need help with a product or order.")}` : DEFAULT_WHATSAPP_URL);
  return <html lang="en" className={optika.variable}><body>
    <Script id="google-tag-manager" strategy="afterInteractive">{`
      (function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
      new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
      j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;
      j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;
      f.parentNode.insertBefore(j,f);
      })(window,document,'script','dataLayer','GTM-W6JBCMFV');
    `}</Script>
    <noscript><iframe src="https://www.googletagmanager.com/ns.html?id=GTM-W6JBCMFV" height="0" width="0" style={{ display: "none", visibility: "hidden" }} title="Google Tag Manager" /></noscript>
    <Script id="microsoft-clarity" strategy="lazyOnload">{`
      (function(c,l,a,r,i,t,y){
        c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
        t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
        y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
      })(window,document,"clarity","script","102678nybsn");
    `}</Script>
    <StorefrontShell
      header={<SiteHeader data={navigation} />}
      footer={<SiteFooter navigation={navigation} />}
      extras={<><CartDrawer /><WhatsappFloat href={whatsappHref} /><Analytics /><MetaPixel /></>}
    >{children}</StorefrontShell>
  </body></html>;
}

