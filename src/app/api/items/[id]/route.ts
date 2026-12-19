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
    await prisma.item.delete({ where: { id } });
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "P2003") {
      // Foreign key: an order still points at this item
      return NextResponse.json(
        {
          error:
            "This item can't be deleted because an order references it. Edit the item and mark it Sold instead.",
        },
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
