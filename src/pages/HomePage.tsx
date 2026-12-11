import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  formatDuration,
  likeVideo,
  listVideos,
  unlikeVideo,
  uploadVideoWithProgress,
  type AuthMe,
  type VideoItem,
} from "../api";
import { AuthThumb } from "../components/AuthThumb";

interface HomePageProps {
  user: AuthMe;
  onLogout: () => void;
}

export function HomePage({ user, onLogout }: HomePageProps) {
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [showUpload, setShowUpload] = useState<boolean>(false);
  const [title, setTitle] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [likingId, setLikingId] = useState<number | null>(null);

  const loadVideos = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await listVideos();
      setVideos(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "failed to load videos");
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadVideos(false);
  }, [loadVideos]);

  // Poll quietly while any video is still transcoding
  useEffect(() => {
    const hasProcessing = videos.some((v) => v.status === "PROCESSING");
    if (!hasProcessing) return;

    const timer = window.setInterval(() => {
      loadVideos(true);
    }, 4000);

    return () => window.clearInterval(timer);
  }, [videos, loadVideos]);

  const userHasVideo = videos.some((v) => v.userId === user.userId);

  async function handleUpload(e: FormEvent) {
    e.preventDefault();
    setUploadError(null);

    if (!title.trim()) {
      setUploadError("title required");
      return;
    }
    if (!file) {
      setUploadError("video file required");
      return;
    }

    const formData = new FormData();
    formData.append("title", title.trim());
    if (description.trim()) {
      formData.append("description", description.trim());
    }
    formData.append("video", file);

    setUploading(true);
    setProgress(0);

    try {
      await uploadVideoWithProgress(user.userId, formData, setProgress);
      setTitle("");
      setDescription("");
      setFile(null);
      setShowUpload(false);
      await loadVideos(true);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function handleToggleLike(video: VideoItem) {
    if (likingId === video.id) return;
    setLikingId(video.id);
    setError(null);

    try {
      if (video.likedByMe) {
        await unlikeVideo(video.id, user.userId);
        setVideos((prev) =>
          prev.map((v) =>
            v.id === video.id
              ? { ...v, likedByMe: false, likesCount: Math.max(0, v.likesCount - 1) }
              : v
          )
        );
      } else {
        await likeVideo(video.id, user.userId);
        setVideos((prev) =>
          prev.map((v) =>
            v.id === video.id
              ? { ...v, likedByMe: true, likesCount: v.likesCount + 1 }
              : v
          )
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "like update failed");
    } finally {
      setLikingId(null);
    }
  }

  return (
    <main className="page">
      <header className="topbar">
        <Link to="/" className="brand"><b className="brand-mark">S</b><span>screenroom</span></Link>

        <div className="topbar-meta">
          <span className="user-chip"><b className="user-avatar">{user.username.slice(0,1).toUpperCase()}</b>{user.username}</span>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setUploadError(null);
              setShowUpload((prev) => !prev);
            }}
          >
            {showUpload ? "Close" : "+ Upload video"}
          </button>
          <button type="button" className="btn" onClick={onLogout}>
            Sign out
          </button>
        </div>
      </header>

      {showUpload && (
        <section className="upload-panel">
          <h2>Share a video</h2>

          {userHasVideo && (
            <div className="error-row">
              Your profile has reached its one video upload limit.
            </div>
          )}

          {uploadError && <div className="error-row">{uploadError}</div>}

          <form onSubmit={handleUpload}>
            <div className="field">
              <label htmlFor="upload-title">Video title</label>
              <input
                id="upload-title"
                type="text"
                className="input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Give your video a title"
                disabled={uploading || userHasVideo}
              />
            </div>

            <div className="field">
              <label htmlFor="upload-desc">Description <span className="muted">(optional)</span></label>
              <input
                id="upload-desc"
                type="text"
                className="input"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What should people know?"
                disabled={uploading || userHasVideo}
              />
            </div>

            <div className="field">
              <label htmlFor="upload-file">Choose a video · MP4, MKV or WebM · up to 100 MB</label>
              <input
                id="upload-file"
                type="file"
                accept=".mp4,.mkv,.webm,video/mp4,video/x-matroska,video/webm"
                className="file-input"
                disabled={uploading || userHasVideo}
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={uploading || userHasVideo}
            >
              {uploading ? `Uploading ${progress}%` : "Publish video"}
            </button>

            {uploading && (
              <div className="progress-track" aria-label="upload progress">
                <div className="progress-fill" style={{ width: `${progress}%` }} />
              </div>
            )}
          </form>
        </section>
      )}

      {error && <div className="error-row">{error}</div>}

      <div className="page-heading">
        <div><div className="eyebrow">Your personal collection</div><h1>Stories worth watching.</h1><p>A home for videos shared by your community.</p></div>
        {!loading && <span className="count-label">{videos.length} {videos.length === 1 ? "video" : "videos"}</span>}
      </div>

      {loading ? (
        <div className="state-line">Finding your videos…</div>
      ) : videos.length === 0 ? (
        <div className="empty-state"><h2>Your screenroom is ready.</h2><p>Be the first to share something worth watching.</p><button className="btn btn-primary" onClick={() => setShowUpload(true)}>Upload your first video</button></div>
      ) : (
        <>
          {videos[0].status === "READY" && <section className="featured">
            <Link to={`/watch/${videos[0].id}`} className="feature-image" aria-label={`Watch ${videos[0].title}`}><AuthThumb thumbnailUrl={videos[0].thumbnailUrl} status={videos[0].status} alt={videos[0].title} /></Link>
            <div className="feature-copy"><div className="eyebrow">In the screenroom</div><h2>{videos[0].title}</h2><p>{videos[0].description || "A story shared with the community. Settle in and enjoy the watch."}</p><div className="feature-meta"><span>By {videos[0].username}</span><i className="dot"/><span>{formatDuration(videos[0].duration)}</span><i className="dot"/><span>{videos[0].likesCount} likes</span></div><Link className="btn btn-accent" to={`/watch/${videos[0].id}`}>Watch video <span aria-hidden="true">↗</span></Link></div>
          </section>}
          <div className="section-heading"><h2>{videos[0].status === "READY" ? "More to discover" : "Recently shared"}</h2></div>
          <div className="video-grid">
          {videos.map((v) => {
            const isReady = v.status === "READY";
            const resText =
              v.resolution.length > 0
                ? v.resolution.map((r) => `${r}p`).join("/")
                : v.status.toLowerCase();
            const likeLabel = v.likesCount === 1 ? "1 like" : `${v.likesCount} likes`;

            return (
              <article key={v.id} className="video-card">
                {isReady ? <Link to={`/watch/${v.id}`} className="card-cover"><AuthThumb thumbnailUrl={v.thumbnailUrl} status={v.status} alt={v.title}/><span className="duration-badge">{formatDuration(v.duration)}</span></Link> : <div className="card-cover"><AuthThumb thumbnailUrl={v.thumbnailUrl} status={v.status} alt={v.title}/><span className="status-badge">{v.status === "PROCESSING" ? "Preparing video" : "Unavailable"}</span></div>}
                {isReady ? <Link to={`/watch/${v.id}`} className="card-title">{v.title}</Link> : <span className="card-title muted">{v.title}</span>}
                <div className="card-sub">Shared by {v.username} · {resText}</div>
                <div className="card-actions">
                  {isReady && (
                    <>
                      <button
                        type="button"
                        className={`btn ${v.likedByMe ? "btn-active" : ""}`}
                        disabled={likingId === v.id}
                        onClick={() => handleToggleLike(v)}
                      >
                        {v.likedByMe ? "♥ Liked" : "♡ Like"}
                      </button>
                      <Link to={`/watch/${v.id}`} className="btn">
                        Watch
                      </Link>
                    </>
                  )}
                  <span className="likes">{likeLabel}</span>
                </div>
              </article>
            );
          })}
          </div>
        </>
      )}
    </main>
  );
}
