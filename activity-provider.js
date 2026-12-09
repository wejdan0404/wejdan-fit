/* Clock and activity data contract plus a volatile, clearly simulated provider. */
(() => {
  'use strict';
  const STATUSES = Object.freeze(['unbound', 'awaiting-first-sync', 'ready', 'permission-denied', 'permission-expired', 'stale', 'offline']);
  const labels = Object.freeze({
    unbound: 'غير مربوط', 'awaiting-first-sync': 'بانتظار أول مزامنة', ready: 'جاهز',
    'permission-denied': 'إذن قراءة الخطوات مرفوض', 'permission-expired': 'إذن قراءة الخطوات منتهي',
    stale: 'البيانات قديمة', offline: 'انقطاع اتصال'
  });
  const dateAtNoon = value => new Date(`${value}T12:00:00`);
  const localDate = date => {
    const shifted = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return shifted.toISOString().slice(0, 10);
  };
  const priorDate = (date, offset) => {
    const shifted = dateAtNoon(date);
    shifted.setDate(shifted.getDate() + offset);
    return localDate(shifted);
  };

  function createDemoActivityProvider({ now = () => new Date(), initialStatus = 'ready' } = {}) {
    let status = STATUSES.includes(initialStatus) ? initialStatus : 'ready';
    const lastSamples = new Map();
    const readAt = (ageMs = 0) => new Date(now().getTime() - ageMs).toISOString();
    const sampleFor = date => {
      if (lastSamples.has(date)) return lastSamples.get(date);
      const today = localDate(now());
      const offset = Math.round((dateAtNoon(date) - dateAtNoon(today)) / 86400000);
      if (status === 'unbound' || status === 'permission-denied' || status === 'permission-expired') return null;
      if (status === 'awaiting-first-sync') return null;
      if (offset < -6 || offset > 0 || offset === -5) return null;
      if (offset === -3) {
        const sample = { date, count: 0, source: 'مصدر تجريبي · هاتف محاكى', readAt: readAt(status === 'offline' || status === 'stale' ? 2 * 86400000 : 0) };
        lastSamples.set(date, sample); return sample;
      }
      const count = offset === 0 ? 6142 : 4100 + ((Math.abs(offset) * 613) % 3000);
      const sample = { date, count, source: 'مصدر تجريبي · هاتف محاكى', readAt: readAt(status === 'offline' || status === 'stale' || status === 'permission-expired' ? 2 * 86400000 : 0) };
      lastSamples.set(date, sample); return sample;
    };
    return Object.freeze({
      provider: 'demo',
      isDemo: true,
      getStatus: () => status,
      setStatus(next) {
        if (!STATUSES.includes(next)) throw new TypeError('Unsupported activity status');
        status = next;
        if (['permission-expired', 'stale', 'offline'].includes(next)) {
          const staleReadAt = readAt(2 * 86400000);
          for (const [date, sample] of lastSamples) lastSamples.set(date, { ...sample, readAt: staleReadAt });
        }
        return status;
      },
      readDay(date = localDate(now())) { return sampleFor(date); },
      readWeek(date = localDate(now())) {
        return Array.from({ length: 7 }, (_, index) => {
          const day = priorDate(date, index - 6);
          return sampleFor(day) || { date: day, count: null, source: 'مصدر تجريبي · هاتف محاكى', readAt: null };
        });
      },
      readOverview(date = localDate(now())) {
        const week = this.readWeek(date);
        const today = week.at(-1) || null;
        return { today, week, status, statusLabel: labels[status], connected: status === 'ready',
          source: 'مصدر تجريبي · هاتف محاكى', permission: 'قراءة الخطوات فقط · محاكاة', demo: true };
      },
      sync() {
        const current = this.readOverview();
        if (status === 'ready') current.week.filter(sample => sample.count !== null).forEach(sample => lastSamples.set(sample.date, { ...sample, readAt: readAt() }));
        return this.readOverview();
      },
      disconnect() { status = 'unbound'; return this.readOverview(); }
    });
  }

  window.FitActivity = Object.freeze({ STATUSES, labels, createDemoActivityProvider, localDate, priorDate });
})();
