import type { Metadata } from "next";
import "./globals.css";
import "./mobile.css";
import "./brand-themes.css";

export const metadata: Metadata = {
  title: "Prayas Adhyayan Chakra | PACB",
  description: "Fostering social justice through education and cultural preservation in Bokakhat, Assam."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
