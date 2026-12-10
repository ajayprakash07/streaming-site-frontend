import { useEffect, useState } from "react";
import { apiUrl, authHeaders } from "../api";

interface AuthThumbProps {
  thumbnailUrl: string | null;
  status: string;
  alt: string;
}

export function AuthThumb({ thumbnailUrl, status, alt }: AuthThumbProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!thumbnailUrl) {
      setBlobUrl(null);
      return;
    }

    let revoked = false;
    let objectUrl: string | null = null;
    const controller = new AbortController();

    fetch(apiUrl(thumbnailUrl), {
      credentials: "include",
      headers: authHeaders(),
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (!blob || revoked) return;
        objectUrl = URL.createObjectURL(blob);
        setBlobUrl(objectUrl);
      })
      .catch(() => {
        // Fallback to plain status text box
      });

    return () => {
      revoked = true;
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [thumbnailUrl]);

  return (
    <div className="thumb-frame">
      {blobUrl ? (
        <img src={blobUrl} alt={alt} />
      ) : (
        <span className="mono muted">{status.toLowerCase()}</span>
      )}
    </div>
  );
}
