'use strict';

window.arrivalScore = (() => {
  const tracks = {
    invitation: 'media/score/invitation.mp3',
    slow: 'media/lite/score/slow-fire.mp3',
    gates: 'media/lite/score/gates.mp3',
    gold: 'media/score/gold.mp3',
    find: 'media/gold/find-me.mp3',
    ballroom: 'media/silver/ballroom.mp3',
  };

  // Film time, track, gain, ramp duration, and optional source playhead.
  const receptionFork = [[0, 'gold', .46, .3], [.2, null, 0, 2]];
  const films = {
    'g-office': [[0, null, 0, 2.6], [14.9, 'invitation', .2, 1.6, 0], [33.25, 'invitation', .4, .6]],
    'g-seal': [[0, 'invitation', .36, .5]],
    'g-decide': [[0, 'invitation', .26, .5]],
    'g-phone-film': [[0, 'invitation', .36, .5]],
    'g-car': [
      // Slow Fire dips under the driver's greeting and Gold's reply.
      [0, 'slow', .4, 1.2, 0], [12.3, 'slow', .15, .8], [18.3, 'slow', .42, 1.4],
      [33.775, 'slow', .28, .6], [34.275, 'gates', .62, 1.3, 96.049], [60, null, 0, 2.7],
    ],
    'g-castle': [
      [0, null, 0, .6], [3.167, 'gates', .2, 1.2, 20.516], [11.425, 'gates', .52, .7],
      [14, 'gates', .07, 4], [28.3, 'gates', .02, 1.5], [31, 'gates', .3, 3], [38.108, 'gold', .44, 1.8, 0],
    ],
    'g-reception': [[0, 'gold', .46, 1.5]],
    'g-follow': receptionFork,
    'g-desk': receptionFork,
    // Carry the room score through the invitation. Find Me starts on the dance itself.
    'g-ask': [[0, 'gold', .1, .8]],
    'g-dance': [
      [0, 'find', .26, .3, -.069], [2.85, 'find', .36, .3], [5.9, 'find', .4, .4],
      [9.75, 'find', .66, .3], [12.4, 'find', .62, .2], [13.9, 'find', .5, .5],
    ],
    'g-desk-cross': [[0, 'find', .1, .8]],
  };
  const places = {
    'g-envelope': ['invitation', .46, 1],
    'g-phone-one': ['invitation', .2, 1],
    'g-thread-one': ['invitation', .2, 1],
    'g-phone-two': ['invitation', .2, 1],
    'g-thread-two': ['invitation', .2, 1],
    'g-fork': ['gold', .46, 1.4],
    'g-card': ['find', .26, 1.2],
    'g-desk-answer': ['find', .28, 1.2],
    'g-dance-choice': ['gold', .2, 2.4],
    'g-dance-talk': ['gold', .2, .8],
    'g-dance-again': ['gold', .2, .8],
  };

  function readCue(state, scene, time) {
    const sheet = films[state.id];
    if (sheet) {
      let index = 0;
      while (index + 1 < sheet.length && sheet[index + 1][0] <= time) index++;
      const [at, track, gain, duration] = sheet[index];
      const key = state.id + '@' + at;
      const next = sheet.find(cue => cue[0] > time && cue[0] - time <= 8 && cue[1] && cue[1] !== track && cue[4] !== undefined);
      if (!track) return { key, duration, next, pastFade: time >= at + duration };
      let position;
      for (let cursor = index; cursor >= 0 && sheet[cursor][1] === track; cursor--) {
        const [start, , , , pin] = sheet[cursor];
        if (pin !== undefined) {
          position = pin + time - start;
          break;
        }
      }
      return { key, track, gain, duration, position, next };
    }
    const room = places[state.id]
      || (state.id === 'g-eyes-answer' && state.branch === 'follow' ? ['gold', .2, 2.4] : null)
      || (state.id === 'g-close' && state.branch === 'stay' ? ['find', .24, .6] : null)
      || (scene.music === 'ballroom' ? ['ballroom', .24, .8] : null);
    if (!room) return { key: state.id, duration: .9 };
    const [track, gain, duration] = room;
    return { key: state.id, track, gain, duration };
  }

  function restore(saved) {
    if (Object.hasOwn(tracks, saved?.track) && Number.isFinite(saved.time) && saved.time >= 0 && saved.time < 900) {
      return { track: saved.track, time: saved.time };
    }
  }

  function create(saved) {
    // On iOS WebKit a paused seek can get stuck while the song plays from zero.
    const nav = window.navigator;
    const ios = /iPhone|iPad|iPod/.test(nav?.userAgent) || (nav?.platform === 'MacIntel' && nav.maxTouchPoints > 1);
    const positions = new Map();
    if (saved) positions.set(saved.track, saved.time);
    let context;
    let active;
    let held;
    let cueKey;
    let pending;
    const health = event => window.arrivalHealth?.record(event);
    const decks = Array.from({ length: 2 }, () => {
      const audio = document.createElement('audio');
      audio.hidden = true;
      audio.preload = 'auto';
      audio.volume = 0;
      document.body.append(audio);
      return { audio, level: 0, attemptedAt: -Infinity };
    });

    function unlock(gesture = false) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!context && Context) {
        try {
          context = new Context();
          for (const deck of decks) {
            const gain = context.createGain();
            gain.gain.value = deck.level;
            context.createMediaElementSource(deck.audio).connect(gain).connect(context.destination);
            deck.gain = gain.gain;
            deck.audio.volume = 1;
          }
        } catch {
          // Direct media volume remains available when Web Audio is unavailable.
        }
      }
      if (context?.state !== 'running') context?.resume().catch(() => {});
      for (const deck of decks) {
        deck.attemptedAt = -Infinity;
        if (gesture) deck.failures = 0;
        // WebKit grants play permission per element. Include the idle player
        // in the first tap so the next crossfade needs no further interaction.
        // There is no source yet, so play cannot resolve. Pause immediately
        // to leave the element available for prepare() without a media fetch.
        if (ios && gesture && !deck.primed && !deck.track && deck.audio.paused) {
          deck.primed = true;
          deck.audio.play().catch(error => {
            if (error.name !== 'AbortError') deck.primed = false;
          });
          deck.audio.pause();
        }
      }
      return context;
    }

    function blend(from, to, progress) {
      const angle = progress * Math.PI / 2;
      return Math.hypot(from * Math.cos(angle), to * Math.sin(angle));
    }

    function level(deck, gain, duration, overlap = false) {
      deck.level = gain;
      deck.audio.dataset.gain = String(gain);
      clearInterval(deck.ramp);
      if (deck.gain) {
        const now = context.currentTime;
        const current = deck.gain.value;
        if (typeof deck.gain.cancelAndHoldAtTime === 'function') deck.gain.cancelAndHoldAtTime(now);
        else {
          deck.gain.cancelScheduledValues(now);
          deck.gain.setValueAtTime(current, now);
        }
        if (overlap) {
          for (let i = 1; i < 16; i++) {
            deck.gain.linearRampToValueAtTime(blend(current, gain, i / 16), now + duration * i / 16);
          }
        }
        if (duration) deck.gain.linearRampToValueAtTime(gain, now + duration);
        else deck.gain.setValueAtTime(gain, now);
      } else {
        const from = deck.audio.volume;
        const start = performance.now();
        if (!duration) deck.audio.volume = gain;
        else deck.ramp = setInterval(() => {
          const progress = Math.min(1, (performance.now() - start) / (duration * 1000));
          deck.audio.volume = overlap ? blend(from, gain, progress) : from + (gain - from) * progress;
          if (progress === 1) clearInterval(deck.ramp);
        }, 35);
      }
    }

    function remember(deck) {
      if (deck?.track && Number.isFinite(deck.audio.currentTime)) positions.set(deck.track, deck.audio.currentTime);
    }

    function rest(deck, duration = 0, overlap = false) {
      if (!deck) return;
      clearTimeout(deck.off);
      deck.off = undefined;
      if (deck.audio.playbackRate !== 1) deck.audio.playbackRate = 1;
      level(deck, 0, duration, overlap);
      if (duration && !deck.audio.paused) {
        deck.off = setTimeout(() => {
          deck.off = undefined;
          remember(deck);
          deck.audio.pause();
        }, duration * 1000 + 45);
      } else {
        remember(deck);
        deck.audio.pause();
      }
    }

    function put(deck, track) {
      if (deck.track === track) return;
      rest(deck);
      deck.track = track;
      deck.failures = 0;
      deck.audio.dataset.track = track;
      deck.audio.loop = track !== 'find';
      deck.audio.src = tracks[track];
      deck.attemptedAt = -Infinity;
    }

    function seek(deck, position) {
      if (Math.abs(deck.audio.currentTime - position) < .12) return;
      // A pending currentTime assignment on a new element is applied at metadata.
      try {
        deck.audio.currentTime = Math.max(0, position);
        health('music_seek');
      } catch {
        // Some browsers require metadata before the first seek.
      }
    }

    function clearStartListeners(audio) {
      audio.onplaying = audio.onseeked = audio.oncanplay = audio.onerror = null;
    }

    function cancelPending() {
      if (!pending) return;
      const { deck } = pending;
      pending = undefined;
      clearStartListeners(deck.audio);
      rest(deck);
    }

    function update(state, scene, time, { stopped, waiting, force = false } = {}) {
      if (stopped) {
        silence();
        return;
      }
      const cue = readCue(state, scene, time);
      if (pending && (state.id !== pending.scene || pending.deck.track !== cue.track || force)) cancelPending();
      if (waiting) return; // Hold a continuing track across a normal cut until its first frame.
      if (cue.position < 0) return; // Let the outgoing score play through the pre-roll.
      const changed = cue.key !== cueKey;
      cueKey = cue.key;
      if (!cue.track) {
        if (active) {
          rest(active, cue.pastFade ? 0 : cue.duration);
          held = active;
          active = undefined;
        }
        if (cue.next) prepare(cue.next);
        return;
      }
      const overlap = !!active && active.track !== cue.track && !force;
      const duration = overlap ? Math.max(2.2, cue.duration) : cue.duration;
      const now = performance.now();
      if (active?.track !== cue.track) {
        // One request and one seek per handoff, even across hundreds of frame callbacks.
        if (pending) {
          pending.gain = cue.gain;
          // WebKit can signal playing during a seek and never repeat it.
          // Recheck only an acknowledged start, without issuing another play or seek.
          pending.finishStart?.();
          if (!pending) return;
          if (now - pending.since > 2000 && !pending.stalled) {
            pending.stalled = true;
            health('music_stall');
          }
          if (now - pending.since > 12000) {
            pending.deck.failures++;
            cancelPending();
          }
          return;
        }
        const deck = decks.find(item => item !== active && item.track === cue.track) || decks.find(item => item !== active);
        put(deck, cue.track);
        // A missing URL gets one retry, then wait for a tap or another track.
        if (deck.failures >= 2 || (now - deck.attemptedAt < 850 && deck.audio.paused)) return;
        clearTimeout(deck.off);
        deck.off = undefined;
        const { audio } = deck;
        const transition = pending = { deck, since: now, scene: state.id, gain: cue.gain };
        const promote = () => {
          if (pending !== transition || audio.paused) return;
          if (audio.seeking || audio.readyState < 3) {
            // A still (e.g. a text thread) has no film frame loop.
            audio.onseeked = audio.oncanplay = transition.finishStart = promote;
            return;
          }
          pending = undefined;
          deck.failures = 0;
          clearStartListeners(audio);
          if (active) rest(active, duration, overlap);
          active = held = deck;
          level(deck, transition.gain, duration, overlap);
          health('music_start');
        };
        const fail = () => {
          if (pending !== transition) return;
          deck.failures++;
          cancelPending();
          health('music_error');
        };
        audio.onplaying = promote;
        audio.onerror = fail;
        // A preroll fetch can have failed while the other deck was still playing.
        if (audio.error) audio.load();
        const startAt = cue.position ?? (audio.paused ? positions.get(cue.track) ?? 0 : undefined);
        if (!ios && startAt !== undefined) seek(deck, startAt);
        const starting = audio.paused;
        if (starting) {
          deck.attemptedAt = now;
          health('music_play');
          audio.play().then(promote, fail);
        }
        // On iOS the seek must follow play in the same gesture.
        if (ios && startAt !== undefined) seek(deck, startAt);
        if (!starting) promote();
        if (pending) health('music_wait');
        return;
      }
      const { audio } = active;
      if (!ios && force && cue.position !== undefined) seek(active, cue.position);
      if (audio.paused && !audio.ended && now - active.attemptedAt > 850) {
        active.attemptedAt = now;
        audio.play().catch(() => health('music_error'));
      }
      // Only a real film seek may jump a running deck.
      if (ios && force && cue.position !== undefined) seek(active, cue.position);
      const drift = cue.position - audio.currentTime;
      // Let a correction finish before changing speed again near the threshold.
      const threshold = (audio.playbackRate - 1) * drift > 0 ? .04 : .12;
      // On iOS a rate change can interrupt output for over a second.
      const rate = !ios && !force && !audio.seeking && audio.readyState >= 3 && Math.abs(drift) > threshold
        ? (drift > 0 ? 1.04 : .96) : 1;
      if (audio.playbackRate !== rate) audio.playbackRate = rate;
      if (changed || active.level !== cue.gain) level(active, cue.gain, duration, overlap);
      if (cue.next) prepare(cue.next);
    }

    function prime(state, scene, time) {
      const cue = readCue(state, scene, time);
      if (cue.track && cue.position !== undefined && active?.track !== cue.track) {
        prepare([time, cue.track, , , Math.max(0, cue.position)]);
      }
    }

    function prepare([, track, , , position]) {
      const deck = decks.find(item => item !== active && item.audio.paused && !item.off);
      if (deck && deck.track !== track) {
        put(deck, track);
        if (!ios) seek(deck, position);
      }
    }

    function suspendTimed() {
      cancelPending();
      if (active) {
        held = active;
        // Freeze on the same beat as the stalled picture, with no delayed fade.
        rest(active);
        active = undefined;
        cueKey = undefined;
      }
    }

    function silence() {
      cancelPending();
      for (const deck of decks) rest(deck);
      active = undefined;
      cueKey = undefined;
    }

    function checkpoint() {
      const deck = active || held;
      if (!deck?.track) return;
      remember(deck);
      return { track: deck.track, time: Math.round(positions.get(deck.track) * 100) / 100 };
    }

    return { unlock, prime, update, suspendTimed, silence, checkpoint };
  }

  return { create, restore };
})();
