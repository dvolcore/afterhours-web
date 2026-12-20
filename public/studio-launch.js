// Begin the studio film while Expo loads. Never delay an invite or a resumed date.
(() => {
  const seen = 'afterhours.studio.seen';
  const weekMs = 7 * 24 * 60 * 60 * 1000;
  // If the film has not begun to play this long after the page was requested, drop it and show the app.
  const startDeadlineMs = 4000;
  if (location.pathname !== '/' || location.search || location.hash ||
      (performance.getEntriesByType?.('navigation')[0]?.type ?? 'navigate') !== 'navigate' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  let quiet = false;
  try {
    // Returning visitors skip the film for a week. A tab keeps the flag too, in case the device refuses lasting storage.
    const last = Number(localStorage.getItem(seen));
    if (sessionStorage.getItem(seen) || (last > 0 && Date.now() - last < weekMs)) return;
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
      /* Only the sound button rests when idle. Skip stays on screen for the whole film. */
      #studio-launch.idle button:first-child:not(:focus) { opacity:0; transition:opacity 300ms; pointer-events:none }
    </style>
    <video playsinline preload="auto" poster="/film/after-hours/seal-v2-lite.jpg" aria-label="After Hours. A hand stamps a gold monogram into red sealing wax."></video>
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
  let played = false;
  let timer, deadline, hideControls;
  function finish() {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    clearTimeout(deadline);
    clearTimeout(hideControls);
    try { sessionStorage.setItem(seen, '1'); } catch { /* Optional. */ }
    // Only a film that really began counts as seen for the week. A slow or failed download gets another chance next visit.
    if (played) try { localStorage.setItem(seen, String(Date.now())); } catch { /* Optional. */ }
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
  film.onplaying = () => { played = true; clearTimeout(deadline); showControls(); };
  film.onended = finish;
  film.ontimeupdate = watchdog;
  const connection = window.navigator?.connection;
  const mobileFilm = window.matchMedia('(max-width: 800px)').matches
    || connection?.saveData || connection?.downlink < 4
    || ['slow-2g', '2g', '3g'].includes(connection?.effectiveType);
  const fullIntro = '/film/after-hours/seal-v2-lite.mp4';
  const compactIntro = '/film/after-hours/lite/seal-v2-lite.mp4';
  film.src = mobileFilm ? compactIntro : fullIntro;
  function playIntro() {
    const source = film.src;
    film.play().catch(error => {
      if (finished || source !== film.src) return;
      if (!film.muted && error.name === 'NotAllowedError') {
        // Mobile browsers may require a gesture for sound, but permit silent playback.
        mute(true);
        playIntro();
      } else if (error.name === 'NotAllowedError') finish();
      else unavailable();
    });
  }
  function unavailable() {
    if (finished) return;
    if (!played && film.src.endsWith(compactIntro)) {
      film.src = fullIntro;
      playIntro();
    } else finish();
  }
  film.onerror = unavailable;
  watchdog();
  // Absolute, counted from the start of navigation, not from the last progress event. A page the browser loaded ahead of
  // time starts counting when it is really shown.
  const arm = () => {
    const shown = performance.getEntriesByType?.('navigation')[0]?.activationStart ?? 0;
    const remaining = startDeadlineMs - ((performance.now?.() ?? 0) - shown);
    if (remaining <= 0) finish();
    else if (!played && !finished) deadline = setTimeout(finish, remaining);
  };
  if (document.prerendering) document.addEventListener('prerenderingchange', arm, { once: true });
  else arm();
  if (finished) return;
  playIntro();
})();
