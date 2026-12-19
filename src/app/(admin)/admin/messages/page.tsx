import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { MessagesClient } from "@/components/admin/MessagesClient";

export const metadata = { title: "Messages — Admin" };

export default async function MessagesPage() {
  // Checked here as well as in the layout and middleware: these are visitors' personal details
  const session = await auth();
  if (!session) redirect("/admin/login");

  const messages = await prisma.contactMessage.findMany({ orderBy: { createdAt: "desc" } });

  return (
    <div className="max-w-3xl">
      <h1 className="font-display text-2xl font-semibold text-text mb-6">Messages</h1>
      <MessagesClient initialMessages={messages} />
    </div>
  );
}
