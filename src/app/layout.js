import "./globals.css";
import { Outfit, JetBrains_Mono } from "next/font/google";

const outfitFont = Outfit({ 
  subsets: ["latin"], 
  variable: "--font-sans", 
  display: "swap", 
  weight: ["300", "400", "500", "600", "700", "800", "900"] 
});

const jbMono = JetBrains_Mono({ 
  subsets: ["latin"], 
  variable: "--font-mono", 
  display: "swap", 
  weight: ["300", "400", "500"] 
});

// Tela de abertura do app no iPhone: uma imagem por tamanho de tela (largura, altura, densidade)
const TELAS_IPHONE = [
  [375, 667, 2], [414, 896, 2], [375, 812, 3], [414, 896, 3], [390, 844, 3], [428, 926, 3],
  [393, 852, 3], [430, 932, 3], [402, 874, 3], [420, 912, 3], [440, 956, 3],
];
const startupImage = TELAS_IPHONE.map(([w, h, r]) => ({
  url: `/splash/${w}x${h}-${r}.png`,
  media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait)`,
}));

export const metadata = {
  title: "Daily · Guida",
  description: "Tarefas do dia",
  manifest: "/manifest.json",
  icons: { icon: "/icon-192.png", apple: { url: "/apple-touch-icon.png", sizes: "180x180" } },
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Daily", startupImage },
  other: { "mobile-web-app-capable": "yes" },
};

export const viewport = { themeColor: "#0a0d14", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR" className={`${outfitFont.variable} ${jbMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
