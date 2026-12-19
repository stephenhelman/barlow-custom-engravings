/** Shown when the alert email to the admin failed, meaning this record may have gone unnoticed. */
export function EmailAlertBadge() {
  return (
    <span
      title="The alert email to you did not send. Open for details."
      className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium font-body tracking-wide uppercase bg-red-900/50 text-red-300 border border-red-800/60"
    >
      Email alert failed
    </span>
  );
}
