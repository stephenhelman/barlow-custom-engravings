import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

// Admin only. Body: { read: boolean } marks the message read (true) or unread (false).
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  let read: unknown;
  try {
    ({ read } = await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
  if (typeof read !== "boolean") {
    return NextResponse.json({ error: "read must be true or false" }, { status: 400 });
  }

  try {
    const message = await prisma.contactMessage.update({
      where: { id },
      data: { readAt: read ? new Date() : null },
    });
    return NextResponse.json(message);
  } catch (err) {
    if ((err as { code?: string }).code === "P2025") {
      return NextResponse.json({ error: "Message not found" }, { status: 404 });
    }
    console.error("Could not update contact message:", err);
    return NextResponse.json({ error: "Could not update the message" }, { status: 500 });
  }
}
