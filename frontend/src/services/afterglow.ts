/**
 * Afterglow and Wrapped (backend routes/afterglow.py, design docs/design/afterglow).
 *
 * Live mode talks to the API. Demo mode walks the same screens with one
 * consistent sample night (Night Shift Rave, the demo rave in data/demoData.ts),
 * so the demo shows every state without touching the server.
 */
import { useVibeStore } from '../store/vibeStore';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';
const isDemo = () => useVibeStore.getState().isDemoMode;
const headers = () => useVibeStore.getState().getAuthHeaders();

export type Overall = 'unforgettable' | 'great' | 'good' | 'meh' | 'bad';
export type Aspect = 'sound' | 'crowd' | 'value' | 'entry';
export type Thumb = 'up' | 'down';

export const OVERALL_ORDER: Overall[] = ['unforgettable', 'great', 'good', 'meh', 'bad'];
export const OVERALL_LABEL: Record<Overall, string> = {
  unforgettable: 'Unforgettable', great: 'Great', good: 'Good', meh: 'Meh', bad: 'Bad',
};
/** Where each answer sits on the 0 to 100 energy scale (backend OVERALL). */
export const OVERALL_SCORE: Record<Overall, number> = { unforgettable: 100, great: 80, good: 60, meh: 35, bad: 10 };
export const ASPECT_LABEL: Record<Aspect, string> = {
  sound: 'Sound', crowd: 'Crowd', value: 'Worth the money', entry: 'Getting in',
};
export const TEXT_LIMIT = 280;

export interface EventBrief {
  id: string; name: string; venue_type?: string; area?: string; city?: string;
  starts_at?: string; ends_at?: string; cover_url?: string | null; organiser_name?: string | null;
}
export interface TimelinePoint { at: string; average: number | null; readings: number }
export interface LiveReading { average: number; peak: number; peak_at: string | null; readings: number }
export interface Summary {
  verdicts: number; enough: boolean; live: LiveReading | null;
  score?: number; would_go_again?: number;
  aspects?: Partial<Record<Aspect, { up: number; votes: number }>>;
  afterglow?: { delta: number; label: 'better_in_memory' | 'held_up' | 'didnt_hold_up' };
}
export interface Afterglow extends Summary {
  event: EventBrief; timeline: TimelinePoint[];
  next: { id: string; name: string; starts_at: string } | null;
}
export interface MyVerdict {
  eligible: boolean; reason?: string; given?: boolean; closes_at?: string;
  inside_since: string | null; inside_until: string | null; event: EventBrief;
  /** "readings": known only from their readings, so the stay is at least this long. */
  stay_basis?: 'visit' | 'readings' | null;
  verdict: { overall: Overall; again: boolean } | null;
}
export interface VerdictInput {
  overall: Overall; again: boolean; aspects: Partial<Record<Aspect, Thumb>>; text?: string;
}
export interface MissedItem { id: string; name: string; venue_type?: string; area?: string; summary: Summary; next: Afterglow['next'] }

export const AFTERGLOW_LABEL: Record<NonNullable<Summary['afterglow']>['label'], string> = {
  better_in_memory: 'Better in memory', held_up: 'Held up', didnt_hold_up: "Didn't hold up",
};

export class AfterglowError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

async function get<T>(path: string, auth = false): Promise<T> {
  const res = await fetch(`${API_URL}/api${path}`, auth ? { headers: headers() } : undefined);
  if (!res.ok) throw new AfterglowError(await detail(res), res.status);
  return res.json();
}

async function detail(res: Response): Promise<string> {
  try {
    const body = await res.json();
    if (typeof body.detail === 'string') return body.detail;
    if (body.detail?.problems) return body.detail.problems.join(' ');
  } catch { /* not json */ }
  return res.status >= 500 ? 'VIIBE could not reach the server. Try again.' : 'That did not work. Try again.';
}

// ── Demo: one night, the same numbers on every screen ──────────────────────

/** The demo's last rave (demoData.DEMO_PAST_EVENT): over, so it has a verdict. Tonight's is demo_venue_rave. */
const DEMO_ID = 'demo_event_last_rave';
const RIDGE = [38, 44, 50, 55, 60, 64, 68, 71, 74, 78, 80, 83, 86, 88, 90, 91, 89, 87, 84, 80, 76, 72, 66, 58, 50];

/** The latest night that is already over at 4 AM, so the demo's verdict is always still open. */
function lastNight(hourLagos: number): Date {
  const d = new Date(Date.now() + 3600e3);                // Lagos is UTC+1
  d.setUTCDate(d.getUTCDate() - (d.getUTCHours() >= 5 ? 1 : 2));
  d.setUTCHours(hourLagos, 0, 0, 0);
  return new Date(d.getTime() - 3600e3);
}

function demoEvent(): EventBrief {
  const start = lastNight(22);
  const end = new Date(start.getTime() + 6 * 3600e3);
  return { id: DEMO_ID, name: 'Night Shift Rave', venue_type: 'rave', area: 'Oniru', city: 'lagos',
    starts_at: start.toISOString(), ends_at: end.toISOString(), cover_url: null,
    organiser_name: 'Night Shift Collective' };
}

function demoAfterglow(): Afterglow {
  const ev = demoEvent();
  const start = new Date(ev.starts_at!).getTime();
  const next = new Date(start + 14 * 86400e3);
  return {
    event: ev,
    verdicts: 38, enough: true, score: 86, would_go_again: 89,
    live: { average: 71, peak: 91, peak_at: new Date(start + 15 * 900e3).toISOString(), readings: 214 },
    aspects: { sound: { up: 92, votes: 34 }, crowd: { up: 88, votes: 36 }, value: { up: 61, votes: 31 }, entry: { up: 44, votes: 29 } },
    afterglow: { delta: 15, label: 'better_in_memory' },
    timeline: RIDGE.map((v, i) => ({ at: new Date(start + i * 900e3).toISOString(), average: v, readings: 8 })),
    next: { id: 'demo_venue_rave', name: 'Night Shift Rave', starts_at: next.toISOString() },
  };
}

let demoGiven: VerdictInput | null = null;

// ── API ────────────────────────────────────────────────────────────────────

export async function getAfterglow(eventId: string): Promise<Afterglow> {
  if (isDemo()) return demoAfterglow();
  return get(`/events/${eventId}/afterglow`);
}

export async function getMyVerdict(eventId: string): Promise<MyVerdict> {
  if (isDemo()) {
    const ev = demoEvent();
    const inside = new Date(new Date(ev.starts_at!).getTime() + 102 * 60e3);   // 11:42 PM
    const left = new Date(new Date(ev.starts_at!).getTime() + 310 * 60e3);     // 3:10 AM
    const closes = new Date(new Date(ev.ends_at!).getTime() + 72 * 3600e3);
    return { eligible: !demoGiven, given: !!demoGiven, closes_at: closes.toISOString(),
      inside_since: inside.toISOString(), inside_until: left.toISOString(), event: ev,
      verdict: demoGiven ? { overall: demoGiven.overall, again: demoGiven.again } : null };
  }
  return get(`/events/${eventId}/verdict/me`, true);
}

export async function giveVerdict(eventId: string, v: VerdictInput): Promise<Summary> {
  if (isDemo()) {
    demoGiven = v;
    return demoAfterglow();
  }
  const res = await fetch(`${API_URL}/api/events/${eventId}/verdict`, {
    method: 'POST', headers: headers(), body: JSON.stringify({ ...v, text: v.text?.trim() || undefined }),
  });
  if (!res.ok) throw new AfterglowError(await detail(res), res.status);
  return (await res.json()).summary;
}

export async function getTrending(city: string): Promise<{ most_loved: any[]; best_in_memory: any[] }> {
  if (isDemo()) {
    const a = demoAfterglow();
    const row = { id: a.event.id, name: a.event.name, venue_type: 'rave', area: a.event.area, ends_at: a.event.ends_at, ...a };
    return { most_loved: [row], best_in_memory: [row] };
  }
  return get(`/afterglow/trending?city=${encodeURIComponent(city)}`);
}

export interface MyNight { event: EventBrief; overall: Overall | null; can_give_verdict: boolean }

/** The ended events this person was inside, latest first. */
export async function getMyNights(): Promise<MyNight[]> {
  if (isDemo()) return [{ event: demoEvent(), overall: demoGiven?.overall ?? null, can_give_verdict: !demoGiven }];
  return (await get<{ nights: MyNight[] }>('/me/nights', true)).nights;
}

export async function getMissed(city: string): Promise<MissedItem[]> {
  if (isDemo()) {
    const a = demoAfterglow();
    return [{ id: a.event.id, name: a.event.name, venue_type: 'rave', area: a.event.area, summary: a, next: a.next }];
  }
  return (await get<{ missed: MissedItem[] }>(`/me/missed?city=${encodeURIComponent(city)}`, true)).missed;
}

// ── Formatting, Lagos time ─────────────────────────────────────────────────

const lagos = (iso: string) => new Date(new Date(iso).getTime() + 3600e3);
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function clock(iso: string): string {
  const d = lagos(iso);
  const h = d.getUTCHours(), m = d.getUTCMinutes();
  return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}`;
}
export function dayDate(iso: string, short = false): string {
  const d = lagos(iso);
  const day = DAYS[d.getUTCDay()], month = MONTHS[d.getUTCMonth()];
  return short ? `${day.slice(0, 3)} ${d.getUTCDate()} ${month.slice(0, 3)}` : `${day} ${d.getUTCDate()} ${month}`;
}
export function weekday(iso: string): string {
  return DAYS[lagos(iso).getUTCDay()];
}

/**
 * "Get an alert" on the next date: an energy alert for when it reaches Lit
 * (routes/alerts.py). It also tells the morning-after push this person cares.
 */
export async function alertForNext(eventId: string, name: string, startsAt: string): Promise<void> {
  if (isDemo()) return;
  const res = await fetch(`${API_URL}/api/alerts/venue`, {
    method: 'POST', headers: headers(),
    body: JSON.stringify({ venue_id: eventId, condition: 'gte', threshold: 65, label: `${name}, ${dayDate(startsAt, true)}: tell me when it's Lit` }),
  });
  if (!res.ok) throw new AfterglowError(await detail(res), res.status);
}

// ── Wrapped (routes/afterglow.py /me/wrapped) ─────────────────────────────

export interface YearWrapped {
  empty: boolean; nights_out?: number; places?: number; events?: number;
  top_spots?: { venue_id: string; name: string; nights: number }[];
  scenes?: { scene: string; nights: number }[];
  areas?: { area: string; nights: number }[];
  biggest_night?: { venue_id: string; name: string; peak: number; night: string; at: string } | null;
  latest_arrival?: { name: string; at: string; night: string };
  scouting?: { readings: number; places: number }; verdicts_given?: number; best_streak?: number;
}

export async function getMyYear(year: number): Promise<YearWrapped> {
  if (isDemo()) {
    return { empty: false, nights_out: 47, places: 14, events: 9,
      top_spots: [{ venue_id: 'demo_venue_escape', name: 'Escape Nightclub', nights: 9 }, { venue_id: DEMO_ID, name: 'Night Shift Rave', nights: 6 }, { venue_id: 'demo_venue_reddoor', name: 'Red Door Lounge', nights: 5 }],
      scenes: [{ scene: 'rave', nights: 21 }, { scene: 'club', nights: 12 }, { scene: 'lounge', nights: 8 }, { scene: 'concert', nights: 4 }, { scene: 'block_party', nights: 2 }],
      areas: [{ area: 'Oniru', nights: 19 }, { area: 'Victoria Island', nights: 14 }, { area: 'Ikoyi', nights: 8 }],
      biggest_night: { venue_id: DEMO_ID, name: 'Night Shift Rave', peak: 91, night: demoEvent().starts_at!.slice(0, 10), at: '1:45 AM' },
      latest_arrival: { name: 'Escape Nightclub', at: '2:40 AM', night: '' },
      scouting: { readings: 187, places: 22 }, verdicts_given: 11, best_streak: 6 };
  }
  return get(`/me/wrapped?year=${year}`, true);
}
