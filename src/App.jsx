import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "./supabase";
import { Crown, Dice5, Users, Copy, ArrowLeft, Plus, DoorOpen, ShieldCheck, Volume2, VolumeX, Check, LoaderCircle, MessageCircle, Send, LogOut, Sparkles } from "lucide-react";

const MODES = [
  { id: "two", title: "2 Players", sub: "1 vs 1", count: 2, icon: "⚔️" },
  { id: "three", title: "3 Players", sub: "Free for all", count: 3, icon: "🎯" },
  { id: "four", title: "4 Players", sub: "Free for all", count: 4, icon: "👑" },
  { id: "team", title: "Team Mode", sub: "2 vs 2", count: 4, icon: "🤝" }
];

const randomGuestId = () => {
  let id = sessionStorage.getItem("ludo_guest_id");
  if (!id) { id = crypto.randomUUID(); sessionStorage.setItem("ludo_guest_id", id); }
  return id;
};
const makeLocalCode = () => Math.random().toString(36).slice(2, 8).toUpperCase();

export default function App() {
  const [page, setPage] = useState("home");
  const [mode, setMode] = useState(MODES[2]);
  const [name, setName] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [room, setRoom] = useState(null);
  const [players, setPlayers] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [sound, setSound] = useState(true);
  const [ready, setReady] = useState(false);
  const guestId = useMemo(randomGuestId, []);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const code = params.get("room");
    if (code) { setRoomCode(code.toUpperCase()); setPage("join"); }
  }, []);

  useEffect(() => {
    if (!room?.id || !supabase) return;
    const channel = supabase.channel(`room-${room.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "ludo_players", filter: `room_id=eq.${room.id}` }, loadPlayers)
      .on("postgres_changes", { event: "*", schema: "public", table: "ludo_rooms", filter: `id=eq.${room.id}` }, loadRoom)
      .subscribe();
    loadPlayers();
    return () => { supabase.removeChannel(channel); };
  }, [room?.id]);

  async function loadPlayers() {
    if (!supabase || !room?.id) return;
    const { data } = await supabase.from("ludo_players").select("*").eq("room_id", room.id).order("created_at");
    if (data) setPlayers(data);
  }
  async function loadRoom() {
    if (!supabase || !room?.id) return;
    const { data } = await supabase.from("ludo_rooms").select("*").eq("id", room.id).single();
    if (data) setRoom(data);
  }
  function go(p) { setError(""); setNotice(""); setPage(p); }

  async function createRoom() {
    if (!name.trim()) return setError("Pehle apna naam likho.");
    if (!supabase) return setError("Supabase setup abhi complete nahi hai. README ke steps follow karo.");
    setBusy(true); setError("");
    try {
      const code = makeLocalCode();
      const { data: r, error: re } = await supabase.from("ludo_rooms").insert({
        code, mode: mode.id, max_players: mode.count, host_guest_id: guestId, status: "waiting"
      }).select().single();
      if (re) throw re;
      const { error: pe } = await supabase.from("ludo_players").insert({
        room_id: r.id, guest_id: guestId, player_name: name.trim(), is_host: true, is_ready: true
      });
      if (pe) throw pe;
      setRoom(r); setRoomCode(code); setReady(true); setPage("lobby");
      history.replaceState({}, "", `?room=${code}`);
    } catch (e) { setError(e.message || "Room create nahi ho paya."); }
    finally { setBusy(false); }
  }

  async function joinRoom() {
    if (!name.trim()) return setError("Pehle apna naam likho.");
    if (!roomCode.trim()) return setError("Room code ya invite link missing hai.");
    if (!supabase) return setError("Supabase setup abhi complete nahi hai. README ke steps follow karo.");
    setBusy(true); setError("");
    try {
      const { data: r, error: re } = await supabase.from("ludo_rooms").select("*").eq("code", roomCode.trim().toUpperCase()).single();
      if (re) throw new Error("Room nahi mila. Invite link check karo.");
      if (r.status !== "waiting") throw new Error("Ye game already start ho chuka hai.");
      const { data: existing } = await supabase.from("ludo_players").select("*").eq("room_id", r.id);
      if ((existing || []).length >= r.max_players) throw new Error("Room full hai.");
      const { error: pe } = await supabase.from("ludo_players").upsert({
        room_id: r.id, guest_id: guestId, player_name: name.trim(), is_host: false, is_ready: false
      }, { onConflict: "room_id,guest_id" });
      if (pe) throw pe;
      setRoom(r); setPlayers(existing || []); setReady(false); setPage("lobby");
      history.replaceState({}, "", `?room=${r.code}`);
    } catch (e) { setError(e.message || "Join nahi ho paya."); }
    finally { setBusy(false); }
  }

  async function toggleReady() {
    if (!supabase || !room) return;
    const next = !ready; setReady(next);
    const { error: e } = await supabase.from("ludo_players").update({ is_ready: next }).eq("room_id", room.id).eq("guest_id", guestId);
    if (e) { setReady(!next); setError(e.message); }
  }

  async function startGame() {
    if (!room || !supabase) return;
    if (players.length !== room.max_players) return setError(`Room start karne ke liye ${room.max_players} players chahiye.`);
    if (players.some(p => !p.is_ready && !p.is_host)) return setError("Sabhi players ko Ready hona hoga.");
    const { error: e } = await supabase.from("ludo_rooms").update({ status: "playing" }).eq("id", room.id);
    if (e) setError(e.message);
    else { setRoom({ ...room, status: "playing" }); setPage("game"); }
  }

  async function copyInvite() {
    const url = `${location.origin}${location.pathname}?room=${room?.code || roomCode}`;
    try { await navigator.clipboard.writeText(url); setNotice("Invite link copy ho gaya!"); }
    catch { setNotice(`Room code: ${room?.code || roomCode}`); }
  }

  async function leaveRoom() {
    if (supabase && room) await supabase.from("ludo_players").delete().eq("room_id", room.id).eq("guest_id", guestId);
    setRoom(null); setPlayers([]); setReady(false); history.replaceState({}, "", location.pathname); go("home");
  }

  const modeName = MODES.find(m => m.id === room?.mode)?.title || mode.title;

  return <div className="app-shell">
    <header className="topbar">
      <button className="brand" onClick={() => go("home")}><span className="brand-mark"><Crown size={21}/></span><span><b>LUDO ADDA</b><small>KHELO DOSTON KE SAATH</small></span></button>
      <button className="sound-btn" onClick={() => setSound(!sound)} aria-label="Toggle sound">{sound ? <Volume2/> : <VolumeX/>}</button>
    </header>

    <main>
      {page === "home" && <section className="hero">
        <div className="hero-glow"></div>
        <div className="eyebrow"><Sparkles size={14}/> PRIVATE FRIENDS EDITION</div>
        <div className="hero-crown">♛</div>
        <h1>Apna <em>Ludo Adda</em></h1>
        <p className="hero-copy">Doston ko bulao, room banao aur shuru karo royal muqabla.</p>
        <div className="hero-actions">
          <button className="primary-btn" onClick={() => go("mode")}><Plus size={19}/> Create Room</button>
          <button className="secondary-btn" onClick={() => go("join")}><DoorOpen size={19}/> Join Room</button>
        </div>
        <div className="feature-strip"><span><ShieldCheck/> Private rooms</span><span><Users/> Friends only</span><span><Dice5/> Classic fun</span></div>
      </section>}

      {page === "mode" && <section className="panel">
        <button className="back-btn" onClick={() => go("home")}><ArrowLeft size={17}/> Back</button>
        <div className="eyebrow">STEP 01 · GAME MODE</div><h2>Kitne khiladi?</h2><p className="muted">Room banane se pehle game ka format chuno.</p>
        <div className="mode-grid">{MODES.map(m => <button key={m.id} className={`mode-card ${mode.id === m.id ? "selected" : ""}`} onClick={() => setMode(m)}>
          <span className="mode-icon">{m.icon}</span><b>{m.title}</b><small>{m.sub}</small>{mode.id === m.id && <span className="selected-check"><Check size={14}/></span>}
        </button>)}</div>
        <label className="field-label">Tumhara naam</label><input className="text-field" maxLength="18" placeholder="Apna naam likho..." value={name} onChange={e => setName(e.target.value)}/>
        {error && <div className="error">{error}</div>}
        <button className="primary-btn full" disabled={busy} onClick={createRoom}>{busy ? <LoaderCircle className="spin"/> : <Plus size={18}/>} Create Private Room</button>
      </section>}

      {page === "join" && <section className="panel narrow">
        <button className="back-btn" onClick={() => go("home")}><ArrowLeft size={17}/> Back</button>
        <div className="eyebrow">YOU'RE INVITED</div><h2>Room join karo</h2><p className="muted">Invite link se aaye ho? Bas apna naam likho.</p>
        <label className="field-label">Tumhara naam</label><input className="text-field" maxLength="18" placeholder="Apna naam likho..." value={name} onChange={e => setName(e.target.value)}/>
        <label className="field-label">Room code</label><input className="text-field code-input" maxLength="8" placeholder="ABC123" value={roomCode} onChange={e => setRoomCode(e.target.value.toUpperCase())}/>
        {error && <div className="error">{error}</div>}
        <button className="primary-btn full" disabled={busy} onClick={joinRoom}>{busy ? <LoaderCircle className="spin"/> : <DoorOpen size={18}/>} Join Private Room</button>
      </section>}

      {page === "lobby" && room && <section className="panel">
        <button className="back-btn" onClick={leaveRoom}><ArrowLeft size={17}/> Leave room</button>
        <div className="eyebrow">PRIVATE LOBBY</div><h2>Doston ka Adda</h2>
        <div className="room-code"><div><small>ROOM CODE</small><b>{room.code}</b></div><button onClick={copyInvite}><Copy size={17}/> Copy Invite</button></div>
        {notice && <div className="notice">{notice}</div>}
        <div className="lobby-meta"><span>{modeName}</span><span>{players.length}/{room.max_players} players</span></div>
        <div className="player-list">{players.map((p, i) => <div className="player-row" key={p.id}><div className="avatar">{["🦁","🐯","🦚","🐘"][i % 4]}</div><div className="player-info"><b>{p.player_name} {p.is_host && <small className="host-tag">HOST</small>}</b><small>{p.is_host || p.is_ready ? "Ready" : "Not ready"}</small></div><span className={`status-dot ${p.is_host || p.is_ready ? "on" : ""}`}></span></div>)}
          {Array.from({length: Math.max(0, room.max_players - players.length)}).map((_, i) => <div className="player-row empty" key={i}><div className="avatar">＋</div><div className="player-info"><b>Waiting for friend</b><small>Invite link bhejo</small></div></div>)}</div>
        <div className="lobby-actions">
          {!players.some(p => p.guest_id === guestId && p.is_host) && <button className={`secondary-btn full ${ready ? "ready-btn" : ""}`} onClick={toggleReady}>{ready ? "✓ You're Ready" : "I'm Ready"}</button>}
          {players.some(p => p.guest_id === guestId && p.is_host) && <button className="primary-btn full" onClick={startGame}>Start Game <span>→</span></button>}
        </div>
        <p className="tiny-note">Sabhi players ke ready hone aur seats fill hone par Host game start kar sakta hai.</p>
        {error && <div className="error">{error}</div>}
      </section>}

      {page === "game" && <section className="panel">
        <div className="eyebrow">ROYAL MATCH · {room?.code}</div><h2>Game board ready hai</h2>
        <div className="coming-board"><div className="board-center">♛<b>LUDO<br/>ADDA</b></div><span className="board-token red">●</span><span className="board-token blue">●</span><span className="board-token green">●</span><span className="board-token yellow">●</span></div>
        <div className="notice">Room aur friends lobby connected hain. Agle build step mein full Ludo rules, dice aur token movement integrate honge.</div>
        <button className="secondary-btn full" onClick={leaveRoom}><LogOut size={17}/> Leave game</button>
      </section>}
    </main>
    <footer><span>♛</span> LUDO ADDA <small>MADE FOR YOUR FRIEND CIRCLE</small></footer>
  </div>;
}
