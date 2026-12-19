import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { errorOrNull, sendEmail } from "@/lib/email";
import { ContactConfirmation } from "@/emails/ContactConfirmation";
import { ContactNotification } from "@/emails/ContactNotification";

const LIMITS = { name: 100, email: 254, phone: 40, subject: 150, message: 5000 } as const;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Fields = { name: string; email: string; phone: string | null; subject: string; message: string };

/** Returns the cleaned fields, or a map of field -> message for everything that is wrong. */
function validate(body: Record<string, unknown>): { ok: true; data: Fields } | { ok: false; fields: Record<string, string> } {
  const fields: Record<string, string> = {};
  const text = (key: string) => (typeof body[key] === "string" ? (body[key] as string).trim() : "");

  const name = text("name");
  const email = text("email");
  const phone = text("phone");
  const subject = text("subject");
  const message = text("message");

  if (!name) fields.name = "Please enter your name.";
  else if (name.length > LIMITS.name) fields.name = `Name must be ${LIMITS.name} characters or fewer.`;

  if (!email) fields.email = "Please enter your email.";
  else if (email.length > LIMITS.email || !EMAIL_PATTERN.test(email)) fields.email = "Please enter a valid email address.";

  if (phone.length > LIMITS.phone) fields.phone = `Phone must be ${LIMITS.phone} characters or fewer.`;

  if (!subject) fields.subject = "Please enter a subject.";
  else if (subject.length > LIMITS.subject) fields.subject = `Subject must be ${LIMITS.subject} characters or fewer.`;

  if (!message) fields.message = "Please enter a message.";
  else if (message.length > LIMITS.message) fields.message = `Message must be ${LIMITS.message} characters or fewer.`;

  if (Object.keys(fields).length) return { ok: false, fields };
  return { ok: true, data: { name, email, phone: phone || null, subject, message } };
}

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not an object");
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  // Honeypot: real visitors never see or fill this field. If it is filled, pretend it worked
  // and do nothing, so bots get no signal to adapt to.
  if (typeof body.hp_x7q2 === "string" && body.hp_x7q2.trim() !== "") {
    // Log that it happened, but never the submitted content
    console.warn("Contact honeypot triggered; submission ignored (not saved, not emailed)");
    return NextResponse.json({ ok: true });
  }

  const result = validate(body);
  if (!result.ok) {
    const first = Object.values(result.fields)[0];
    return NextResponse.json({ error: first, fields: result.fields }, { status: 400 });
  }
  const { name, email, phone, subject, message } = result.data;

  // 1. Save FIRST, so the message is never lost if email is down.
  let saved: { id: string };
  try {
    saved = await prisma.contactMessage.create({
      data: { name, email, phone, subject, message },
      select: { id: true },
    });
  } catch (err) {
    console.error("Contact message could not be saved:", err);
    return NextResponse.json(
      { error: "We couldn't save your message right now. Your text is still in the form. Please try again or call us." },
      { status: 500 }
    );
  }

  // 2. Emails. Failures never fail the request (the message is already saved); they are recorded.
  // The confirmation repeats nothing the visitor typed, so the form can't be used to send
  // someone else's words from our domain.
  const customer = await sendEmail({
    from: process.env.RESEND_FROM_CONTACT,
    fromEnv: "RESEND_FROM_CONTACT",
    to: email,
    subject: "Thanks for reaching out to Barlow Custom Engravings",
    react: ContactConfirmation(),
  });

  const admin = await sendEmail({
    from: process.env.RESEND_FROM_CONTACT,
    fromEnv: "RESEND_FROM_CONTACT",
    to: process.env.RESEND_TO_EMAIL,
    toEnv: "RESEND_TO_EMAIL",
    replyTo: email,
    subject: `New contact message from ${name} — ${subject}`.replace(/[\r\n]+/g, " "),
    react: ContactNotification({ name, email, phone: phone ?? undefined, subject, message }),
  });

  if (!customer.ok) console.error("Contact confirmation email failed:", customer.error);
  if (!admin.ok) console.error("Contact admin alert email failed:", admin.error);

  if (!customer.ok || !admin.ok) {
    try {
      await prisma.contactMessage.update({
        where: { id: saved.id },
        data: { customerEmailError: errorOrNull(customer), adminEmailError: errorOrNull(admin) },
      });
    } catch (err) {
      // The message itself is safe; only the failure note could not be stored
      console.error("Could not record contact email failure:", err);
    }
  }

  return NextResponse.json({ ok: true });
}
