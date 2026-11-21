import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { LeadCaptureForm } from "./LeadCaptureForm";
import { GraduationCap } from "lucide-react";
import { useLocation } from "react-router-dom";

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
  const { pathname } = useLocation();
  const isLandingPagePopup = pathname === "/" && sourcePage === "apply_now_popup";
  const popupClassName = [
    "!w-[calc(100vw-1.5rem)] !max-w-[480px] !max-h-[calc(100dvh-1.5rem)] !flex !flex-col gap-0 overflow-hidden rounded-lg p-0",
    isLandingPagePopup ? "landing-apply-now-dialog" : "",
  ].filter(Boolean).join(" ");

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      if (localStorage.getItem(storageKey) || sessionStorage.getItem(storageKey)) {
        return;
      }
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

  const openManually = () => {
    setOpen(true);
  };

  return (
    <>
      {!open && (
        <Button
          type="button"
          onClick={openManually}
          className="fixed bottom-4 right-4 z-50 h-12 rounded-full px-4 shadow-lg sm:bottom-6 sm:right-6"
          aria-label="Apply Now"
        >
          <GraduationCap className="mr-2 h-5 w-5" />
          Apply Now
        </Button>
      )}

      <Dialog open={open} onOpenChange={(o) => (o ? setOpen(true) : dismiss())}>
        <DialogContent className={popupClassName}>
          <div className="bg-gradient-to-br from-primary to-accent text-primary-foreground px-6 py-5">
            <div className="flex items-center gap-3 mb-1">
              <div className="w-10 h-10 rounded-full bg-primary-foreground/20 flex items-center justify-center">
                <GraduationCap className="w-5 h-5" />
              </div>
              <DialogHeader className="text-left space-y-0">
                <DialogTitle className="text-primary-foreground text-xl leading-snug pr-6">{title}</DialogTitle>
                <DialogDescription className="text-primary-foreground/85 text-xs">
                  Fill your details & our expert counsellor will call you shortly.
                </DialogDescription>
              </DialogHeader>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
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
    </>
  );
}