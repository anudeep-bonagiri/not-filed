import "@fontsource/courier-prime/400.css";
import "@fontsource/courier-prime/700.css";
import "@fontsource-variable/public-sans";
import "./page.css";

export const metadata = { title: "Not Filed", description: "Dallas County: see if a homestead exemption is on record for your home." };
export const viewport = { themeColor: "#E0C48C" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body>{children}</body></html>);
}
