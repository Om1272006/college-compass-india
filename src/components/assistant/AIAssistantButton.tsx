import { useLocation } from "react-router-dom";
import { Headphones } from "lucide-react";
import { Button } from "@/components/ui/button";
import { VoiceCallAgent } from "./VoiceCallAgent";
import { useAIAssistant } from "@/contexts/AIAssistantContext";

export function AIAssistantButton() {
  const { isOpen, openAssistant, closeAssistant } = useAIAssistant();
  const location = useLocation();
  const isAdminPage = location.pathname.startsWith("/secure-admin");
  const isErpPage = location.pathname.startsWith("/erp");

  if (isAdminPage) return null;

  return (
    <>
      {/* Floating Button - in ERP: higher z-index + gentle float animation, no overlap */}
      <Button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 h-14 w-14 rounded-full shadow-lg hover:shadow-xl transition-all duration-300 bg-green-600 hover:bg-green-700 group"
        style={{ zIndex: isErpPage ? 9999 : 50, animation: isErpPage ? "float 3s ease-in-out infinite" : undefined }}
        size="icon"
      >
        <Headphones className="h-6 w-6 group-hover:scale-110 transition-transform" />
      </Button>

      {/* Voice Call Portal */}
      <VoiceCallAgent isOpen={isOpen} onClose={() => setIsOpen(false)} />

      {/* Float animation keyframes for ERP */}
      {isErpPage && (
        <style>{`
          @keyframes float {
            0%, 100% { transform: translateY(0px); }
            50% { transform: translateY(-10px); }
          }
        `}</style>
      )}
    </>
  );
}
