import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { OrderStatus } from "@prisma/client";

const VALID_STATUSES = Object.values(OrderStatus);

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const order = await prisma.order.findUnique({
    where: { id },
    include: { referenceItem: { include: { tags: { include: { tag: true } } } } },
  });
  if (!order) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(order);
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not an object");
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const data: { status?: OrderStatus; adminNotes?: string | null } = {};

  if (body.status !== undefined) {
    if (typeof body.status !== "string" || !(VALID_STATUSES as string[]).includes(body.status)) {
      return NextResponse.json(
        { error: `Invalid status. Use one of: ${VALID_STATUSES.join(", ")}` },
        { status: 400 }
      );
    }
    data.status = body.status as OrderStatus;
  }

  if (body.adminNotes !== undefined) {
    if (body.adminNotes !== null && typeof body.adminNotes !== "string") {
      return NextResponse.json({ error: "adminNotes must be text" }, { status: 400 });
    }
    data.adminNotes = body.adminNotes;
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "Nothing to update (send status and/or adminNotes)" }, { status: 400 });
  }

  try {
    const order = await prisma.order.update({
      where: { id },
      data,
      include: { referenceItem: { include: { tags: { include: { tag: true } } } } },
    });
    return NextResponse.json(order);
  } catch (err) {
    if ((err as { code?: string }).code === "P2025") {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    console.error("Order update failed:", err);
    return NextResponse.json({ error: "Could not update the order" }, { status: 500 });
  }
}
