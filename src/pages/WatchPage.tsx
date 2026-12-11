import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  formatDate,
  formatDuration,
  getVideo,
  likeVideo,
  unlikeVideo,
  type AuthMe,
  type VideoItem,
} from "../api";
import { HlsPlayer } from "../components/HlsPlayer";

interface WatchPageProps {
  user: AuthMe;
  onLogout: () => void;
}

export function WatchPage({ user, onLogout }: WatchPageProps) {
  const { id } = useParams<{ id: string }>();
  const videoId = Number(id);

  const [video, setVideo] = useState<VideoItem | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [disliked, setDisliked] = useState<boolean>(false);
  const [busyReaction, setBusyReaction] = useState<boolean>(false);

  const loadVideo = useCallback(
    async (silent = false) => {
      if (!Number.isInteger(videoId) || videoId <= 0) {
        setError("invalid video id");
        setLoading(false);
        return;
      }

      if (!silent) setLoading(true);
      try {
        const data = await getVideo(videoId);
        setVideo(data);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "could not load video");
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [videoId]
  );

  useEffect(() => {
    setDisliked(false);
    loadVideo(false);
  }, [loadVideo]);

  useEffect(() => {
    if (video?.status !== "PROCESSING") return;
    const timer = window.setInterval(() => {
      loadVideo(true);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [video?.status, loadVideo]);

  async function handleLike() {
    if (!video || busyReaction) return;
    setBusyReaction(true);
    setError(null);

    try {
      if (video.likedByMe) {
        await unlikeVideo(video.id, user.userId);
        setVideo({
          ...video,
          likedByMe: false,
          likesCount: Math.max(0, video.likesCount - 1),
        });
      } else {
        await likeVideo(video.id, user.userId);
        setDisliked(false);
        setVideo({
          ...video,
          likedByMe: true,
          likesCount: video.likesCount + 1,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "failed to update like");
    } finally {
      setBusyReaction(false);
    }
  }

  async function handleDislike() {
    if (!video || busyReaction) return;
    setError(null);

    if (video.likedByMe) {
      setBusyReaction(true);
      try {
        await unlikeVideo(video.id, user.userId);
        setVideo({
          ...video,
          likedByMe: false,
          likesCount: Math.max(0, video.likesCount - 1),
        });
        setDisliked(true);
      } catch (err) {
        setError(err instanceof Error ? err.message : "failed to dislike");
      } finally {
        setBusyReaction(false);
      }
      return;
    }

    setDisliked((prev) => !prev);
  }

  return (
    <main className="page watch-page">
      <header className="topbar">
        <Link to="/" className="brand"><b className="brand-mark">S</b><span>screenroom</span></Link>

        <div className="topbar-meta">
          <Link to="/" className="watch-back">← <span>All videos</span></Link>
          <span className="user-chip"><b className="user-avatar">{user.username.slice(0,1).toUpperCase()}</b>{user.username}</span>
          <button type="button" className="btn" onClick={onLogout}>
            Sign out
          </button>
        </div>
      </header>

      {error && <div className="error-row">{error}</div>}

      {loading ? (
        <div className="state-line">loading</div>
      ) : !video ? (
        <div className="state-line">video not found</div>
      ) : (
        <>
          {video.status === "READY" ? (
            <HlsPlayer srcPath={video.url} availableResolutions={video.resolution} />
          ) : (
            <div className="state-line">
              {video.status === "PROCESSING" ? "Your video is being prepared…" : "This video is unavailable."}
            </div>
          )}

          <div className="watch-meta-row">
            <div>
              <h1 style={{ fontSize: "clamp(1.6rem, 3.5vw, 2.3rem)" }}>
                {video.title}
              </h1>
              <div className="mono muted" style={{ marginTop: "8px" }}>
                id {video.id} · by {video.username.toLowerCase()} ·{" "}
                {formatDuration(video.duration)} ·{" "}
                {video.resolution.map((r) => `${r}p`).join(", ") || "processing"} ·{" "}
                {formatDate(video.createdAt)} ·{" "}
                {video.likesCount === 1 ? "1 like" : `${video.likesCount} likes`}
              </div>
            </div>

            <div className="player-group">
              <button
                type="button"
                className={`btn ${video.likedByMe ? "btn-active" : ""}`}
                disabled={busyReaction}
                onClick={handleLike}
              >
                {video.likedByMe ? "♥ Liked" : "♡ Like"} · {video.likesCount}
              </button>
              <button
                type="button"
                className={`btn ${disliked ? "btn-active" : ""}`}
                disabled={busyReaction}
                onClick={handleDislike}
              >
                {disliked ? "Disliked" : "Dislike"}
              </button>
            </div>
          </div>

          {video.description && (
            <div className="watch-desc">{video.description}</div>
          )}

          <div className="watch-future">
            A video shared in your screenroom.
          </div>
        </>
      )}
    </main>
  );
}
