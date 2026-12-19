import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { errorOrNull, sendEmail } from "@/lib/email";
import { OrderConfirmation } from "@/emails/OrderConfirmation";
import { AdminNotification } from "@/emails/AdminNotification";

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = req.nextUrl;
  const status = searchParams.get("status");

  const orders = await prisma.order.findMany({
    where: status ? { status: status as never } : undefined,
    include: { referenceItem: { include: { tags: { include: { tag: true } } } } },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(orders);
}

export async function POST(req: Request) {
  const body = await req.json();

  const {
    customerName,
    customerEmail,
    customerPhone,
    productType,
    engravingText,
    description,
    referenceItemId,
    referenceImages = [],
  } = body;

  if (!customerName || !customerEmail || !productType || !description) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const order = await prisma.order.create({
    data: {
      customerName,
      customerEmail,
      customerPhone: customerPhone ?? null,
      productType,
      engravingText: engravingText ?? null,
      description,
      referenceItemId: referenceItemId ?? null,
      referenceImages,
    },
    include: { referenceItem: { include: { tags: { include: { tag: true } } } } },
  });

  const firstName = customerName.split(" ")[0];
  const refImage = order.referenceItem?.images[0];

  // The order is saved. Emails come next; a failure never fails the request, it is recorded.
  const customer = await sendEmail({
    from: process.env.RESEND_FROM_ORDERS,
    fromEnv: "RESEND_FROM_ORDERS",
    to: customerEmail,
    subject: `We got your order request, ${firstName}!`,
    react: OrderConfirmation({
      customerName,
      firstName,
      productType,
      engravingText,
      description,
      referenceItemTitle: order.referenceItem?.title,
      referenceItemImage: refImage,
      referenceImages,
    }),
  });

  const admin = await sendEmail({
    from: process.env.RESEND_FROM_ORDERS,
    fromEnv: "RESEND_FROM_ORDERS",
    to: process.env.RESEND_TO_EMAIL,
    toEnv: "RESEND_TO_EMAIL",
    subject: `New Order Request — ${productType} from ${customerName}`.replace(/[\r\n]+/g, " "),
    react: AdminNotification({
      customerName,
      customerEmail,
      customerPhone,
      productType,
      engravingText,
      description,
      orderId: order.id,
      referenceItemTitle: order.referenceItem?.title,
      referenceItemImage: refImage,
      referenceItemId: referenceItemId,
      referenceImages,
    }),
  });

  if (!customer.ok) console.error("Order customer email failed:", customer.error);
  if (!admin.ok) console.error("Order admin alert email failed:", admin.error);

  if (!customer.ok || !admin.ok) {
    try {
      await prisma.order.update({
        where: { id: order.id },
        data: { customerEmailError: errorOrNull(customer), adminEmailError: errorOrNull(admin) },
      });
    } catch (err) {
      // The order itself is safe; only the failure note could not be stored
      console.error("Could not record order email failure:", err);
    }
  }

  return NextResponse.json(order, { status: 201 });
}
