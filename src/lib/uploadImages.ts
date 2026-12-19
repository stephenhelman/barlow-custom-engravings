// Browser-side upload of customer reference photos: presign with our API, then PUT to storage.
// Both steps are checked, and the result says which file failed and why.

export type UploadResult =
  | { ok: true; urls: string[] }
  | { ok: false; message: string };

export async function uploadReferenceImages(files: File[], folder = "orders"): Promise<UploadResult> {
  const urls: string[] = [];

  for (const file of files) {
    // Step 1: ask our API for a presigned upload URL
    let presign: { url?: string; publicUrl?: string; error?: string };
    try {
      const res = await fetch("/api/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filename: file.name, contentType: file.type, folder }),
      });
      presign = await res.json().catch(() => ({}));
      if (!res.ok || !presign.url || !presign.publicUrl) {
        return {
          ok: false,
          message: `"${file.name}" couldn't be prepared for upload (error ${res.status}${presign.error ? `: ${presign.error}` : ""}).`,
        };
      }
    } catch {
      return { ok: false, message: `"${file.name}" couldn't be uploaded because we couldn't reach the server. Check your connection.` };
    }

    // Step 2: send the file straight to storage
    try {
      const put = await fetch(presign.url, { method: "PUT", body: file, headers: { "Content-Type": file.type } });
      if (!put.ok) {
        return { ok: false, message: `"${file.name}" was rejected by our photo storage (error ${put.status}).` };
      }
    } catch {
      return { ok: false, message: `"${file.name}" couldn't be uploaded. Check your connection and try again.` };
    }

    urls.push(presign.publicUrl);
  }

  return { ok: true, urls };
}
