import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AdminSidebar } from "@/components/admin/AdminSidebar";

// Admin pages must always read fresh data; never prerender them at build time.
export const dynamic = "force-dynamic";

// The login page is NOT inside this layout: it lives in the (admin-login) route group, so
// redirecting here when there is no session can't loop.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // The middleware is the first gate; this is a second one in case it is ever bypassed or misconfigured.
  const session = await auth();
  if (!session) redirect("/admin/login");

  let unreadMessages = 0;
  try {
    unreadMessages = await prisma.contactMessage.count({ where: { readAt: null } });
  } catch (err) {
    // A failed count must not take the whole admin down; the nav just shows no number
    console.error("Could not count unread messages:", err);
  }

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-bg">
      <AdminSidebar badges={{ "/admin/messages": unreadMessages }} />
      <main className="flex-1 min-w-0 p-6 md:p-8">{children}</main>
    </div>
  );
}
