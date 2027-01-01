import { useEffect, useState, type FormEvent } from "react";

import { GoogleSignInButton } from "@/components/auth/google-sign-in-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/use-auth";
import { APP_NAME } from "@/lib/app-config";
import { signInWith, signInWithEmailLink } from "@/lib/auth";

/** The server sends at most one link a minute to the same address. */
const RESEND_SECONDS = 60;

export function SignInDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [resent, setResent] = useState(false);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait === 0) return;
    const timer = window.setTimeout(() => setWait(wait - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [wait]);

  // Opening the emailed link in another tab signs this one in too.
  useEffect(() => {
    if (user && open) onOpenChange(false);
  }, [user, open, onOpenChange]);

  async function run(action: () => Promise<string | null>, onDone: () => void) {
    setBusy(true);
    setError(null);
    window.localStorage.setItem("out-loud-sign-in-attempt", String(Date.now()));
    const message = await action().catch(() => "That didn't work. Try again.");
    setBusy(false);
    if (message) {
      window.localStorage.removeItem("out-loud-sign-in-attempt");
      setError(message);
    } else onDone();
  }

  const send = (address: string, again: boolean) =>
    void run(
      () => signInWithEmailLink(address),
      () => {
        window.__lovableEvents?.track?.("project.sign_in_requested", {
          method: "email",
          is_owner: window.localStorage.getItem("out-loud-owner") === "1",
        });
        setSentTo(address);
        setResent(again);
        setWait(RESEND_SECONDS);
      },
    );

  const handleEmail = (event: FormEvent) => {
    event.preventDefault();
    send(email.trim(), false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (busy) return;
        setError(null);
        setSentTo(null);
        onOpenChange(next);
      }}
    >
      <DialogContent className="w-[calc(100%-2rem)] rounded-2xl sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-medium">
            {sentTo ? "Check your email" : `Sign in to ${APP_NAME}`}
          </DialogTitle>
          <DialogDescription className="text-base text-soft-ink">
            {sentTo
              ? `We sent a link to ${sentTo}. Open it in this same browser to keep going.`
              : "Keep your boards, and pick up where you left off."}
          </DialogDescription>
        </DialogHeader>

        {sentTo ? (
          <div className="grid gap-3">
            <p role="status" className="text-center text-base text-soft-ink sm:text-left">
              {resent ? "Sent again. " : ""}Can't find it? Check your spam folder.
            </p>
            <Button
              type="button"
              variant="secondary"
              disabled={busy || wait > 0}
              onClick={() => send(sentTo, true)}
            >
              {wait > 0 ? `Resend email in ${wait}s` : "Resend email"}
            </Button>
            <Button
              type="button"
              variant="link"
              disabled={busy}
              onClick={() => {
                setError(null);
                setSentTo(null);
              }}
            >
              Use a different email
            </Button>
          </div>
        ) : (
          <>
            <GoogleSignInButton
              onClick={() =>
                void run(
                  () => signInWith("google"),
                  () => {
                    window.__lovableEvents?.track?.("project.sign_in_requested", {
                      method: "google",
                      is_owner: window.localStorage.getItem("out-loud-owner") === "1",
                    });
                    onOpenChange(false);
                  },
                )
              }
              disabled={busy}
            />
            <div className="flex items-center gap-3 text-base text-soft-ink" aria-hidden="true">
              <span className="h-px flex-1 bg-line" />
              or
              <span className="h-px flex-1 bg-line" />
            </div>
            <form onSubmit={handleEmail} className="grid gap-3">
              <Input
                type="email"
                required
                autoComplete="email"
                aria-label="Email"
                placeholder="Your email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="h-11 rounded-full px-4 text-base md:text-base"
              />
              <Button type="submit" variant="secondary" disabled={busy || !email.trim()}>
                Email me a link
              </Button>
            </form>
          </>
        )}

        {error ? <p className="text-base text-alert">{error}</p> : null}
      </DialogContent>
    </Dialog>
  );
}
