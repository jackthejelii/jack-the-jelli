"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import EmailCodeForm from "@/features/auth/components/EmailCodeForm";
import EmailLoginForm from "@/features/auth/components/EmailLoginForm";
import GoogleButton from "@/features/auth/components/GoogleButton";
import { finishSignIn } from "@/features/auth/lib/finish-sign-in";
import { oauthErrorMessage } from "@/features/auth/lib/oauth-errors";
import { withRedirect } from "@/features/auth/lib/redirect";
import {
  AuthDivider,
  AuthFooterRow,
  AuthHeader,
  authBodyClassName,
  authLabelLinkClassName,
  authMutedLabelClassName,
} from "@/features/auth/components/auth-ui";

interface LoginFormProps {
  oauthError?: string;
  redirectTo: string;
  passwordReset?: boolean;
}

export default function LoginForm({
  oauthError,
  redirectTo,
  passwordReset,
}: LoginFormProps) {
  const router = useRouter();
  const [pendingCode, setPendingCode] = useState<{
    email: string;
    password: string;
    sendError: string | null;
  } | null>(null);
  const oauthMessage = oauthErrorMessage(oauthError);

  // Next keeps a page you navigated away from mounted but hidden, and runs its
  // effect cleanups. Without this, logging out later and coming back here
  // would show the old code step.
  useEffect(() => () => setPendingCode(null), []);

  if (pendingCode) {
    return (
      <div className="flex w-full max-w-md flex-col gap-8">
        <AuthHeader title="Check your email">
          <p className={authBodyClassName}>
            Verify your email once to finish logging in.
          </p>
        </AuthHeader>
        <EmailCodeForm
          email={pendingCode.email}
          password={pendingCode.password}
          initialError={pendingCode.sendError}
          onVerified={() => finishSignIn(router, redirectTo)}
          onChangeEmail={() => setPendingCode(null)}
        />
      </div>
    );
  }

  return (
    <div className="flex w-full max-w-md flex-col gap-10">
      <AuthHeader title="Log in">
        {passwordReset && !oauthMessage && (
          <p className={authBodyClassName} aria-live="polite">
            Password updated. Log in with your new password.
          </p>
        )}
      </AuthHeader>

      <div className="flex flex-col gap-5">
        <EmailLoginForm
          initialError={oauthMessage}
          onLoggedIn={() => finishSignIn(router, redirectTo)}
          onUnverified={(email, password, sendError) =>
            setPendingCode({ email, password, sendError })
          }
        />

        <AuthDivider />

        <GoogleButton callbackURL={redirectTo} />
      </div>

      <AuthFooterRow>
        <span className={authMutedLabelClassName}>
          Don&apos;t have an account?
        </span>
        <Link
          href={withRedirect("/register", redirectTo)}
          className={authLabelLinkClassName}
        >
          Create one
        </Link>
      </AuthFooterRow>
    </div>
  );
}
