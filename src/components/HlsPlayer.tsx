import { useEffect, useRef, useState } from "react";
import Hls from "hls.js";
import { apiUrl, formatDuration, getToken } from "../api";

interface QualityLevel {
  index: number;
  height: number;
  label: string;
}

interface HlsPlayerProps {
  srcPath: string;
  availableResolutions: string[];
}

export function HlsPlayer({ srcPath, availableResolutions }: HlsPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);

  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [levels, setLevels] = useState<QualityLevel[]>([]);
  const [selectedLevel, setSelectedLevel] = useState<number>(-1);
  const [activeHeight, setActiveHeight] = useState<number | null>(null);
  const [speed, setSpeed] = useState<number>(1);
  const [streamError, setStreamError] = useState<string | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const fullSrc = apiUrl(srcPath);
    setStreamError(null);
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setLevels([]);
    setSelectedLevel(-1);
    setActiveHeight(null);

    if (Hls.isSupported()) {
      const hls = new Hls({
        xhrSetup: (xhr) => {
          xhr.withCredentials = true;
          const token = getToken();
          if (token) {
            xhr.setRequestHeader("Authorization", `Bearer ${token}`);
          }
        },
      });
      hlsRef.current = hls;

      hls.loadSource(fullSrc);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, (_event, data) => {
        const parsedLevels: QualityLevel[] = data.levels
          .map((lvl, idx) => ({
            index: idx,
            height: lvl.height || Number(availableResolutions[idx] || 0),
            label: `${lvl.height || availableResolutions[idx] || idx}p`,
          }))
          .sort((a, b) => b.height - a.height);

        setLevels(parsedLevels);
        if (parsedLevels.length > 0) {
          setActiveHeight(parsedLevels[0].height);
        }
      });

      hls.on(Hls.Events.LEVEL_SWITCHED, (_event, data) => {
        const lvl = hls.levels[data.level];
        if (lvl?.height) {
          setActiveHeight(lvl.height);
        }
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          setStreamError(`stream failed (${data.details})`);
        }
      });

      return () => {
        hls.destroy();
        hlsRef.current = null;
      };
    }

    if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = fullSrc;
      return;
    }

    setStreamError("hls playback not supported in this browser");
  }, [srcPath, availableResolutions]);

  function togglePlay() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  }

  function toggleMute() {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setMuted(video.muted);
  }

  function handleSeek(nextTime: number) {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = nextTime;
    setCurrentTime(nextTime);
  }

  function handleQualityChange(val: string) {
    const levelIndex = Number(val);
    setSelectedLevel(levelIndex);
    if (hlsRef.current) {
      hlsRef.current.currentLevel = levelIndex;
    }
  }

  function handleSpeedChange(val: string) {
    const rate = Number(val);
    setSpeed(rate);
    if (videoRef.current) {
      videoRef.current.playbackRate = rate;
    }
  }

  function toggleFullscreen() {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      el.requestFullscreen().catch(() => {});
    }
  }

  return (
    <div ref={containerRef}>
      {streamError && <div className="error-row">{streamError}</div>}

      <div className="player-frame">
        <video
          ref={videoRef}
          className="player-video"
          playsInline
          onClick={togglePlay}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
          onTimeUpdate={() => {
            if (videoRef.current) {
              setCurrentTime(videoRef.current.currentTime);
            }
          }}
          onLoadedMetadata={() => {
            if (videoRef.current) {
              setDuration(videoRef.current.duration || 0);
            }
          }}
        />

        <div className="player-bar">
          <input
            className="player-seek"
            type="range"
            min={0}
            max={duration || 100}
            step={0.1}
            value={Math.min(currentTime, duration || 100)}
            onChange={(e) => handleSeek(Number(e.target.value))}
            aria-label="seek"
          />

          <div className="player-controls">
            <div className="player-group">
              <button type="button" className="btn btn-primary" onClick={togglePlay}>
                {playing ? "pause" : "play"}
              </button>
              <button type="button" className="btn" onClick={toggleMute}>
                {muted ? "unmute" : "mute"}
              </button>
              <span className="mono muted">
                {formatDuration(currentTime)} / {formatDuration(duration)}
              </span>
            </div>

            <div className="player-group">
              <label htmlFor="quality-select" className="mono muted">
                quality
              </label>
              <select
                id="quality-select"
                className="ctrl-select"
                value={selectedLevel}
                onChange={(e) => handleQualityChange(e.target.value)}
              >
                <option value={-1}>
                  {activeHeight ? `auto (${activeHeight}p)` : "auto"}
                </option>
                {levels.map((lvl) => (
                  <option key={lvl.index} value={lvl.index}>
                    {lvl.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="playback speed"
                className="ctrl-select"
                value={speed}
                onChange={(e) => handleSpeedChange(e.target.value)}
              >
                <option value={0.75}>0.75x</option>
                <option value={1}>1.0x</option>
                <option value={1.25}>1.25x</option>
                <option value={1.5}>1.5x</option>
                <option value={2}>2.0x</option>
              </select>

              <button type="button" className="btn" onClick={toggleFullscreen}>
                fullscreen
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
