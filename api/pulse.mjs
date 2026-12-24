// お店ランキングの記録。{ id, kind: 'view' | 'link' | 'been', undo? } を受け取る
import { enabled, record, IDS, WEIGHT } from '../lib/tally.mjs';

export async function POST(req) {
  const done = (status) => new Response(null, { status, headers: { 'cache-control': 'no-store' } });
  // ほかのサイトからの書き込みは受け付けない
  const origin = req.headers.get('origin');
  if (!origin || new URL(origin).host !== (req.headers.get('x-forwarded-host') || req.headers.get('host'))) return done(403);
  const raw = await req.text();
  if (raw.length > 200) return done(413);
  let b;
  try { b = JSON.parse(raw); } catch { return done(400); }
  if (!b || !IDS.has(b.id) || !Object.hasOwn(WEIGHT, b.kind) || (b.undo && b.kind !== 'been')) return done(400);
  if (!enabled()) return done(204);
  const ip = (req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for') || '').split(',')[0].trim();
  const ua = req.headers.get('user-agent') || '';
  if (/bot|crawl|spider|headless|preview/i.test(ua)) return done(204);
  try { await record({ id: b.id, kind: b.kind, undo: Boolean(b.undo), who: `${ip}|${ua}` }); } catch (e) { console.error('pulse:', e.message); return done(503); }
  return done(204);
}
