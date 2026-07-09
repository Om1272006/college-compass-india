import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { LeadCaptureForm } from "./LeadCaptureForm";
import { GraduationCap } from "lucide-react";

const DEFAULT_STORAGE_KEY = "apply_now_popup_dismissed";

interface ApplyNowPopupProps {
  storageKey?: string;
  delay?: number;
  sourcePage?: string;
  title?: string;
  courseInterestOptions?: string[];
}

export function ApplyNowPopup({
  storageKey = DEFAULT_STORAGE_KEY,
  delay = 20000,
  sourcePage = "apply_now_popup",
  title = "Apply Now — Free Counselling",
  courseInterestOptions,
}: ApplyNowPopupProps = {}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      if (localStorage.getItem(storageKey)) return;
      if (sessionStorage.getItem(storageKey)) return;
    } catch {
      // ignore
    }
    const t = setTimeout(() => setOpen(true), delay);
    return () => clearTimeout(t);
  }, [storageKey, delay]);

  const dismiss = () => {
    try {
      localStorage.setItem(storageKey, String(Date.now()));
      sessionStorage.setItem(storageKey, "1");
    } catch {
      // ignore
    }
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? setOpen(true) : dismiss())}>
      <DialogContent className="sm:max-w-[480px] p-0 overflow-hidden">
        <div className="bg-gradient-to-br from-primary to-primary/80 text-white px-6 py-5">
          <div className="flex items-center gap-3 mb-1">
            <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
              <GraduationCap className="w-5 h-5" />
            </div>
            <DialogHeader className="text-left space-y-0">
              <DialogTitle className="text-white text-xl">{title}</DialogTitle>
              <DialogDescription className="text-white/85 text-xs">
                Fill your details & our expert counsellor will call you shortly.
              </DialogDescription>
            </DialogHeader>
          </div>
        </div>

        <div className="px-6 py-5 max-h-[70vh] overflow-y-auto">
          <LeadCaptureForm
            sourcePage={sourcePage}
            heading=""
            subheading=""
            compact={false}
            courseInterestOptions={courseInterestOptions}
          />
          <div className="mt-3 text-center">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={dismiss}
              className="text-muted-foreground hover:text-foreground text-xs"
            >
              Skip for now
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}