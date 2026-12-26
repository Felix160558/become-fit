/* One key per local calendar day. No server or cross-app lookups.
 * Keep the initial get() snapshot. Pass snapshot[id] ?? null to put(),
 * or the whole snapshot to clear(), to detect stale edits across tabs.
 * If persistent() becomes false, changes may only live in this page.
 */
((window) => {
  'use strict';
  const prefix = 'become-fit:daybook:v1:';
  const ids = ['food', 'skin', 'hair', 'move'];
  const memory = new Map(), pending = new Map(), unread = new Set();
  let storage, available = true;
  try { storage = window.localStorage; available = !!storage; }
  catch { available = false; }

  function fail(code) { throw Object.assign(new Error(code), {code}); }
  function validDate(iso) {
    if (typeof iso !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(iso) || iso.startsWith('0000')) return false;
    const date = new Date(iso);
    return Number.isFinite(+date) && date.toISOString().slice(0, 10) === iso;
  }
  function today() {
    const d = new Date();
    return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  }
  function shift(iso, days) {
    if (!validDate(iso) || !Number.isInteger(days)) fail('INVALID_DATE');
    // Offset civil dates in UTC so daylight-saving changes cannot skip or repeat a day.
    const d = new Date(iso);
    d.setUTCDate(d.getUTCDate() + days);
    if (!(d.getUTCFullYear() >= 1 && d.getUTCFullYear() <= 9999)) fail('INVALID_DATE');
    return d.toISOString().slice(0, 10);
  }

  function text(value = '', limit = 60) {
    if (typeof value !== 'string') fail('INVALID_ENTRY');
    const s = value.trim();
    if (Array.from(s).length > limit) fail('TOO_LONG');
    return s;
  }
  const record = v => v && typeof v === 'object' && !Array.isArray(v);
  function normalize(entry) {
    if (entry === null) return null;
    if (!record(entry)) fail('INVALID_ENTRY');
    const {fields = {}} = entry;
    if (!record(fields)) fail('INVALID_ENTRY');
    const action = text(entry.action), buy = text(entry.buy), clean = {};
    for (const key of Object.keys(fields).sort()) {
      if (!key.trim() || ['__proto__', 'prototype', 'constructor'].includes(key)) fail('INVALID_ENTRY');
      const value = text(fields[key], 240);
      if (value) clean[key] = value;
    }
    if (!action && !buy && !Object.keys(clean).length) return null;
    return {action, done: !!action && entry.done === true, buy, bought: !!buy && entry.bought === true, fields: clean};
  }
  function dayOf(obj) {
    if (!record(obj) || Object.keys(obj).some(id => !ids.includes(id))) fail('INVALID_ENTRY');
    const day = {};
    for (const id of ids) {
      const item = normalize(obj[id] ?? null);
      if (item) day[id] = item;
    }
    const rows = Object.values(day);
    if (rows.filter(x => x.action).length > 3) fail('ACTIONS_FULL');
    if (rows.filter(x => x.buy).length > 3) fail('BUYS_FULL');
    return day;
  }

  function get(iso) {
    if (!validDate(iso)) fail('INVALID_DATE');
    if (storage && !pending.has(iso)) {
      try { memory.set(iso, storage.getItem(prefix + iso)); unread.delete(iso); }
      catch { unread.add(iso); }
    }
    const raw = memory.get(iso);
    if (raw == null) return {};
    try { return dayOf(JSON.parse(raw)); }
    catch { fail('UNREADABLE_DAY'); } // Never overwrite unreadable data with an empty day.
  }
  function save(iso, day) {
    const raw = Object.keys(day).length ? JSON.stringify(day) : null;
    if (storage) {
      try {
        // A transient quota error may clear. Retry only if the durable
        // version hasn't changed in another tab during the interruption.
        if (pending.has(iso) || unread.has(iso)) {
          const saved = pending.has(iso) ? pending.get(iso) : memory.get(iso) ?? null;
          if (storage.getItem(prefix + iso) !== saved) fail('CONFLICT');
        }
        if (raw === null) storage.removeItem(prefix + iso);
        else storage.setItem(prefix + iso, raw);
        pending.delete(iso);
        unread.delete(iso);
      } catch (err) {
        if (err?.code === 'CONFLICT') throw err;
        // Preserve the last durable copy. Other dates remain readable.
        if (!pending.has(iso)) pending.set(iso, memory.get(iso) ?? null);
      }
    } else pending.set(iso, null);
    memory.set(iso, raw);
    return day;
  }
  function put(iso, id, entry, expected) {
    if (!ids.includes(id)) fail('INVALID_ID');
    const day = get(iso);
    if (expected !== undefined && JSON.stringify(day[id] ?? null) !== JSON.stringify(normalize(expected))) fail('CONFLICT');
    day[id] = normalize(entry);
    return save(iso, dayOf(day));
  }
  function clear(iso, expectedDay) {
    const day = get(iso);
    if (expectedDay !== undefined && JSON.stringify(day) !== JSON.stringify(dayOf(expectedDay))) fail('CONFLICT');
    return save(iso, {});
  }
  function onChange(fn) {
    const listener = event => {
      if (event.storageArea && event.storageArea !== storage) return;
      if (!event.key?.startsWith(prefix)) return;
      const iso = event.key.slice(prefix.length);
      if (validDate(iso)) fn(iso);
    };
    window.addEventListener('storage', listener);
    return () => window.removeEventListener('storage', listener);
  }
  function resetPending(iso) {
    if (!validDate(iso) || !storage || !pending.has(iso)) return;
    try {
      const raw=storage.getItem(prefix+iso);
      if (raw!==null) dayOf(JSON.parse(raw));
      memory.set(iso,raw);pending.delete(iso);unread.delete(iso);
    } catch { /* Keep the current session's copy until recovery is possible. */ }
  }
  window.Daybook = Object.freeze({today, shift, get, put, clear,
    persistent: () => available && !pending.size && !unread.size,
    pending: iso=>pending.has(iso), resetPending, onChange});
})(typeof window === 'undefined' ? globalThis : window);
