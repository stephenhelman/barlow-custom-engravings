import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { revalidatePublicPages } from "@/lib/revalidate";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const item = await prisma.item.findUnique({
    where: { id },
    include: { tags: { include: { tag: true } } },
  });
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(item);
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await req.json();

  // Handle tag replacement
  if (body.tagIds !== undefined) {
    await prisma.itemTag.deleteMany({ where: { itemId: id } });
    if (body.tagIds.length) {
      await prisma.itemTag.createMany({
        data: body.tagIds.map((tagId: string) => ({ itemId: id, tagId })),
      });
    }
  }

  const item = await prisma.item.update({
    where: { id },
    data: {
      ...(body.title !== undefined && { title: body.title }),
      ...(body.description !== undefined && { description: body.description }),
      ...(body.status !== undefined && { status: body.status }),
      ...(body.contentType !== undefined && { contentType: body.contentType }),
      ...(body.price !== undefined && { price: body.price }),
      ...(body.images !== undefined && { images: body.images }),
    },
    include: { tags: { include: { tag: true } } },
  });
  revalidatePublicPages();
  return NextResponse.json(item);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  try {
    // Check and delete in ONE serializable transaction, so an order created (or the status
    // changed) between the check and the delete can't slip through. Orders keep a SET NULL
    // link to items, so without this guard a delete would silently orphan them.
    const outcome = await prisma.$transaction(
      async (tx) => {
        const item = await tx.item.findUnique({
          where: { id },
          select: { status: true, _count: { select: { orders: true } } },
        });
        if (!item) return { kind: "not_found" } as const;

        const orderCount = item._count.orders;
        const isSold = item.status === "SOLD";
        if (isSold || orderCount > 0) return { kind: "blocked", isSold, orderCount } as const;

        // Conditional delete: only removes the row if it is still unsold and unreferenced
        const { count } = await tx.item.deleteMany({
          where: { id, status: { not: "SOLD" }, orders: { none: {} } },
        });
        return count === 1 ? ({ kind: "deleted" } as const) : ({ kind: "changed" } as const);
      },
      { isolationLevel: "Serializable" }
    );

    if (outcome.kind === "not_found") {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }
    if (outcome.kind === "changed") {
      return NextResponse.json(
        { error: "This item changed while it was being deleted. Reload the page and try again." },
        { status: 409 }
      );
    }
    if (outcome.kind === "blocked") {
      const { isSold, orderCount } = outcome;
      const orders = `${orderCount} order${orderCount === 1 ? "" : "s"}`;
      const refs = orderCount === 1 ? "references" : "reference";
      const error =
        isSold && orderCount > 0
          ? `This item is marked Sold and ${orders} ${refs} it, so it can't be deleted. Sold items are kept as a record.`
          : isSold
            ? "This item is marked Sold, and sold items are kept as a record. Change its status back to For Sale first if you really want to delete it."
            : `This item can't be deleted because ${orders} ${refs} it. Mark it Sold instead: edit the item and set its status to Sold.`;
      return NextResponse.json({ error }, { status: 409 });
    }
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "P2003") {
      // Foreign key: something still points at this item
      return NextResponse.json(
        {
          error:
            "This item can't be deleted because an order references it. Edit the item and mark it Sold instead.",
        },
        { status: 409 }
      );
    }
    if (code === "P2034") {
      // Serialization conflict with a concurrent change
      return NextResponse.json(
        { error: "This item changed while it was being deleted. Reload the page and try again." },
        { status: 409 }
      );
    }
    if (code === "P2025") {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }
    console.error("Item delete failed:", err);
    return NextResponse.json({ error: "Could not delete the item" }, { status: 500 });
  }
  revalidatePublicPages();
  return NextResponse.json({ ok: true });
}
