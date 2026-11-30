// Lazy, viewport-aware autoplay for muted looping clips.
// <video data-src="..." data-rate="2" muted loop playsinline> loads only when it is
// visible (not inside a hidden tab) and near the viewport, and pauses when it leaves.

const reduceMotion =
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const onScreen = new WeakMap<HTMLVideoElement, boolean>();

function isShown(v: HTMLElement) {
  return v.offsetParent !== null || v.getClientRects().length > 0;
}

function applyRate(v: HTMLVideoElement) {
  const rate = Number(v.dataset.rate || 1);
  v.defaultPlaybackRate = rate;
  v.playbackRate = rate;
}

function activate(v: HTMLVideoElement) {
  if (!isShown(v) || !onScreen.get(v)) {
    if (!v.paused) v.pause();
    return;
  }
  if (!v.getAttribute("src") && v.dataset.src) {
    v.src = v.dataset.src;
    v.addEventListener("loadedmetadata", () => applyRate(v), { once: true });
  }
  applyRate(v);
  if (reduceMotion) {
    v.controls = true;
    return;
  }
  if (v.paused && !v.dataset.userPaused) v.play().catch(() => {});
}

const io =
  typeof window !== "undefined"
    ? new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            const v = e.target as HTMLVideoElement;
            onScreen.set(v, e.isIntersecting);
            activate(v);
          }
        },
        { rootMargin: "200px 0px" },
      )
    : null;

export function registerVideos(root: ParentNode = document) {
  root.querySelectorAll<HTMLVideoElement>("video[data-src]").forEach((v) => {
    if (v.dataset.registered) return;
    v.dataset.registered = "1";
    v.muted = true;
    io?.observe(v);
    if (!v.controls) {
      v.addEventListener("click", () => {
        if (v.paused) {
          delete v.dataset.userPaused;
          v.play().catch(() => {});
        } else {
          v.dataset.userPaused = "1";
          v.pause();
        }
      });
    }
  });
}

// Call after a tab switch: plays newly shown clips, pauses hidden ones,
// and restarts the visible group together so side-by-side panels stay in sync.
export function refreshVideos(root: ParentNode, restart = true) {
  root.querySelectorAll<HTMLVideoElement>("video[data-src]").forEach((v) => {
    if (!isShown(v)) {
      v.pause();
      return;
    }
    if (restart && v.getAttribute("src")) v.currentTime = 0;
    delete v.dataset.userPaused;
    activate(v);
  });
}
