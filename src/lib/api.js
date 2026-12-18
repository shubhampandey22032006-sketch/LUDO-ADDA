import { sb } from './supabase';

export async function fetchRoom(code) {
  const [r, p, pc] = await Promise.all([
    sb.from('ludo_rooms').select('*').eq('code', code).maybeSingle(),
    sb.from('ludo_players').select('*').eq('room', code).order('ci'),
    sb.from('ludo_pieces').select('*').eq('room', code).order('idx'),
  ]);
  if (!r.data) return null;
  const pieces = [[], [], [], []];
  (pc.data || []).forEach(x => { pieces[x.ci][x.idx] = x.pos; });
  return { ...r.data, players: p.data || [], pieces };
}

export async function rpc(fn, args) {
  const { data, error } = await sb.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data;
}

export function subscribeRoom(code, { onRoom, onMsg, onReact, onStatus }) {
  const f = `room=eq.${code}`;
  const ch = sb
    .channel(`ludo-${code}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'ludo_rooms', filter: `code=eq.${code}` }, onRoom)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'ludo_players', filter: f }, onRoom)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'ludo_pieces', filter: f }, onRoom)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'ludo_messages', filter: f }, p => onMsg(p.new))
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'ludo_reactions', filter: f }, p => onReact(p.new))
    .subscribe(status => onStatus?.(status));
  return () => sb.removeChannel(ch);
}
