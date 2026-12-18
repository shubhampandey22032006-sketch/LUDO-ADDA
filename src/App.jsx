import { useCallback, useEffect, useRef, useState } from 'react';
import { sb } from './lib/supabase';
import { rpc, fetchRoom, subscribeRoom } from './lib/api';
import { AVS, COL, HEX, HOME, slotsFor, isLegal } from './lib/game';
import { sfx, toggleMute, isMuted } from './lib/sound';
import Board from './components/Board';
import Chat from './components/Chat';

const DIE = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
const ONLINE_MS = 60000;

function initMe() {
  if (!localStorage.ludo_pid) localStorage.ludo_pid = crypto.randomUUID();
  return { pid: localStorage.ludo_pid, name: localStorage.ludo_name || '', av: Number(localStorage.ludo_av || 0) };
}

export default function App() {
  const [me, setMe] = useState(initMe);
  const [code, setCode] = useState(null);
  const [room, setRoom] = useState(null);
  const [msgs, setMsgs] = useState([]);
  const [bubbles, setBubbles] = useState({});
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState(false);
  const [muted, setMuted] = useState(isMuted);
  const [tilt, setTilt] = useState(true);
  const [now, setNow] = useState(() => Date.now());
  const [size, setSize] = useState(4);
  const [rule, setRule] = useState('classic');
  const [team, setTeam] = useState(false);
  const [joinCode, setJoinCode] = useState(() => new URLSearchParams(location.search).get('room') || '');
  const prev = useRef(null);

  const myCi = room?.players.find(p => p.pid === me.pid)?.ci ?? -1;
  const isPlayer = myCi >= 0;
  const host = room?.players[0]?.pid === me.pid;
  const inLobby = room?.status === 'lobby';
  const inGame = !!room && !inLobby;
  const online = p => p.is_bot || now - new Date(p.seen_at).getTime() < ONLINE_MS;

  // Small effects: keep name, clear toasts, refresh presence clock.
  useEffect(() => { localStorage.ludo_name = me.name; localStorage.ludo_av = me.av; }, [me.name, me.av]);
  useEffect(() => {
    if (!error) return undefined;
    const t = setTimeout(() => setError(''), 4500);
    return () => clearTimeout(t);
  }, [error]);
  useEffect(() => {
    if (!notice) return undefined;
    const t = setTimeout(() => setNotice(''), 5000);
    return () => clearTimeout(t);
  }, [notice]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(t);
  }, []);

  const reset = () => {
    delete localStorage.ludo_room;
    history.replaceState(null, '', location.pathname);
    setCode(null);
    setRoom(null);
    setMsgs([]);
    setNotice('');
  };

  const load = useCallback(async c => {
    const r = await fetchRoom(c);
    if (r) {
      setRoom(r);
    } else {
      delete localStorage.ludo_room;
      setCode(null);
      setRoom(null);
      setError('Room nahi mila. Code check karo.');
    }
  }, []);

  const run = async fn => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const attach = async (c, msg = '') => {
    localStorage.ludo_room = c;
    history.replaceState(null, '', '?room=' + c);
    setCode(c);
    if (msg) setNotice(msg);
    await load(c);
  };

  const needName = () => {
    if (me.name.trim()) return true;
    setError('Pehle naam likho');
    return false;
  };

  // Join as a player; if the game has started or the room is full, watch as a spectator.
  const enter = raw => {
    if (!needName()) return;
    const c = raw.trim().toUpperCase();
    run(async () => {
      try {
        await rpc('ludo_join', { p_room: c, p_pid: me.pid, p_name: me.name.trim(), p_av: me.av });
        await attach(c);
      } catch (e) {
        const exists = await fetchRoom(c);
        if (!exists) throw e;
        await attach(c, 'Game chal raha hai ya room full hai. Tum dekh rahe ho.');
      }
    });
  };

  const create = () => {
    if (!needName()) return;
    run(async () => {
      const c = await rpc('ludo_create', {
        p_size: size, p_rule: rule, p_team: team, p_pid: me.pid, p_name: me.name.trim(), p_av: me.av,
      });
      await attach(c);
    });
  };

  // Reopen the last room after a refresh, or open a shared link.
  useEffect(() => {
    const c = new URLSearchParams(location.search).get('room') || localStorage.ludo_room;
    if (!c) return;
    if (me.name.trim()) enter(c);
    else attach(c, 'Naam daal kar join karo, ya bas dekho.');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Live updates: room, players, pieces, chat, reactions. Plus a 15s safety poll.
  useEffect(() => {
    if (!code) return undefined;
    sb.from('ludo_messages').select('*').eq('room', code).order('id', { ascending: false }).limit(60)
      .then(({ data }) => setMsgs((data || []).reverse()));

    const bubble = (ci, emoji) => {
      setBubbles(b => ({ ...b, [ci]: { emoji, id: Math.random() } }));
      setTimeout(() => setBubbles(b => { const n = { ...b }; delete n[ci]; return n; }), 2200);
    };
    const stop = subscribeRoom(code, {
      onRoom: () => load(code),
      onMsg: m => setMsgs(x => [...x.slice(-59), m]),
      onReact: r => bubble(r.ci, r.emoji),
      onStatus: s => setLive(s === 'SUBSCRIBED'),
    });
    const poll = setInterval(() => load(code), 15000);
    const onVisible = () => { if (!document.hidden) load(code); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stop();
      clearInterval(poll);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [code, load]);

  // Presence heartbeat for players only.
  useEffect(() => {
    if (!code || !isPlayer) return undefined;
    const beat = () => rpc('ludo_heartbeat', { p_room: code, p_pid: me.pid }).catch(() => {});
    beat();
    const t = setInterval(beat, 20000);
    return () => clearInterval(t);
  }, [code, isPlayer, me.pid]);

  // When it is a bot's turn, any connected player makes it play (server validates it).
  useEffect(() => {
    if (!room || room.status !== 'play' || !isPlayer) return undefined;
    if (!room.players.find(p => p.ci === room.turn)?.is_bot) return undefined;
    const t = setTimeout(() => rpc('ludo_bot_step', { p_room: code, p_pid: me.pid }).catch(() => {}), 900);
    return () => clearTimeout(t);
  }, [room, isPlayer, code, me.pid]);

  // Sounds from changes in the room.
  useEffect(() => {
    const p = prev.current;
    prev.current = room;
    if (!room || !p || p.code !== room.code) return;
    let moved = false;
    let captured = false;
    room.pieces.forEach((arr, ci) => arr.forEach((pos, i) => {
      const before = p.pieces[ci]?.[i];
      if (before === undefined || before === pos) return;
      moved = true;
      if (before >= 0 && pos === -1) captured = true;
    }));
    if (room.last_dice && room.last_dice !== p.last_dice) sfx.roll();
    if (captured) sfx.capture();
    else if (moved) sfx.move();
    if (room.status === 'done' && p.status !== 'done') sfx.win();
  }, [room]);

  const link = code ? `${location.origin}${location.pathname}?room=${code}` : '';
  const game = fn => run(async () => { await fn(); await load(code); });
  const roll = () => game(() => rpc('ludo_roll', { p_room: code, p_pid: me.pid }));
  const move = idx => game(() => rpc('ludo_move', { p_room: code, p_pid: me.pid, p_idx: idx }));
  const start = () => game(() => rpc('ludo_start', { p_room: code, p_pid: me.pid }));
  const again = () => game(() => rpc('ludo_again', { p_room: code, p_pid: me.pid }));
  const fillBots = () => game(() => rpc('ludo_fill_bots', { p_room: code, p_pid: me.pid }));
  const leave = () => run(async () => {
    await rpc('ludo_leave', { p_room: code, p_pid: me.pid });
    reset();
  });
  const copyLink = () => navigator.clipboard.writeText(link).then(
    () => setNotice('Link copy ho gaya ✅'),
    () => setError('Copy nahi ho paya'),
  );

  const turnPlayer = room?.players.find(p => p.ci === room.turn);
  const myTurn = inGame && room.status === 'play' && room.turn === myCi;
  const canRoll = myTurn && !room.dice && !busy;
  const legal = myTurn && room.dice
    ? room.pieces[myCi].map((_, i) => i).filter(i => isLegal(room.pieces[myCi][i], room.dice))
    : [];
  const die = inGame ? (room.dice ?? room.last_dice) : null;
  const turnMsg = !inGame ? '' : room.status === 'done'
    ? (room.team
      ? `🎉 ${room.winner % 2 ? 'Green + Blue' : 'Red + Yellow'} jeet gaya!`
      : `🏆 ${(room.ranks ?? []).map((c, i) => `${i + 1}. ${room.players.find(p => p.ci === c)?.name ?? COL[c]}`).join('   ')}`)
    : room.turn === myCi
      ? (room.dice ? `Pasa ${room.dice}, piece chuno` : 'Tumhari baari, pasa phenko')
      : `${turnPlayer?.name ?? COL[room.turn]} ki baari${turnPlayer?.is_bot ? ' (bot)' : ''}`;

  return (
    <div className="wrap">
      <header className="top">
        <h1>🪔 Ludo Mahal</h1>
        <div className="header-actions">
          {code && <span className={'live' + (live ? ' ok' : '')}>{live ? 'Live' : 'Reconnect ho raha hai'}</span>}
          {code && <span className="chip">Room {code}</span>}
          {code && <button className="ghost" onClick={reset}>Home</button>}
          {inGame && <button className="ghost" aria-pressed={tilt} onClick={() => setTilt(t => !t)}>{tilt ? '3D on' : '3D off'}</button>}
          <button
            className="ghost"
            aria-label={muted ? 'Sound on karo' : 'Sound band karo'}
            onClick={() => setMuted(toggleMute())}
          >
            {muted ? '🔇' : '🔊'}
          </button>
        </div>
      </header>

      {notice && <p className="notice" role="status">{notice}</p>}
      {error && <div className="toast" role="alert">{error}</div>}

      {!room && (
        <section className="card stack">
          <label className="stack">
            Tumhara naam
            <input maxLength={14} value={me.name} placeholder="Jaise: Raju"
              onChange={e => setMe({ ...me, name: e.target.value })} />
          </label>
          <div className="row" role="group" aria-label="Avatar chuno">
            {AVS.map((a, i) => (
              <button key={a} className={'av' + (i === me.av ? ' on' : '')} aria-pressed={i === me.av}
                onClick={() => setMe({ ...me, av: i })}>{a}</button>
            ))}
          </div>
          <div className="card soft stack">
            <h2>Naya room</h2>
            <div className="row">
              <select aria-label="Players" value={size} onChange={e => setSize(+e.target.value)}>
                <option value={2}>2 players</option>
                <option value={3}>3 players</option>
                <option value={4}>4 players</option>
              </select>
              <select aria-label="Rules" value={rule} onChange={e => setRule(e.target.value)}>
                <option value="classic">Classic (4 pieces)</option>
                <option value="quick">Quick (2 pieces)</option>
              </select>
              <label className="row">
                <input type="checkbox" checked={team} disabled={size !== 4} onChange={e => setTeam(e.target.checked)} />
                2v2 team
              </label>
            </div>
            <div><button disabled={busy} onClick={create}>Room banao</button></div>
          </div>
          <div className="card soft stack">
            <h2>Room join karo</h2>
            <div className="row">
              <input className="code" maxLength={6} value={joinCode} placeholder="Room code" aria-label="Room code"
                onChange={e => setJoinCode(e.target.value.toUpperCase())} />
              <button className="ghost" disabled={busy || !joinCode} onClick={() => enter(joinCode)}>Join</button>
            </div>
          </div>
        </section>
      )}

      {room && !isPlayer && (
        <section className="card soft row between banner">
          <span>👀 Tum dekh rahe ho</span>
          {inLobby && (
            <div className="row">
              <input placeholder="Tumhara naam" maxLength={14} aria-label="Naam" value={me.name}
                onChange={e => setMe({ ...me, name: e.target.value })} />
              <button disabled={busy} onClick={() => enter(code)}>Join karo</button>
            </div>
          )}
        </section>
      )}

      {inLobby && (
        <section className="card stack">
          <h2>Lobby</h2>
          <div className="row">
            <button onClick={() => window.open('https://wa.me/?text=' + encodeURIComponent('Ludo khelne aao! Room join karo: ' + link), '_blank')}>
              WhatsApp pe bhejo
            </button>
            <button className="ghost" onClick={copyLink}>Link copy karo</button>
            {navigator.share && (
              <button className="ghost" onClick={() => navigator.share({ title: 'Ludo Mahal', text: 'Room join karo', url: link }).catch(() => {})}>
                Share
              </button>
            )}
          </div>
          <ul className="seats">
            {slotsFor(room.size).map(ci => {
              const p = room.players.find(x => x.ci === ci);
              return (
                <li key={ci} className="prow">
                  <span className="dot" style={{ background: HEX[COL[ci]] }} />
                  {p ? (
                    <>
                      <span>{AVS[p.av]} {p.name}{p.pid === me.pid && ' (tum)'}</span>
                      {p.is_bot
                        ? <span className="bot-tag">bot</span>
                        : <span className={'presence' + (online(p) ? ' on' : '')} title={online(p) ? 'Online' : 'Offline'} />}
                    </>
                  ) : <em>Khaali seat</em>}
                </li>
              );
            })}
          </ul>
          <p className="muted">
            {room.players.length === room.size
              ? (host ? 'Sab seats bhar gayi, shuru karo!' : 'Host game shuru karega')
              : `Seats bhar rahi hain (${room.players.length}/${room.size}). Khaali seats bots se bhar sakte ho.`}
          </p>
          <div className="row">
            {host && <button className="ghost" disabled={busy || room.players.length === room.size} onClick={fillBots}>Khaali seat mein bot bharo</button>}
            <button disabled={busy || !host || room.players.length !== room.size} onClick={start}>Game shuru karo</button>
            {isPlayer && !host && <button className="ghost" disabled={busy} onClick={leave}>Room chhodo</button>}
          </div>
        </section>
      )}

      {inGame && (
        <section className="game">
          <div className="card stack">
            <div className={'board-wrap' + (tilt ? ' tilt' : '')}><Board room={room} myCi={myCi} onMove={move} /></div>
            {legal.length > 1 && (
              <div className="row" role="group" aria-label="Kaunsi piece chalni hai">
                {legal.map(i => (
                  <button key={i} className="ghost" onClick={() => move(i)}>Piece {i + 1} chalao</button>
                ))}
              </div>
            )}
            <div className="row between">
              <span className="turn" aria-live="polite">{turnMsg}</span>
              <div className="row">
                {die && <span key={`${die}-${room.turn}-${room.status}`} className="die die-anim" aria-hidden="true">{DIE[die - 1]}</span>}
                {!die && <span className="die" aria-hidden="true">🎲</span>}
                <button disabled={!canRoll} onClick={roll}>Pasa phenko</button>
                {room.status === 'done' && host && <button className="ghost" onClick={again}>Dobara khelo</button>}
              </div>
            </div>
          </div>

          <div className="stack">
            <div className="card stack">
              {room.players.map(p => {
                const home = room.pieces[p.ci].filter(x => x === HOME).length;
                const b = bubbles[p.ci];
                return (
                  <div key={p.pid} className={'prow' + (room.status === 'play' && room.turn === p.ci ? ' turn' : '')}>
                    <span className="dot" style={{ background: HEX[COL[p.ci]] }} />
                    <span>{AVS[p.av]} {p.name}{p.pid === me.pid && ' (tum)'}</span>
                    {p.is_bot
                      ? <span className="bot-tag">bot</span>
                      : <span className={'presence' + (online(p) ? ' on' : '')} title={online(p) ? 'Online' : 'Offline'} />}
                    <span className="muted">{home}/{room.pieces[p.ci].length} ghar</span>
                    {b && <span key={b.id} className="bubble">{b.emoji}</span>}
                  </div>
                );
              })}
            </div>
            <Chat code={code} me={{ ...me, name: me.name.trim() || 'Mehmaan' }} msgs={msgs} myCi={myCi} />
          </div>
        </section>
      )}
    </div>
  );
}
