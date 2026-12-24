import "@fontsource/bowlby-one/400.css";
import "@fontsource/atkinson-hyperlegible/400.css";
import "@fontsource/atkinson-hyperlegible/700.css";
import "./page.css";

export const metadata = {
  metadataBase: new URL("https://anudeepb.tech"), title: "Not Filed", description: "Dallas County: see if a homestead exemption is on record for your home." };
export const viewport = { themeColor: "#16120E" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body>{children}</body></html>);
}
