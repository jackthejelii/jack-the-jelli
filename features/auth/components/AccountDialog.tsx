"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { XIcon } from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import EmailCodeForm, {
  AccountHint,
} from "@/features/auth/components/EmailCodeForm";
import EmailLoginForm from "@/features/auth/components/EmailLoginForm";
import EmailSignUpForm from "@/features/auth/components/EmailSignUpForm";
import EmailVerificationNote from "@/features/auth/components/EmailVerificationNote";
import GoogleButton from "@/features/auth/components/GoogleButton";
import { GOOGLE_RETURN_PARAM } from "@/features/auth/lib/use-google-refusal";
import {
  AuthDivider,
  AuthFooterRow,
  authBodyClassName,
  authLabelLinkClassName,
  authMutedLabelClassName,
} from "@/features/auth/components/auth-ui";

type Mode = "signup" | "login";

/** An account waiting for its code. */
interface PendingCode {
  email: string;
  password: string;
  from: Mode;
  sendError: string | null;
}

interface AccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialMode?: Mode;
  /** 0 hides all discount wording. */
  memberPercent: number;
  defaultName?: string;
  defaultEmail?: string;
  /** Where Google returns to, e.g. "/checkout". */
  googleCallbackURL: string;
  /** Shown on the log in form when the popup opens, e.g. a refused Google attempt. */
  loginNotice?: string | null;
  /** Called just before leaving for Google. */
  onBeforeRedirect?: () => void;
  /** A code was just requested: the customer is about to leave for their inbox. */
  onAwaitingCode?: () => void;
  /** A session now exists. The popup has already asked to close. */
  onSuccess: () => void;
}

/**
 * Sign up, verify and log in without leaving the page underneath.
 *
 * The step lives out here rather than inside the content, which unmounts on
 * close: customers close the popup to go and find the code, and must come back
 * to the code field, not to an empty sign-up form.
 */
export default function AccountDialog({
  open,
  onOpenChange,
  initialMode = "signup",
  memberPercent,
  defaultName,
  defaultEmail,
  googleCallbackURL,
  loginNotice,
  onBeforeRedirect,
  onAwaitingCode,
  onSuccess,
}: AccountDialogProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const [switchedTo, setSwitchedTo] = useState<Mode | null>(null);
  const [pendingCode, setPendingCode] = useState<PendingCode | null>(null);
  // The notice belongs to the first view only; once read, it stays gone.
  const [noticeRead, setNoticeRead] = useState(false);
  const mode = switchedTo ?? initialMode;

  const viewport = useVisualViewport(open);
  useEffect(() => {
    // The keyboard just opened or closed; keep the field being typed in view.
    const focused = document.activeElement;
    if (
      focused instanceof HTMLInputElement &&
      contentRef.current?.contains(focused)
    ) {
      focused.scrollIntoView({ block: "nearest" });
    }
  }, [viewport?.height]);

  function handleOpenChange(next: boolean) {
    if (!next) {
      setSwitchedTo(null);
      setNoticeRead(true);
    }
    onOpenChange(next);
  }

  function handleSuccess() {
    setPendingCode(null);
    handleOpenChange(false);
    onSuccess();
  }

  function awaitCode(pending: PendingCode) {
    setPendingCode(pending);
    onAwaitingCode?.();
  }

  function showMode(next: Mode) {
    setPendingCode(null);
    setNoticeRead(true);
    setSwitchedTo(next);
  }

  const title = pendingCode
    ? "Check your email"
    : mode === "signup"
      ? "Create account"
      : "Log in";

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        ref={contentRef}
        showCloseButton={false}
        // Rendered from inside the checkout <form>, React would hand it this
        // popup's submits even though the DOM is elsewhere (a portal).
        onSubmit={(event) => event.stopPropagation()}
        // Focus the popup itself: focusing the first field would throw the
        // phone keyboard up over the Google button and the notice.
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          // The popup is opened by state, not a trigger, so Radix has no
          // button to hand focus back to; remember it before moving focus.
          openerRef.current =
            document.activeElement instanceof HTMLElement
              ? document.activeElement
              : null;
          contentRef.current?.focus();
        }}
        onCloseAutoFocus={(event) => {
          const opener = openerRef.current;
          openerRef.current = null;
          // The opener can be gone by now (signing in removes the offer).
          if (opener?.isConnected) {
            event.preventDefault();
            opener.focus();
          }
        }}
        // A stray tap beside the popup must not throw away what was typed.
        onInteractOutside={(event) => event.preventDefault()}
        style={
          viewport
            ? ({
                "--vv-height": `${viewport.height}px`,
                "--vv-top": `${viewport.top}px`,
              } as React.CSSProperties)
            : undefined
        }
        // Pinned to the top on phones and sized to what the keyboard leaves
        // visible, so every field can be scrolled clear of it.
        className="font-plain border-border bg-card text-foreground top-[calc(var(--vv-top,0px)+0.5rem)] flex max-h-[calc(var(--vv-height,100dvh)-1rem)] max-w-[calc(100%-1rem)] translate-y-0 flex-col gap-0 overflow-y-auto overscroll-contain rounded-[10px] border p-0 ring-0 sm:top-1/2 sm:max-w-md sm:-translate-y-1/2"
      >
        <div className="border-border bg-card sticky top-0 z-10 flex items-center justify-between gap-3 border-b py-2 pr-2 pl-4 sm:pl-6">
          <DialogTitle className="chrome-display text-base leading-none sm:text-xl">
            {title}
          </DialogTitle>
          <DialogClose
            aria-label="Close"
            className="focus-visible:outline-ring flex size-11 shrink-0 items-center justify-center text-white/70 transition-colors hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2"
          >
            <XIcon aria-hidden className="size-5" />
          </DialogClose>
        </div>

        <div className="flex flex-col gap-6 px-4 pt-5 pb-6 sm:px-6">
          {pendingCode ? (
            <>
              <DialogDescription className="sr-only">
                Verify your email to finish.
              </DialogDescription>
              <EmailCodeForm
                key={pendingCode.email}
                email={pendingCode.email}
                password={pendingCode.password}
                initialError={pendingCode.sendError}
                onVerified={handleSuccess}
                onChangeEmail={() => showMode(pendingCode.from)}
              >
                {/* After a login the account is known to exist. */}
                {pendingCode.from === "signup" && (
                  <AccountHint onLogin={() => showMode("login")} />
                )}
              </EmailCodeForm>
            </>
          ) : (
            <>
              <DialogDescription className={authBodyClassName}>
                {memberPercent > 0
                  ? `Members get ${memberPercent}% off every order.`
                  : "Keep all your orders in one place."}
              </DialogDescription>

              <GoogleButton
                callbackURL={googleCallbackURL}
                // Back to the page, not /login: the typed form would be lost.
                errorCallbackURL={`${googleCallbackURL}?${GOOGLE_RETURN_PARAM}`}
                onBeforeRedirect={onBeforeRedirect}
              />
              <AuthDivider />

              {mode === "signup" ? (
                <>
                  <EmailVerificationNote memberPercent={memberPercent} />
                  <EmailSignUpForm
                    defaultName={defaultName}
                    defaultEmail={defaultEmail}
                    onSignedUp={(email, password) =>
                      awaitCode({
                        email,
                        password,
                        from: "signup",
                        sendError: null,
                      })
                    }
                  />
                </>
              ) : (
                <EmailLoginForm
                  defaultEmail={defaultEmail}
                  initialError={noticeRead ? null : (loginNotice ?? null)}
                  forgotPasswordInNewTab
                  onLoggedIn={handleSuccess}
                  onUnverified={(email, password, sendError) =>
                    awaitCode({ email, password, from: "login", sendError })
                  }
                />
              )}

              <AuthFooterRow>
                <span className={authMutedLabelClassName}>
                  {mode === "signup"
                    ? "Already have an account?"
                    : "Don't have an account?"}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    showMode(mode === "signup" ? "login" : "signup")
                  }
                  className={`${authLabelLinkClassName} min-h-11`}
                >
                  {mode === "signup" ? "Log in" : "Create one"}
                </button>
              </AuthFooterRow>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * The part of the screen the keyboard leaves visible. CSS can't say: `dvh`
 * ignores the on-screen keyboard on both iOS and Android.
 */
function useVisualViewport(
  enabled: boolean,
): { height: number; top: number } | null {
  const snapshot = useSyncExternalStore(
    enabled ? subscribeToViewport : subscribeNever,
    readViewport,
    () => null,
  );
  if (!enabled || !snapshot) return null;
  const [height, top] = snapshot.split(",").map(Number);
  return { height, top };
}

const subscribeNever = () => () => {};

function subscribeToViewport(onChange: () => void) {
  const viewport = window.visualViewport;
  viewport?.addEventListener("resize", onChange);
  viewport?.addEventListener("scroll", onChange);
  return () => {
    viewport?.removeEventListener("resize", onChange);
    viewport?.removeEventListener("scroll", onChange);
  };
}

/** A string, so an unchanged viewport compares equal between reads. */
function readViewport(): string | null {
  const viewport = window.visualViewport;
  // Pinch-zoom shrinks the visual viewport too; leave the popup alone then.
  if (!viewport || viewport.scale > 1.01) return null;
  return `${Math.round(viewport.height)},${Math.round(viewport.offsetTop)}`;
}
