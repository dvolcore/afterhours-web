'use strict';

(() => {
  const get = id => document.getElementById(id);
  const query = new URLSearchParams(location.search);
  const overture = query.get('overture') === '1';
  const seat = query.get('seat');
  const start = seat === 'gold' ? 'g-start' : seat === 'silver' ? 's-start' : null;
  let inPairedSurface = false;
  try {
    inPairedSurface = window !== window.parent && window.parent.location.origin === location.origin;
  } catch {
    // A foreign frame cannot drive the paired route.
  }
  if (!start || !inPairedSurface) {
    get('locked').hidden = false;
    return;
  }

  const { scenes } = window.arrivalScenes;
  const post = (type, detail) => window.parent.postMessage({ type, ...detail }, location.origin);
  const silverCut = 2;
  const blank = () => ({
    v: 1, seat, id: start, time: 0, muted: query.get('muted') === '1', cc: true,
    ...(seat === 'silver' ? { cut: silverCut } : {}),
  });
  const choices = {
    gold: {
      branch: ['follow', 'stay'], phone: ['minute', 'talk'], text: ['drinks', 'mad'],
      door: ['knock', 'climb'], eyes: ['alone', 'stranger', 'belladonna'], card: ['dropped', 'held'],
      dance: ['dance', 'talk', 'ask', 'leave', 'talk-dance', 'ask-dance', 'ask-leave'],
    },
    silver: {
      reply: ['coming', 'ask'], keepsake: ['seal', 'words'], attention: ['teal', 'letter'],
      branch: ['arm', 'guard'], turned: [true], book: [true],
    },
  };
  const sealCues = new Set(['seal', 'knock', 'send', 'receive']);

  function silverPosition(saved) {
    const time = Number.isFinite(saved.time) ? saved.time : 0;
    if (saved.cut === silverCut) return [saved.id, time];
    if (saved.id === 's-gift') return ['s-estate', 213.833 - 4972 / 24];
    if (saved.id === 's-masked') return ['s-masked', time - 492 / 24];
    if (saved.id === 's-entrance') {
      return time >= 226 / 24 ? ['s-entrance', time - 226 / 24] : ['s-entry', time];
    }
    if (saved.id === 's-frank') {
      // Translate from the old prologue's playhead into the new clip's local playhead.
      const [frame, id] = [
        [4972, 's-estate'], [3872, 's-ride'], [1355, 's-office-film'], [184, 's-work'], [0, 's-frank'],
      ].find(([startFrame]) => Math.max(time, 0) >= startFrame / 24);
      return [id, time - frame / 24];
    }
    return [saved.id, time];
  }

  function restore(encoded) {
    const next = blank();
    if (!encoded || encoded.length > 1024) return next;
    try {
      const saved = JSON.parse(encoded);
      if (saved.v !== 1 || saved.seat !== seat || typeof saved.id !== 'string') return next;
      const legacyDesk = saved.seat === 'gold' && saved.branch === 'stay'
        && (saved.id === 'g-ask-desk' || saved.id.startsWith('g-dance') || saved.id === 'g-after-dance');
      const [id, time] = seat === 'silver'
        ? silverPosition(saved)
        : [legacyDesk ? 'g-desk-answer' : saved.id, saved.time];
      const scene = Object.hasOwn(scenes, id) && scenes[id];
      if (!scene || (id !== 'neutral' && !id.startsWith(start[0] + '-'))) return next;
      next.id = id;
      next.muted = typeof saved.muted === 'boolean' ? saved.muted : next.muted;
      next.cc = saved.cc !== false;
      if (id === 'neutral') return next;
      next.mix = window.arrivalScore.restore(saved.mix);
      for (const [key, options] of Object.entries(choices[seat])) {
        if (options.includes(saved[key])) next[key] = saved[key];
      }
      if (
        (scene.branch && next.branch !== scene.branch)
        || (['g-address', 'g-eyes', 'g-eyes-answer', 'g-dance-choice', 'g-dance-talk', 'g-dance-again', 'g-dance', 'g-after-dance', 'g-close'].includes(next.id) && !next.branch)
        || (['s-library', 's-book', 's-close'].includes(next.id) && (!next.branch || (next.branch === 'arm' && !next.turned)))
        || (['s-book', 's-close'].includes(next.id) && !next.book)
      ) return blank();
      if (scene.video && Number.isFinite(time)) {
        next.time = Math.min(scene.end || 900, Math.max(scene.start || 0, time));
      }
      return next;
    } catch {
      return next;
    }
  }

  let state = restore(query.get('scene'));
  let lastSaved = '';
  let activeFilm;
  let chatTimer;
  let confirmSkip = false;
  let completed = false;
  let suspended = false;
  let pointer;
  let cut = 0;
  let prepared;
  let constrained = false;
  const health = window.arrivalHealth = window.arrivalPlaybackHealth?.create({
    scene: () => state.id, seat: seat === 'gold' ? 'Gold' : 'Silver',
  });

  const stage = get('stage');
  const picture = get('picture');
  const still = get('still');
  const backdrop = get('backdrop');
  const note = get('note');
  const pictureLabel = get('picture-label');
  const film = get('film');
  const caption = get('caption');
  const title = get('scene-title');
  const copy = get('copy');
  const status = get('status');
  const actions = get('actions');
  const heldFrame = get('held-frame');
  const music = window.arrivalScore.create(state.mix);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  function checkpoint() {
    state.mix = state.id === 'neutral' ? undefined : music.checkpoint() || state.mix;
    const scene = JSON.stringify(state);
    if (scene === lastSaved) return;
    lastSaved = scene;
    post('arrival:checkpoint', { scene });
  }

  function resetFilm() {
    if (activeFilm) {
      activeFilm.events.abort();
      clearTimeout(activeFilm.timer);
      clearTimeout(activeFilm.preroll);
      cancelAnimationFrame(activeFilm.tick);
      activeFilm = undefined;
    }
    film.pause();
    film.classList.remove('on');
    film.hidden = true;
    if (!['s-message', 's-reply', 's-work'].includes(state.id)) prepared = undefined;
    if (!prepared && !scenes[state.id].video && film.hasAttribute('src')) {
      film.removeAttribute('src');
      film.load();
    }
    caption.hidden = true;
  }

  function setStatus(message) {
    status.hidden = !message;
    status.textContent = message || '';
  }

  function addAction(label, onClick, primary = false) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = primary ? 'action primary' : 'action';
    button.textContent = label;
    button.addEventListener('click', onClick);
    actions.append(button);
    return button;
  }

  function applyAudio() {
    const muted = state.muted;
    get('sound').setAttribute('aria-pressed', String(!muted));
    get('captions').setAttribute('aria-pressed', String(state.cc));
    const scene = scenes[state.id];
    film.muted = muted || Boolean(scene.externalScore);
    syncMusic();
  }

  function syncMusic() {
    const scene = scenes[state.id];
    const waiting = Boolean(scene.video && (!activeFilm || film.paused || film.seeking || film.readyState < 3));
    music.update(state, scene, scene.video ? film.currentTime : 0, {
      stopped: state.muted || document.hidden || suspended || confirmSkip || completed,
      waiting,
      force: activeFilm?.seeked,
    });
    if (!waiting && activeFilm) activeFilm.seeked = false;
  }

  function holdPreviousFrame() {
    const previous = stage.dataset.scene;
    if (!previous || state.id === 'neutral') {
      heldFrame.hidden = true;
      heldFrame.removeAttribute('src');
      return;
    }
    let src = still.hidden ? null : still.currentSrc;
    if (film.classList.contains('on') && film.readyState >= 2 && film.videoWidth) {
      try {
        const frame = document.createElement('canvas');
        frame.width = Math.min(640, film.videoWidth);
        frame.height = Math.round(film.videoHeight * frame.width / film.videoWidth);
        frame.getContext('2d').drawImage(film, 0, 0, frame.width, frame.height);
        src = frame.toDataURL('image/jpeg', .76);
      } catch {
        // Hold the preceding scene's poster when the decoded film frame is unavailable.
      }
    }
    if (!src) return;
    heldFrame.src = src;
    heldFrame.style.setProperty('--cut-duration', calm.matches ? '160ms' : state.id === 'g-seal' ? '420ms' : '220ms');
    heldFrame.classList.remove('releasing');
    heldFrame.hidden = false;
  }

  function revealPicture(id) {
    if (id !== cut || heldFrame.hidden || heldFrame.classList.contains('releasing')) return;
    requestAnimationFrame(() => {
      if (id !== cut) return;
      heldFrame.classList.add('releasing');
    });
  }

  heldFrame.addEventListener('transitionend', () => {
    if (heldFrame.classList.contains('releasing')) {
      heldFrame.hidden = true;
      heldFrame.removeAttribute('src');
    }
  });

  function playCue(name) {
    if (state.muted || suspended || document.hidden || !sealCues.has(name)) return;
    const soundContext = music.unlock();
    if (!soundContext) return;
    const now = soundContext.currentTime;
    const oscillator = soundContext.createOscillator();
    const gain = soundContext.createGain();
    const [high, low, length] = {
      seal: [440, 165, .15], knock: [142, 68, .13],
      send: [760, 410, .11], receive: [407, 810, .12],
    }[name];
    oscillator.type = name === 'knock' ? 'triangle' : 'sine';
    oscillator.frequency.setValueAtTime(high, now);
    oscillator.frequency.exponentialRampToValueAtTime(low, now + length);
    gain.gain.setValueAtTime(.0001, now);
    gain.gain.exponentialRampToValueAtTime(.055, now + .012);
    gain.gain.exponentialRampToValueAtTime(.0001, now + length);
    oscillator.connect(gain).connect(soundContext.destination);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
    oscillator.start(now);
    oscillator.stop(now + length);
  }

  function go(next, effects) {
    suspended = false;
    const target = typeof next === 'function' ? next(state) : next;
    if (target === 'complete') {
      if (completed) return;
      completed = true;
      suspend();
      actions.querySelectorAll('button').forEach(button => { button.disabled = true; });
      post('arrival:complete', { branch: state.branch || 'neutral', muted: state.muted });
      return;
    }
    Object.assign(state, effects, { id: target, time: scenes[target].start || 0 });
    checkpoint();
    render();
  }

  function paragraph(message) {
    const p = document.createElement('p');
    p.textContent = message;
    copy.append(p);
  }

  function chat(scene) {
    const messages = scene.chat(state);
    const list = document.createElement('div');
    list.className = 'chat';
    list.setAttribute('role', 'log');
    list.setAttribute('aria-label', scene.chatLabel || 'Text conversation with La Kayla');
    copy.append(list);

    function appendMessage(index, audible) {
      const [name, message] = messages[index];
      const line = document.createElement('p');
      if (name === 'You') line.className = 'from-you';
      const who = document.createElement('strong');
      who.textContent = name;
      line.append(who, document.createTextNode(message));
      list.append(line);
      if (audible && name !== 'You') playCue('receive');
    }
    let shown = 0;
    function showNext() {
      if (shown === messages.length || completed) return;
      if (document.hidden || suspended || confirmSkip) {
        chatTimer = setTimeout(showNext, 400);
        return;
      }
      appendMessage(shown, shown > 0);
      shown++;
      if (shown < messages.length) {
        chatTimer = setTimeout(showNext, 470 + Math.min(messages[shown][1].length * 12, 530));
      }
    }
    if (calm.matches || suspended) {
      messages.forEach((_, index) => appendMessage(index, false));
    } else {
      showNext();
    }
  }

  function renderChoice(scene) {
    if (state.id === start && overture) {
      paragraph('Who makes the first move at the ball?');
      const [begin] = scene.actions;
      const labels = seat === 'gold' ? ['Come find me', 'Make me come to you'] : ['Give me a clue', 'Let me guess'];
      const select = cue => {
        if (state.id !== start) return;
        post('arrival:cue', { cue });
        go(begin.next, begin.set);
      };
      const pair = document.createElement('div');
      pair.className = 'overture-pair';
      labels.forEach((label, index) => pair.append(addAction(label, () => select(index === 0 ? 'wait' : 'lead'))));
      actions.append(pair);
      addAction('Leave it to chance', () => select('open')).classList.add('overture-chance');
      return;
    }
    if (scene.chat) chat(scene);
    for (const [index, choice] of scene.actions.entries()) {
      const button = addAction(choice.label, () => {
        playCue(choice.cue);
        go(choice.next, choice.set);
      }, index === 0);
      if (scene.tactile && index === 0) {
        picture.classList.add('tactile');
        picture.onclick = () => button.click();
      }
    }
  }

  function updateCaption() {
    const scene = scenes[state.id];
    const cue = scene.captions?.find(([startAt, endAt, , required]) =>
      (state.cc || required) && film.currentTime >= startAt && film.currentTime < endAt);
    caption.hidden = !cue;
    caption.textContent = cue?.[2] || '';
  }

  function rememberTime() {
    if (!activeFilm || !film.readyState || !Number.isFinite(film.currentTime)) return;
    const value = Math.floor(film.currentTime * 10) / 10;
    state.time = Math.max(activeFilm.scene.start || 0, value);
  }

  function preferMobileFilm() {
    const connection = navigator.connection;
    return constrained || matchMedia('(max-width: 800px)').matches || connection?.saveData
      || connection?.downlink < 4 || ['slow-2g', '2g', '3g'].includes(connection?.effectiveType);
  }

  function renderFilm(scene, autoplay) {
    const id = cut;
    const clip = { scene, events: new AbortController(), timer: 0, ready: false, failed: false };
    // Select once per cut. A resize or fluctuating connection must never restart a shot.
    let mobile = Boolean(scene.mobileVideo && (prepared || preferMobileFilm()));
    activeFilm = clip;
    const listen = (name, callback) => film.addEventListener(name, callback, { signal: clip.events.signal });
    film.hidden = false;

    function fail() {
      if (activeFilm !== clip || clip.failed || confirmSkip) return;
      cancelPreroll();
      health?.record(film.error ? 'video_error' : 'video_stall');
      if (mobile && !clip.played) {
        mobile = false;
        clip.ready = false;
        film.src = scene.video;
        waitForMedia();
        if (clip.requested && !suspended) play();
        return;
      }
      clip.failed = true;
      clearTimeout(clip.timer);
      rememberTime();
      music.suspendTimed();
      checkpoint();
      film.pause();
      film.hidden = true;
      film.classList.remove('on');
      revealPicture(id);
      caption.hidden = true;
      stage.classList.remove('is-film');
      stage.classList.add('is-fallback');
      pictureLabel.textContent = 'Film unavailable · Scene still';
      pictureLabel.hidden = false;
      if (scene.recap) {
        copy.replaceChildren();
        paragraph(scene.recap);
      }
      setStatus('Try the film again or continue with this still and scene text.');
      actions.replaceChildren();
      addAction('Try again', () => { suspended = false; render(); }, true).focus();
      addAction('Continue with still', () => go(scene.next));
    }

    function waitForMedia() {
      clearTimeout(clip.timer);
      if (clip.requested && !suspended && !document.hidden) {
        clip.deadline ??= performance.now() + 25000;
        clip.timer = setTimeout(fail, Math.min(10000, clip.deadline - performance.now()));
      }
    }
    clip.wait = waitForMedia;

    function toggleLabel() {
      if (!mediaButton) return;
      mediaButton.textContent = film.paused ? (state.time > (scene.start || 0) ? 'Resume film' : 'Play film') : 'Pause film';
    }

    function cancelPreroll() {
      if (clip.preroll) setStatus();
      clearTimeout(clip.preroll);
      clip.preroll = 0;
    }
    clip.stopPreroll = () => {
      if (!clip.preroll) return;
      cancelPreroll();
      toggleLabel();
    };

    // On shared links the car's music and the office's first movement compete
    // with video startup. Buffer only these cold starts, never a resume.
    // Keep WebKit's play() synchronous with the tap for sound permission.
    const office = state.id === 's-work';
    // Desktop/Android Firefox can rebuffer even with 2–3 seconds ahead.
    // FxiOS uses the synchronous tap path, as does Safari.
    const gecko = navigator.userAgent.includes('Firefox/');
    const chromium = navigator.userAgentData?.brands.some(b => b.brand === 'Chromium');
    const reserve = gecko ? (office ? 6 : 5.2) : (office ? 3.4 : 2.2);
    function bufferedEdge() {
      const ranges = film.buffered;
      const time = film.currentTime;
      for (let i = 0; i < ranges.length; i++) {
        if (ranges.start(i) <= time + .05 && time < ranges.end(i)) return ranges.end(i);
      }
      return 0;
    }

    function bufferedStart() {
      const edge = bufferedEdge();
      if (!edge) return false;
      if (clip.played) return edge - film.currentTime >= (gecko ? 5.2 : 3.4) || edge >= (scene.end || film.duration) - .1;
      // Chromium may stop preloading the office before the tap. Waiting for
      // another progress event then burns the entire 4.3 s startup budget.
      if (office && chromium && edge >= 2 && film.networkState === film.NETWORK_IDLE &&
          film.readyState === film.HAVE_ENOUGH_DATA) return true;
      return edge >= reserve || (gecko && edge >= 3.5 && film.readyState === 4);
    }

    // Firefox can still report HAVE_ENOUGH_DATA for seconds after a freeze.
    // Chromium can starve even with progress. Guard the last 250 ms of the office film.
    let lastEdge = 0, advancedAt = 0, nextCheck = 0;
    function holdForData(now) {
      if (film.seeking || now < nextCheck) return false;
      nextCheck = now + 100;
      const edge = bufferedEdge();
      if (edge !== lastEdge) {
        lastEdge = edge;
        advancedAt = now;
      }
      if (!edge || edge >= (scene.end || film.duration) - .1) return false;
      const ahead = edge - film.currentTime;
      if (gecko ? (now - advancedAt < 700 || ahead > 2) : ahead > .25) return false;
      clip.preroll = setTimeout(fail, 25000);
      film.pause();
      music.suspendTimed();
      health?.record('video_wait');
      constrained = true;
      film.preload = 'auto';
      setStatus('Buffering film…');
      return true;
    }

    function play() {
      if (activeFilm !== clip || clip.failed || confirmSkip || document.hidden) return;
      suspended = false;
      if (!state.muted) music.unlock();
      applyAudio();
      clip.requested = true;
      if (!state.muted && !clip.played) music.prime(state, scene, state.time);
      if (mobile && (office || state.id === 'g-car') && !clip.played && !state.time && !bufferedStart()
          && navigator.userActivation?.isActive && (chromium || gecko)) {
        film.preload = 'auto';
        mediaButton.textContent = 'Pause film';
        setStatus('Preparing film…');
        clip.preroll = setTimeout(startPlayback, gecko ? 9200 : (office ? 4300 : 3400));
        return;
      }
      startPlayback();
    }

    function startPlayback() {
      cancelPreroll();
      if (activeFilm !== clip || clip.failed || suspended || confirmSkip || document.hidden) return;
      waitForMedia();
      const source = film.src;
      const requested = film.play();
      requested?.catch(error => {
        if (activeFilm !== clip || clip.failed || source !== film.src || error.name === 'AbortError') return;
        if (error.name === 'NotAllowedError') {
          clearTimeout(clip.timer);
          toggleLabel();
          revealPicture(id);
        } else {
          fail();
        }
      });
    }

    const mediaButton = addAction(state.time > (scene.start || 0) ? 'Resume film' : 'Play film', () => {
      if (film.paused && !clip.preroll) {
        play();
      } else {
        suspend();
      }
    }, true);
    if (scene.jump) {
      const [time, label] = scene.jump;
      addAction(label, () => {
        if (!clip.ready) return;
        health?.record('video_seek', 'user');
        film.currentTime = time;
        rememberTime();
        checkpoint();
        updateCaption();
        play();
      }).disabled = true;
    }
    addAction(scene.nextLabel || 'Continue', () => go(scene.next));
    let savedBucket = Math.floor(state.time / 2);
    function ready() {
      if (activeFilm !== clip || clip.failed || clip.ready) return;
      clip.ready = true;
      const max = Math.max(0, Math.min(scene.end || film.duration, film.duration) - .05);
      const startAt = Math.min(Math.max(scene.start || 0, state.time), max);
      if (Math.abs(film.currentTime - startAt) > .04) {
        health?.record('video_seek', 'scene');
        film.currentTime = startAt;
      }
      if (scene.jump) actions.children[1].disabled = false;
      updateCaption();
    }
    listen('loadedmetadata', ready);
    function show() {
      if (activeFilm !== clip || clip.failed) return;
      if (clip.preroll && bufferedStart()) startPlayback();
      clearTimeout(clip.timer);
      clip.timer = 0;
      clip.deadline = undefined;
      if (clip.ready) {
        film.classList.add('on');
        if (film.requestVideoFrameCallback && !film.paused && !heldFrame.hidden) {
          film.requestVideoFrameCallback(() => revealPicture(id));
        } else revealPicture(id);
      }
    }
    listen('canplay', show);
    listen('progress', () => {
      if (clip.preroll && bufferedStart()) startPlayback();
      if (clip.timer && !film.paused && film.readyState < 3) waitForMedia();
    });
    // timeupdate can arrive several frames past the authored cut.
    function finishAtCut() {
      if (scene.end && film.currentTime >= scene.end) {
        go(scene.next);
        return true;
      }
      return false;
    }
    function followFilm(now) {
      if (activeFilm !== clip || film.paused || clip.failed) return;
      if (finishAtCut() || ((gecko || (chromium && office && mobile)) && holdForData(now))) return;
      syncMusic();
      clip.tick = requestAnimationFrame(followFilm);
    }

    listen('playing', () => {
      if (activeFilm !== clip || clip.failed) return;
      if (suspended || document.hidden || confirmSkip) {
        film.pause();
        return;
      }
      clearTimeout(clip.timer);
      film.classList.add('on');
      clip.timer = 0;
      clip.deadline = undefined;
      health?.record(clip.played ? 'video_play' : 'video_start');
      clip.played = true;
      syncMusic();
      cancelAnimationFrame(clip.tick);
      clip.tick = requestAnimationFrame(followFilm);
      toggleLabel();
    });
    listen('waiting', () => {
      cancelAnimationFrame(clip.tick);
      if (clip.played && !film.seeking && !film.paused) {
        health?.record('video_wait');
        constrained = true;
        music.suspendTimed();
      }
      if (!film.paused && !clip.failed) waitForMedia();
    });
    listen('pause', () => {
      if (!film.paused) return;
      clearTimeout(clip.timer);
      clip.timer = 0;
      clip.deadline = undefined;
      cancelAnimationFrame(clip.tick);
      if (!film.ended) music.suspendTimed();
      rememberTime();
      if (!clip.failed && !clip.preroll) toggleLabel();
      checkpoint();
    });
    listen('timeupdate', () => {
      if (activeFilm !== clip || clip.failed || !clip.ready) return;
      updateCaption();
      rememberTime();
      if (finishAtCut()) return;
      const bucket = Math.floor(state.time / 2);
      if (bucket !== savedBucket) {
        const drops = film.getVideoPlaybackQuality?.().droppedVideoFrames;
        if (drops > (clip.drops || 0)) health?.record('video_drop');
        clip.drops = drops;
        savedBucket = bucket;
        checkpoint();
      }
    });
    listen('seeked', () => {
      clip.seeked = true;
      syncMusic();
    });
    listen('ended', () => { if (film.ended && !clip.failed) go(scene.next); });
    listen('error', () => { if (film.error) fail(); });
    film.setAttribute('aria-label', scene.title + ' film');
    film.poster = scene.image;
    const url = mobile ? scene.mobileVideo : scene.video;
    if (prepared === url && !film.error) {
      // Metadata and canplay can arrive before the player taps Continue.
      if (film.readyState >= 1) ready();
      if (film.readyState >= 3) show();
    } else {
      film.preload = 'metadata';
      film.src = url;
    }
    prepared = undefined;
    applyAudio();
    if (autoplay && !suspended) play();
  }

  function render({ autoplay = true } = {}) {
    clearTimeout(chatTimer);
    const id = ++cut;
    holdPreviousFrame();
    resetFilm();
    const scene = scenes[state.id];
    const image = typeof scene.image === 'function' ? scene.image(state) : scene.image;
    stage.dataset.scene = state.id;
    stage.classList.toggle('is-film', Boolean(scene.video));
    stage.classList.toggle('is-overture', state.id === start && overture);
    stage.classList.remove('is-fallback');
    picture.classList.remove('tactile');
    picture.onclick = null;
    pointer = undefined;
    backdrop.src = image;
    still.src = image;
    still.hidden = Boolean(scene.note);
    still.alt = scene.alt || '';
    note.hidden = !scene.note;
    note.replaceChildren(...(scene.note || []).map(line => {
      const part = document.createElement('span');
      part.textContent = line;
      return part;
    }));
    pictureLabel.textContent = 'Scene card · Film pending';
    pictureLabel.hidden = !scene.pending;
    title.textContent = scene.title;
    const text = typeof scene.copy === 'function' ? scene.copy(state) : scene.copy;
    copy.replaceChildren();
    if (text) paragraph(text);
    actions.replaceChildren();
    setStatus();
    get('skip').hidden = state.id === 'neutral';
    applyAudio();
    if (scene.video) renderFilm(scene, autoplay);
    else {
      renderChoice(scene);
      // Both replies lead to this shot. Keep the same paused decoder and its buffer.
      if (!prepared && (state.id === 's-message' || state.id === 's-reply')
          && !document.hidden && !suspended && !navigator.connection?.saveData && preferMobileFilm()) {
        prepared = scenes['s-work'].mobileVideo;
        film.preload = 'auto';
        film.src = prepared;
      }
      still.decode().then(() => revealPicture(id), () => revealPicture(id));
    }
    title.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function suspend() {
    suspended = true;
    activeFilm?.stopPreroll();
    clearTimeout(activeFilm?.timer);
    if (activeFilm) activeFilm.deadline = undefined;
    cancelAnimationFrame(activeFilm?.tick);
    rememberTime();
    film.pause();
    music.silence();
    checkpoint();
  }

  function exit() {
    if (completed) return;
    suspend();
    post('arrival:exit');
  }

  function skipPrompt() {
    if (confirmSkip || state.id === 'neutral' || completed) return;
    confirmSkip = true;
    suspend();
    pictureLabel.hidden = true;
    caption.hidden = true;
    title.textContent = 'Skip the arrival?';
    copy.replaceChildren();
    paragraph('You’ll get a short recap and meet at the entrance hall. Your arrival choices will be cleared.');
    actions.replaceChildren();
    setStatus();
    addAction('Read the recap', () => {
      state = { ...blank(), muted: state.muted, cc: state.cc };
      confirmSkip = false;
      go('neutral');
    }, true);
    addAction('Keep playing', cancelSkip);
    title.focus({ preventScroll: true });
  }

  function cancelSkip() {
    confirmSkip = false;
    suspended = Boolean(scenes[state.id].video);
    render({ autoplay: false });
  }

  for (const event of ['pointerdown', 'keydown', 'click']) {
    document.addEventListener(event, () => { if (!state.muted) music.unlock(event !== 'pointerdown'); }, { capture: true });
  }

  get('sound').addEventListener('click', () => {
    state.muted = !state.muted;
    if (!state.muted) music.unlock(true);
    applyAudio();
    checkpoint();
  });
  get('captions').addEventListener('click', () => {
    state.cc = !state.cc;
    applyAudio();
    if (activeFilm) updateCaption();
    checkpoint();
  });
  get('exit').addEventListener('click', exit);
  get('skip').addEventListener('click', skipPrompt);
  picture.addEventListener('pointerdown', event => {
    if (picture.classList.contains('tactile')) pointer = [event.clientX, event.clientY];
  });
  picture.addEventListener('pointerup', event => {
    if (!pointer) return;
    const moved = Math.hypot(event.clientX - pointer[0], event.clientY - pointer[1]);
    pointer = undefined;
    if (moved > 35 && picture.classList.contains('tactile')) picture.click();
  });
  picture.addEventListener('pointercancel', () => { pointer = undefined; });
  window.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    if (confirmSkip) cancelSkip();
    else exit();
  });
  window.addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== window.parent) return;
    if (event.data?.type === 'arrival:pause') suspend();
  });
  window.addEventListener('pagehide', suspend);
  document.addEventListener('visibilitychange', () => { if (document.hidden) suspend(); });

  document.body.classList.toggle('silver', seat === 'silver');
  get('seat').textContent = seat === 'gold' ? 'Gold Arrival' : 'Silver Arrival';
  get('arrival').hidden = false;
  post('arrival:ready');
  checkpoint();
  render({ autoplay: false });
})();
