import type { ReactElement } from "react";
import { render } from "@react-email/components";
import { getResend } from "@/lib/resend";

export type SendResult = { ok: true } | { ok: false; error: string };

interface SendEmailOptions {
  /** Sender address and the env var it came from (named in the error if it is missing). */
  from: string | undefined;
  fromEnv: string;
  /** Recipient address, and the env var it came from when it is configured rather than user-supplied. */
  to: string | undefined;
  toEnv?: string;
  subject: string;
  react: ReactElement;
  replyTo?: string;
}

const MAX_ERROR_LENGTH = 300;

function clip(text: string): string {
  return text.length > MAX_ERROR_LENGTH ? `${text.slice(0, MAX_ERROR_LENGTH)}…` : text;
}

/**
 * Sends one email and never throws.
 *
 * The Resend SDK reports API failures (bad key, unverified domain, quota, invalid address)
 * by RETURNING `{ error }` instead of throwing, so a try/catch alone would treat them as
 * success. This checks the returned error as well as thrown ones, and returns a short
 * message that is safe to store and show to the admin (it never contains the API key).
 */
export async function sendEmail(opts: SendEmailOptions): Promise<SendResult> {
  if (!opts.from) return { ok: false, error: `Sender address is not configured (${opts.fromEnv} is not set)` };
  if (!opts.to) return { ok: false, error: `Recipient address is not configured${opts.toEnv ? ` (${opts.toEnv} is not set)` : ""}` };

  try {
    const html = await render(opts.react);
    const { error } = await getResend().emails.send({
      from: opts.from,
      to: opts.to,
      subject: opts.subject,
      html,
      ...(opts.replyTo ? { replyTo: opts.replyTo } : {}),
    });
    if (error) {
      const status = error.statusCode ? ` (HTTP ${error.statusCode})` : "";
      return { ok: false, error: clip(`${error.name}: ${error.message}${status}`) };
    }
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, error: clip(`Send failed: ${message}`) };
  }
}

/** Value to store in an `*EmailError` column: the message, or null when the send worked. */
export function errorOrNull(result: SendResult): string | null {
  return result.ok ? null : result.error;
}
