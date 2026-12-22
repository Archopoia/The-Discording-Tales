// @ts-nocheck
/**
 * Showcase video and pitch slider.
 * The peoples/origins column lives in archive/landing-slideshow/ and is not loaded.
 *
 * Pitch: click/tap the deck to open full screen. On phones, request landscape
 * (Fullscreen API + orientation.lock when available; CSS rotate fallback otherwise).
 * Browser Back closes the deck and returns to #hero via pushState/popstate.
 */

const PITCH_FS_STATE = 'tdtPitchFs';

const ICON_EXPAND =
  '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path fill="currentColor" d="M3 9V3h6v2H5v4H3zm12-6h6v6h-2V5h-4V3zM3 15h2v4h4v2H3v-6zm16 0h2v6h-6v-2h4v-4z"/></svg>';
const ICON_CLOSE = '<span aria-hidden="true">×</span>';

function silenceShowcase(video: HTMLVideoElement) {
  if (!video.muted) video.muted = true;
  video.defaultMuted = true;
  if (video.volume !== 0) video.volume = 0;
  const tracks = (video as HTMLVideoElement & { audioTracks?: { length: number; [i: number]: { enabled: boolean } } }).audioTracks;
  if (!tracks) return;
  for (let i = 0; i < tracks.length; i++) tracks[i].enabled = false;
}

export function initShowcaseVideo() {
  const video = document.querySelector<HTMLVideoElement>('[data-ambient-video]');
  if (!video) return;
  silenceShowcase(video);
  video.addEventListener('volumechange', () => silenceShowcase(video));
  video.addEventListener('loadedmetadata', () => silenceShowcase(video));
  const play = () => {
    silenceShowcase(video);
    video.play().catch(() => {});
  };
  const arm = () => {
    if (video.preload === 'none') video.preload = 'metadata';
    if (!video.src && video.querySelector('source')) {
      // force load after preload change
      video.load();
    }
    if (video.readyState >= 2) play();
    else video.addEventListener('canplay', play, { once: true });
  };
  // Only pull the MP4 when the showcase is near the viewport.
  if (typeof IntersectionObserver === 'undefined') {
    arm();
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      arm();
    },
    { rootMargin: '200px 0px' },
  );
  io.observe(video);
}

function isPhoneLike(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const narrow = window.matchMedia('(max-width: 900px)').matches;
  const touch = (navigator.maxTouchPoints || 0) > 0;
  // Touch + narrow covers iPhone Safari (and Playwright mobile), where
  // (pointer: coarse) is not always reported.
  return narrow && (coarse || touch);
}

function isPortrait(): boolean {
  return window.matchMedia('(orientation: portrait)').matches;
}

async function tryFullscreenAndLandscape(el: HTMLElement): Promise<boolean> {
  let locked = false;
  const req =
    el.requestFullscreen?.bind(el) ||
    (el as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> }).webkitRequestFullscreen?.bind(el);
  if (req) {
    try {
      await req();
    } catch {
      /* CSS immersive still covers the viewport */
    }
  }
  const orient = screen.orientation as ScreenOrientation & {
    lock?: (mode: string) => Promise<void>;
  };
  if (orient?.lock) {
    try {
      await orient.lock('landscape');
      locked = true;
    } catch {
      /* iOS Safari denies; CSS rotate fallback covers this */
    }
  }
  return locked;
}

function exitBrowserFullscreen(): void {
  const doc = document as Document & {
    webkitExitFullscreen?: () => void;
    webkitFullscreenElement?: Element;
  };
  if (document.fullscreenElement || doc.webkitFullscreenElement) {
    try {
      if (document.exitFullscreen) document.exitFullscreen();
      else doc.webkitExitFullscreen?.();
    } catch {
      /* ignore */
    }
  }
  try {
    screen.orientation?.unlock?.();
  } catch {
    /* ignore */
  }
}

function paintFsToggle(btn: HTMLButtonElement, immersive: boolean): void {
  if (immersive) {
    btn.classList.add('is-close');
    btn.setAttribute('aria-label', 'Close full screen');
    btn.setAttribute('title', 'Close full screen');
    btn.innerHTML = ICON_CLOSE;
  } else {
    btn.classList.remove('is-close');
    btn.setAttribute('aria-label', 'Full screen');
    btn.setAttribute('title', 'Full screen');
    btn.innerHTML = ICON_EXPAND;
  }
}

function syncHintLang(hint: HTMLElement): void {
  const fr =
    document.documentElement.lang?.toLowerCase().startsWith('fr') ||
    /[?&]lang=fr\b/i.test(location.search) ||
    document.body?.classList.contains('lang-fr');
  hint.textContent = fr ? hint.dataset.fr || hint.textContent : hint.dataset.en || hint.textContent;
}

function scrollToHero(): void {
  try {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  } catch {
    /* ignore */
  }
  const go = () => {
    const w = window as Window & {
      __TDT_LENIS__?: { scrollTo: (t: number | string | HTMLElement, o?: { immediate?: boolean }) => void; stop?: () => void; start?: () => void };
    };
    const lenis = w.__TDT_LENIS__;
    const hero = document.getElementById('hero');
    if (lenis?.scrollTo) {
      try {
        // Native scrollIntoView fights Lenis; drive Lenis directly.
        if (hero) lenis.scrollTo(hero, { immediate: true });
        else lenis.scrollTo(0, { immediate: true });
      } catch {
        window.scrollTo(0, 0);
      }
      return;
    }
    if (hero) hero.scrollIntoView({ behavior: 'auto', block: 'start' });
    else window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  };
  go();
  // history.back() / popstate often restores the prior scroll position after us.
  requestAnimationFrame(go);
  window.setTimeout(go, 0);
  window.setTimeout(go, 50);
  window.setTimeout(go, 120);
  window.setTimeout(go, 250);
}

function historyHasPitchFs(): boolean {
  const st = history.state as { [PITCH_FS_STATE]?: boolean } | null;
  return !!(st && st[PITCH_FS_STATE]);
}

export function initPitchSlider() {
  const root = document.getElementById('landing-pitch');
  if (!root) return;
  const slides = Array.from(root.querySelectorAll<HTMLElement>('.pitch-slider__slide'));
  const prev = root.querySelector<HTMLButtonElement>('.pitch-slider__nav--prev');
  const next = root.querySelector<HTMLButtonElement>('.pitch-slider__nav--next');
  if (!slides.length || !prev || !next) return;

  let index = 0;
  let immersive = false;
  let historyPushed = false;
  let suppressingPop = false;
  let orientationLocked = false;
  let browserFsActive = false;

  // Close + rotate hint stay on the unrotated shell so CSS landscape can
  // rotate only .pitch-slider__viewport (UA :fullscreen forces transform:none
  // on the fullscreen element itself).
  let toggle = root.querySelector<HTMLButtonElement>('.pitch-slider__fs');
  if (!toggle) {
    toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'pitch-slider__fs';
    paintFsToggle(toggle, false);
    root.appendChild(toggle);
  } else if (toggle.parentElement !== root) {
    root.appendChild(toggle);
  }

  let hint = root.querySelector<HTMLElement>('.pitch-slider__rotate-hint');
  if (!hint) {
    hint = document.createElement('p');
    hint.className = 'pitch-slider__rotate-hint';
    hint.hidden = true;
    hint.setAttribute('aria-live', 'polite');
    hint.dataset.en = 'Rotate your phone for the full pitch';
    hint.dataset.fr = 'Tournez le téléphone pour tout le pitch';
    hint.textContent = hint.dataset.en;
    root.appendChild(hint);
  } else if (hint.parentElement !== root) {
    root.appendChild(hint);
  }

  const show = (nextIndex: number) => {
    index = Math.max(0, Math.min(slides.length - 1, nextIndex));
    slides.forEach((slide, i) => {
      const on = i === index;
      slide.classList.toggle('is-active', on);
      slide.toggleAttribute('hidden', !on);
    });
    prev.disabled = index === 0;
    next.disabled = index === slides.length - 1;
  };

  const applyCssLandscapeFallback = () => {
    // If the device is still portrait after lock attempt, rotate in CSS.
    // (Chromium often "succeeds" at orientation.lock without leaving portrait.)
    const need = immersive && isPhoneLike() && isPortrait();
    root.classList.toggle('pitch-slider--css-landscape', need);
    document.documentElement.classList.toggle('pitch-fs-css-rotate', need);
    if (need || (immersive && isPhoneLike() && window.matchMedia('(orientation: landscape)').matches)) {
      hint.hidden = true;
    } else if (immersive && isPhoneLike()) {
      syncHintLang(hint);
      hint.hidden = false;
    } else {
      hint.hidden = true;
    }
  };

  const enter = () => {
    if (immersive) return;
    immersive = true;
    root.classList.add('is-immersive');
    document.documentElement.classList.add('pitch-fs-open');
    paintFsToggle(toggle, true);
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', 'Pitch deck full screen');

    if (!historyHasPitchFs()) {
      try {
        history.pushState({ [PITCH_FS_STATE]: true }, '', location.href);
        historyPushed = true;
      } catch {
        historyPushed = false;
      }
    } else {
      historyPushed = true;
    }

    const phone = isPhoneLike();
    if (phone) {
      syncHintLang(hint);
      hint.hidden = false;
    } else {
      hint.hidden = true;
    }

    void tryFullscreenAndLandscape(root).then((locked) => {
      if (!immersive) return;
      orientationLocked = locked;
      const doc = document as Document & { webkitFullscreenElement?: Element };
      browserFsActive = !!(document.fullscreenElement || doc.webkitFullscreenElement);
      applyCssLandscapeFallback();
      if (window.matchMedia('(orientation: landscape)').matches || root.classList.contains('pitch-slider--css-landscape')) {
        hint.hidden = true;
      }
      if (phone) {
        window.setTimeout(() => {
          if (!immersive) return;
          if (
            window.matchMedia('(orientation: landscape)').matches ||
            root.classList.contains('pitch-slider--css-landscape')
          ) {
            hint.hidden = true;
          }
        }, 4500);
      }
    });

    toggle.focus({ preventScroll: true });
  };

  const exit = (opts: { fromPopstate?: boolean; skipHistory?: boolean } = {}) => {
    if (!immersive) return;
    immersive = false;
    orientationLocked = false;
    browserFsActive = false;
    root.classList.remove('is-immersive', 'pitch-slider--css-landscape');
    document.documentElement.classList.remove('pitch-fs-open', 'pitch-fs-css-rotate');
    paintFsToggle(toggle, false);
    hint.hidden = true;
    root.removeAttribute('aria-modal');
    root.removeAttribute('role');
    root.removeAttribute('aria-label');
    exitBrowserFullscreen();
    scrollToHero();

    if (!opts.fromPopstate && !opts.skipHistory && historyPushed && historyHasPitchFs()) {
      suppressingPop = true;
      historyPushed = false;
      try {
        if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
        history.back();
      } catch {
        suppressingPop = false;
      }
      // Re-assert hero after the browser's scroll restoration from history.back().
      scrollToHero();
      window.setTimeout(() => {
        suppressingPop = false;
      }, 150);
    } else {
      historyPushed = false;
    }
  };

  prev.addEventListener('click', (e) => {
    e.stopPropagation();
    show(index - 1);
  });
  next.addEventListener('click', (e) => {
    e.stopPropagation();
    show(index + 1);
  });

  toggle.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (immersive) exit();
    else enter();
  });

  // Click/tap the deck (slides) → full screen. Nav + FS toggle stopPropagation.
  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement | null;
    if (!t) return;
    if (t.closest('.pitch-slider__nav, .pitch-slider__fs')) return;
    if (!immersive) enter();
  });

  root.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      show(index - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      show(index + 1);
    } else if (e.key === 'Escape' && immersive) {
      e.preventDefault();
      exit();
    } else if ((e.key === 'Enter' || e.key === ' ') && !immersive) {
      e.preventDefault();
      enter();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && immersive) {
      e.preventDefault();
      exit();
    }
  });

  window.addEventListener('popstate', () => {
    if (suppressingPop) {
      suppressingPop = false;
      return;
    }
    if (immersive) {
      exit({ fromPopstate: true });
    }
  });

  const onFsChange = () => {
    const doc = document as Document & { webkitFullscreenElement?: Element };
    const fsEl = document.fullscreenElement || doc.webkitFullscreenElement;
    if (immersive && browserFsActive && !fsEl) {
      // User dismissed browser fullscreen (Escape / gesture) - close pitch UI too.
      exit();
    }
  };
  document.addEventListener('fullscreenchange', onFsChange);
  document.addEventListener('webkitfullscreenchange', onFsChange);

  const onOrient = () => {
    if (!immersive) return;
    applyCssLandscapeFallback();
    if (window.matchMedia('(orientation: landscape)').matches) hint.hidden = true;
  };
  window.addEventListener('orientationchange', onOrient);
  window.matchMedia('(orientation: portrait)').addEventListener?.('change', onOrient);

  show(0);
}
