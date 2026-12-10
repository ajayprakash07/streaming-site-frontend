export interface UserSummary {
  id: number;
  username: string;
}

export interface AuthMe {
  userId: number;
  username: string;
}

export interface VideoItem {
  id: number;
  title: string;
  description: string | null;
  duration: number | null;
  url: string;
  resolution: string[];
  status: "PROCESSING" | "READY" | "FAILED" | string;
  createdAt: string;
  userId: number;
  username: string;
  likesCount: number;
  likedByMe: boolean;
  thumbnailUrl: string | null;
}

const TOKEN_KEY = "stream_auth_token";

export const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

export function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function authHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const headers: Record<string, string> = { ...extra };
  const token = getToken();
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
}

export class ApiClientError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function requestJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(apiUrl(path), {
    ...init,
    credentials: "include",
    headers: authHeaders(
      init.headers ? (init.headers as Record<string, string>) : {}
    ),
  });

  const text = await res.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = null;
  }

  if (!res.ok) {
    const obj = parsed as { error?: string; message?: string } | null;
    const msg = obj?.error || obj?.message || `request failed (${res.status})`;
    throw new ApiClientError(res.status, msg);
  }

  return parsed as T;
}

export async function fetchUsers(): Promise<UserSummary[]> {
  const res = await requestJson<{ users: UserSummary[] }>("/auth/users");
  return res.users;
}

export async function fetchMe(): Promise<AuthMe> {
  return requestJson<AuthMe>("/auth/me");
}

export async function login(userId: number, pin: string): Promise<AuthMe> {
  const res = await requestJson<{
    ok: boolean;
    user: UserSummary;
    token?: string;
  }>("/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, pin }),
  });

  if (res.token) {
    setToken(res.token);
  }
  return { userId: res.user.id, username: res.user.username };
}

export async function logout(): Promise<void> {
  try {
    await requestJson<{ ok: boolean }>("/auth/logout", { method: "POST" });
  } finally {
    setToken(null);
  }
}

export async function listVideos(): Promise<VideoItem[]> {
  const res = await requestJson<{ data: VideoItem[] }>("/api/videos");
  return res.data;
}

export async function getVideo(videoId: number): Promise<VideoItem> {
  const res = await requestJson<{ data: VideoItem }>(`/api/videos/${videoId}`);
  return res.data;
}

export async function likeVideo(videoId: number, userId: number): Promise<void> {
  await requestJson(`/api/component/video/${videoId}/user/${userId}/Like`, {
    method: "POST",
  });
}

export async function unlikeVideo(videoId: number, userId: number): Promise<void> {
  await requestJson(`/api/component/video/${videoId}/user/${userId}/RemoveLike`, {
    method: "POST",
  });
}

export function uploadVideoWithProgress(
  userId: number,
  formData: FormData,
  onProgress: (percent: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", apiUrl(`/api/upload/${userId}`));
    xhr.withCredentials = true;

    const token = getToken();
    if (token) {
      xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    }

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        onProgress(Math.round((ev.loaded / ev.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve();
        return;
      }

      let message = `upload failed (${xhr.status})`;
      try {
        const parsed = JSON.parse(xhr.responseText) as {
          message?: string;
          error?: string;
        };
        if (parsed.message || parsed.error) {
          message = `${parsed.message || parsed.error} (${xhr.status})`;
        }
      } catch {
        // keep status message
      }
      reject(new ApiClientError(xhr.status, message));
    };

    xhr.onerror = () => {
      reject(new ApiClientError(0, "upload failed (network error)"));
    };

    xhr.send(formData);
  });
}

export function formatDuration(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return "--:--";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toISOString().slice(0, 10);
}
