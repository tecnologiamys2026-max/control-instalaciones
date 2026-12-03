import "./globals.css";

export const metadata = {
  title: "Control de Instalaciones | Bot IA & Mensajería",
  description:
    "Sistema de control de instalaciones, checklist de pasos por cliente y seguimiento post-instalación.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="es" className="antialiased">
      <body className="min-h-screen bg-[#0b0f17] text-slate-100">{children}</body>
    </html>
  );
}
