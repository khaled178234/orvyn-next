import "@fontsource-variable/noto-sans-arabic";
import "@fontsource-variable/inter";
import "./globals.css";
import I18n from "./i18n";
export const metadata = {
  title: "Orvyn | صفحتك، بوصلتك، قواعدك",
  description: "مجتمعات وقصص ومنشورات تختار ترتيبها بنفسك",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html dir="rtl" lang="ar">
      <body>{children}<I18n /></body>
    </html>
  );
}
