export type Visitor = { userAgent: string; standalone: boolean };

const APPS =
  /LinkedInApp|\bTwitter|Instagram|\bFB(AN|AV|_IAB)\b|Barcelona|musical_ly|Bytedance|Snapchat|\bLine\/|MicroMessenger/i;
// A page shown inside an Android app says so. On iPhones and iPads, only real browsers say Safari.
const ANDROID_APP = /Android.*; wv\)/;
const APPLE_APP = /(iPhone|iPad|iPod)(?!.*Safari\/)/;

/**
 * Whether the page is open inside another app, such as LinkedIn. Google refuses its login
 * there, and a board started there can't be reached from the person's own browser.
 */
export function isInApp({ userAgent, standalone }: Visitor): boolean {
  // Out Loud opened from the home screen doesn't say Safari either.
  if (standalone) return false;
  return APPS.test(userAgent) || ANDROID_APP.test(userAgent) || APPLE_APP.test(userAgent);
}
