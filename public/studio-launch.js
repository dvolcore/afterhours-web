// Begin the studio film while Expo loads. Never delay an invite or a resumed date.
(() => {
  const seen = 'afterhours.studio.seen';
  if (location.pathname !== '/' || location.search || location.hash ||
      (performance.getEntriesByType?.('navigation')[0]?.type ?? 'navigate') !== 'navigate' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  let quiet = false;
  try {
    if (sessionStorage.getItem(seen)) return;
    quiet = localStorage.getItem('bell.quiet') === '1' || localStorage.getItem('afterhours.music.enabled') === 'off';
  } catch { /* Private browsing may disable storage. */ }

  const screen = document.createElement('div');
  screen.id = 'studio-launch';
  screen.innerHTML = `
    <style>
      #studio-launch { position:fixed; inset:0; z-index:9999; background:#08090b; display:grid; place-items:center; transition:opacity 250ms }
      /* Preserve the gold title and the rim of the stamp even on very tall phones. */
      #studio-launch video { position:absolute; width:100%; height:100%; max-width:56.25dvh; max-height:198vw; object-fit:cover }
      @media (max-aspect-ratio:50/99) {
        #studio-launch video { -webkit-mask-image:linear-gradient(transparent,black 7%,black 93%,transparent); mask-image:linear-gradient(transparent,black 7%,black 93%,transparent) }
      }
      #studio-launch div { position:absolute; top:calc(env(safe-area-inset-top, 0px) + 12px); right:16px; display:flex; gap:12px }
      #studio-launch button { display:grid; place-items:center; color:#fff4db; min-width:44px; height:44px; border:0; border-radius:50%; background:#0c070699; cursor:pointer }
      #studio-launch button:last-child { font:14px system-ui; text-shadow:0 1px 4px black; background:none }
      #studio-launch.idle div:not(:focus-within) { opacity:0; transition:opacity 300ms; pointer-events:none }
    </style>
    <video playsinline preload="auto" aria-label="After Hours. A hand stamps a gold monogram into red sealing wax."></video>
    <div>
      <button type="button">
        <svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.65" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M3 9h4l5-4v14l-5-4H3Z"/><path/>
        </svg>
      </button>
      <button type="button" aria-label="Skip After Hours intro">Skip</button>
    </div>`;
  const film = screen.querySelector('video');
  const [sound, skip] = screen.querySelectorAll('button');
  const icon = sound.querySelector('path:last-child');
  function mute(value) {
    film.muted = value;
    sound.setAttribute('aria-label', value ? 'Turn intro sound on' : 'Mute intro');
    icon.setAttribute('d', value ? 'M16 10l5 5m0-5-5 5' : 'M16 9q3 3 0 6m3-9q6 6 0 12');
  }
  mute(quiet);
  document.body.append(screen);

  let release;
  window.afterHoursStudio = new Promise(resolve => { release = resolve; });
  let finished = false;
  let timer, hideControls;
  function finish() {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    clearTimeout(hideControls);
    try { sessionStorage.setItem(seen, '1'); } catch { /* Optional. */ }
    film.pause();
    screen.style.pointerEvents = 'none';
    screen.style.opacity = '0';
    release();
    setTimeout(() => {
      screen.remove();
      film.removeAttribute('src');
      film.load();
    }, 260);
  }
  // Allow a slow first frame, but never trap a visitor behind a failed download.
  function watchdog() {
    clearTimeout(timer);
    if (!finished) timer = setTimeout(finish, 10000);
  }
  function showControls() {
    screen.classList.remove('idle');
    clearTimeout(hideControls);
    if (!film.paused) hideControls = setTimeout(() => screen.classList.add('idle'), 2200);
  }
  skip.onclick = finish;
  sound.onclick = () => { mute(!film.muted); showControls(); };
  film.onclick = showControls;
  film.onplaying = showControls;
  film.onended = film.onerror = finish;
  film.ontimeupdate = watchdog;
  film.src = '/film/after-hours/seal-v2.mp4';
  watchdog();
  film.play().catch(error => {
    if (finished || film.muted || error.name !== 'NotAllowedError') return finish();
    // Most mobile browsers require a gesture for sound, but permit silent playback.
    mute(true);
    film.play().catch(finish);
  });
})();
