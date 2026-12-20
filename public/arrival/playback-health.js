'use strict';

// Per-page counters only. No persistent identifier, raw errors, player text or network requests.
window.arrivalPlaybackHealth = (() => {
  const events = new Set([
    'video_start', 'video_wait', 'video_play', 'video_error', 'video_stall', 'video_seek', 'video_drop',
    'music_start', 'music_wait', 'music_play', 'music_error', 'music_stall', 'music_seek',
  ]);

  function create({ scene, seat }) {
    const ua = window.navigator.userAgent;
    const browser = /Edg(e|A|iOS)?\//i.test(ua) ? 'edge' : /FxiOS|Firefox\//i.test(ua) ? 'firefox'
      : /CriOS|Chrome\//i.test(ua) ? 'chrome' : /Safari\//i.test(ua) ? 'safari' : 'other';
    const device = /iPad|Tablet|Android(?!.*Mobile)/i.test(ua) ? 'tablet'
      : /Mobile|iPhone|iPod|Android/i.test(ua) ? 'phone' : 'desktop';
    const rows = new Map();
    function record(event, detail) {
      const id = scene();
      if (!events.has(event) || !Object.hasOwn(window.arrivalScenes.scenes, id)) return;
      const key = event.endsWith('_seek') ? event + (detail === 'user' ? ':user' : ':scene') : event;
      if (!rows.has(id)) rows.set(id, {});
      const counts = rows.get(id);
      counts[key] = Math.min(40, (counts[key] || 0) + 1);
    }
    function snapshot() {
      return Array.from(rows, ([scene, counts]) => ({ scene, seat, browser, device, counts: { ...counts } }));
    }
    return { record, snapshot };
  }
  return { create };
})();
