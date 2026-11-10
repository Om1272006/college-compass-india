import { ReactNode } from "react";
import { Header } from "./Header";
import { Footer } from "./Footer";
import { ApplyNowPopup } from "@/components/lead/ApplyNowPopup";

interface LayoutProps {
  children: ReactNode;
  applyNowPopup?: ReactNode;
}

export function Layout({ children, applyNowPopup }: LayoutProps) {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
      {applyNowPopup ?? <ApplyNowPopup />}
    </div>
  );
}
