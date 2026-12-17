import { useSyncExternalStore } from "react";

/**
 * Google refuses OAuth inside the browsers built into Instagram, Facebook and
 * Messenger ("disallowed_useragent"), so its button is a dead end there.
 *
 * FBAN/FBAV/FB_IAB are the markers Meta's apps add to the user agent on iOS
 * and Android; Messenger carries them too, next to its own name.
 */
const IN_APP_BROWSER = /Instagram|FBAN|FBAV|FB_IAB|Messenger/i;

const subscribeNever = () => () => {};

/** False on the server and during hydration, then the real answer. */
export function useIsInAppBrowser(): boolean {
  return useSyncExternalStore(
    subscribeNever,
    () => IN_APP_BROWSER.test(navigator.userAgent),
    () => false,
  );
}
