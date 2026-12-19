import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

// Admin only: contact messages contain visitors' personal details.
export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const [messages, unread] = await Promise.all([
      prisma.contactMessage.findMany({ orderBy: { createdAt: "desc" } }),
      prisma.contactMessage.count({ where: { readAt: null } }),
    ]);
    return NextResponse.json({ messages, unread });
  } catch (err) {
    console.error("Could not load contact messages:", err);
    return NextResponse.json({ error: "Could not load messages" }, { status: 500 });
  }
}
