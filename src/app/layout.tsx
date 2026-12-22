import "@fontsource-variable/noto-sans-arabic";
import "@fontsource-variable/manrope";
import "./globals.css";
export const metadata = {
  title: "Orvyn — بوصلتك الاجتماعية",
  description: "اكتشف، شارك، وتواصل مع مجتمعاتك",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon-192.png", apple: "/icon-192.png" },
  appleWebApp: { capable: true, title: "Orvyn", statusBarStyle: "default" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body>{children}<script dangerouslySetInnerHTML={{__html:"if('serviceWorker' in navigator){window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js'))}"}} /></body>
    </html>
  );
}

export const viewport = { themeColor: "#6366f1", width: "device-width", initialScale: 1 };
