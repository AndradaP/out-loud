import { useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Flag, LogOut } from "lucide-react";

import { SignInDialog } from "@/components/auth/sign-in-dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { APP_NAME, GALLERY_OPEN } from "@/lib/app-config";
import { signOut } from "@/lib/auth";
import { useAdmin } from "@/hooks/use-admin";
import { useAuth } from "@/hooks/use-auth";
import { useWaitingReports } from "@/hooks/use-waiting-reports";
import { cn } from "@/lib/utils";

function navigationClass(active: boolean) {
  return cn(
    "rounded-full px-2.5 py-2 text-base transition-colors duration-200 ease-out hover:bg-accent hover:text-accent-foreground sm:px-3",
    active ? "font-semibold text-primary" : "text-muted-foreground",
  );
}

export function AppHeader() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const galleryActive = GALLERY_OPEN && pathname === "/";
  const myBoardsActive =
    pathname === "/my-boards" ||
    pathname.startsWith("/board") ||
    (!GALLERY_OPEN && pathname === "/");

  const { user, loading } = useAuth();
  const { admin } = useAdmin();
  const { count: waiting, refresh } = useWaitingReports(admin, pathname);
  const [signInOpen, setSignInOpen] = useState(false);

  const email = user?.email ?? "";
  const initial = email.charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-card">
      <div className="mx-auto flex h-[72px] w-full max-w-[1440px] items-center gap-2 px-3 sm:h-20 sm:gap-6 sm:px-8 lg:px-12">
        <Link
          to="/"
          aria-label={`${APP_NAME} home`}
          className="shrink-0 font-display text-[22px] font-medium tracking-[-0.02em] text-foreground sm:text-3xl"
        >
          {APP_NAME}
        </Link>

        <nav aria-label="Main navigation" className="flex min-w-0 items-center gap-1 sm:gap-2">
          {GALLERY_OPEN && (
            <Link
              to="/"
              className={navigationClass(galleryActive)}
              aria-current={galleryActive ? "page" : undefined}
            >
              Gallery
            </Link>
          )}
          <Link
            to="/my-boards"
            className={navigationClass(myBoardsActive)}
            aria-current={myBoardsActive ? "page" : undefined}
          >
            My boards
          </Link>
        </nav>

        <div className="ml-auto shrink-0">
          {loading ? (
            <span className="block h-10 w-10 rounded-full bg-lilac" aria-hidden="true" />
          ) : user ? (
            <DropdownMenu onOpenChange={(open) => open && refresh()}>
              <DropdownMenuTrigger
                aria-label={waiting > 0 ? "Account, reports waiting" : "Account"}
                className="relative rounded-full focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                <Avatar className="h-10 w-10 border border-line">
                  <AvatarFallback className="bg-lilac text-base font-semibold text-plum">
                    {initial}
                  </AvatarFallback>
                </Avatar>
                {waiting > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute -right-0.5 -top-0.5 size-3.5 rounded-full border-2 border-card bg-primary"
                  />
                )}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel className="truncate font-normal text-soft-ink">
                  {email}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {admin && (
                  <DropdownMenuItem asChild className="gap-2">
                    <Link to="/reports">
                      <Flag className="size-4" />
                      Reports
                      {waiting > 0 && (
                        <span className="ml-auto min-w-6 rounded-full bg-primary px-2 text-center text-base font-semibold text-primary-foreground">
                          {waiting}
                          <span className="sr-only"> waiting</span>
                        </span>
                      )}
                    </Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem className="gap-2" onClick={() => void signOut()}>
                  <LogOut className="size-4" />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button type="button" variant="secondary" size="sm" onClick={() => setSignInOpen(true)}>
              Log in
            </Button>
          )}
        </div>
      </div>

      <SignInDialog open={signInOpen} onOpenChange={setSignInOpen} />
    </header>
  );
}
