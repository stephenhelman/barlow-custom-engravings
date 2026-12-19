import { Resend } from "resend";

let client: Resend | null = null;

// Created on first use, not at import: the Resend constructor throws when RESEND_API_KEY is
// missing, which at import time would take a whole route down before it could save anything.
export function getResend(): Resend {
  if (!client) client = new Resend(process.env.RESEND_API_KEY);
  return client;
}
