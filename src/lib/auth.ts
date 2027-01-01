import { createLovableAuth } from "@lovable.dev/cloud-auth-js";

import { supabase } from "@/integrations/supabase/client";
import { boardLibrary } from "@/lib/boards/library";
import { rememberReturnPath } from "@/lib/return-path";

const lovableAuth = createLovableAuth();

export type SignInProvider = "google" | "lovable";

/**
 * Signs people in through the provider's own screen, then hands the session to
 * the backend so row-level security knows who they are.
 *
 * Returns null when sign-in worked or the browser is on its way to the provider,
 * and a readable message when it did not.
 */
export async function signInWith(provider: SignInProvider): Promise<string | null> {
  rememberReturnPath();
  const result = await lovableAuth.signInWithOAuth(provider, {
    redirect_uri: window.location.origin,
  });

  if (result.redirected) return null;
  if (result.error) return result.error.message;

  const { error } = await supabase.auth.setSession(result.tokens);
  return error ? error.message : null;
}

export async function signOut(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  if (data.session) await boardLibrary().signOut(data.session.user.id);
  const { error } = await supabase.auth.signOut();
  return error ? error.message : null;
}

/**
 * Emails a sign-in link, for new and returning people alike. No password and
 * no code. `returnPath` is the page the link should open, such as
 * "/board/some-id"; it defaults to the page the person is on.
 *
 * Returns null when the email was sent, and a readable message when it was not.
 */
export async function signInWithEmailLink(
  email: string,
  returnPath: string = window.location.pathname + window.location.search,
): Promise<string | null> {
  const path = returnPath.startsWith("/") ? returnPath : `/${returnPath}`;
  rememberReturnPath();
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim(),
    options: { emailRedirectTo: `${window.location.origin}${path}` },
  });
  if (!error) return null;
  console.error(error);
  return error.status === 429
    ? "Too many emails were sent just now. Try again in a few minutes."
    : "The email couldn't be sent. Check the address and try again.";
}
