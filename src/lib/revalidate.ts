import { revalidatePath } from "next/cache";

// Public pages that show items, tags or offerings. Call after any successful
// admin write to those tables so the static pages are rebuilt on next visit.
const PUBLIC_PATHS = ["/", "/gallery", "/shop", "/order", "/sitemap.xml"];

export function revalidatePublicPages(): void {
  for (const path of PUBLIC_PATHS) revalidatePath(path);
}
