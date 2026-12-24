// お店ランキングの順位。回数は返さない。status：off（保存先が未接続）/ collecting（集計中）/ ready
import { enabled, ranking } from '../lib/tally.mjs';

export async function GET() {
  const send = (body, cache) => Response.json(body, { headers: { 'cache-control': cache } });
  if (!enabled()) return send({ status: 'off' }, 'public, max-age=0, s-maxage=60');
  try { return send(await ranking(), 'public, max-age=0, s-maxage=1800, stale-while-revalidate=3600'); } catch (e) { console.error('ranking:', e.message); return send({ status: 'error' }, 'no-store'); }
}
