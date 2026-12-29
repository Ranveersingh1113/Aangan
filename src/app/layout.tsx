import "@fontsource-variable/dm-sans";
import "@fontsource-variable/fraunces";
import "./style.css";
export const metadata = {
  title: "Aangan — Family Radio",
  description: "A private voice channel for every home in your family.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
