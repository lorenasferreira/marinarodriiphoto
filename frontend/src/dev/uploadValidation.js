export const imageAccept = ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp";

export function uploadError(error) {
  if (error.name === "TimeoutError" || [408, 504].includes(error.status)) return "timeout";
  if (error.name === "AbortError") return "cancelled";
  if (error instanceof TypeError) return "network";
  switch (error.status) {
    case 400:
      if (/dimensions/.test(error.message)) return "dimensions";
      if (/decode|nonempty|uploaded file/.test(error.message)) return "invalid";
      return "fields";
    case 401: return "session";
    case 403: return "forbidden";
    case 404: return "missing";
    case 413: return "size";
    case 415: return "format";
    case 429: return "busy";
    case 502: return error.message.startsWith("Could not confirm the Cloudinary upload.") ? "media" : "server";
    default: return "server";
  }
}
