import { useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/hooks/use-auth";
import { APP_NAME } from "@/lib/app-config";
import { isInApp } from "@/lib/in-app";

const START = "/board/new";

const TEXT = {
  no: "Edit boards in your browser to save them.",
  yes: "Copied! Now paste it into your browser.",
  failed: "Use this app's menu to open your browser.",
};

/** Shown once inside apps such as LinkedIn, when someone starts a board they can't save there. */
export function OpenInBrowser() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { user, loading } = useAuth();
  const [note, setNote] = useState<"waiting" | "open" | "closed">("waiting");
  const [copied, setCopied] = useState<keyof typeof TEXT>("no");

  useEffect(() => {
    if (pathname !== START) return;
    const standalone = "standalone" in navigator && navigator.standalone === true;
    if (isInApp({ userAgent: navigator.userAgent, standalone }))
      setNote((now) => (now === "waiting" ? "open" : now));
  }, [pathname]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin + START);
      setCopied("yes");
    } catch (error) {
      console.warn(error);
      setCopied("failed");
    }
  };

  return (
    <Dialog
      open={note === "open" && !loading && !user}
      onOpenChange={(open) => !open && setNote("closed")}
    >
      <DialogContent
        aria-describedby={undefined}
        className="w-[calc(100%-2rem)] rounded-2xl sm:max-w-[360px]"
      >
        <DialogHeader>
          <DialogTitle
            role="status"
            className="text-balance px-4 text-center text-lg font-medium leading-snug"
          >
            {TEXT[copied]}
          </DialogTitle>
        </DialogHeader>
        {copied === "no" && (
          <Button type="button" className="mx-auto" onClick={() => void copy()}>
            Copy link to {APP_NAME}
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
