import { useEffect, useRef, useState } from 'react';
import { sb } from '../lib/supabase';
import { AVS, EMO, QUICK } from '../lib/game';

export default function Chat({ code, me, msgs, myCi }) {
  const [text, setText] = useState('');
  const box = useRef(null);

  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [msgs.length]);

  const say = async t => {
    const v = t.trim().slice(0, 120);
    if (!v) return;
    await sb.from('ludo_messages').insert({ room: code, name: me.name, av: me.av, text: v });
  };
  const react = emoji => {
    if (myCi >= 0) sb.from('ludo_reactions').insert({ room: code, ci: myCi, emoji });
  };

  return (
    <div className="card stack">
      <div className="row">
        {EMO.map(e => (
          <button key={e} className="chip" onClick={() => react(e)} aria-label={'React ' + e}>{e}</button>
        ))}
      </div>
      <div className="msgs" ref={box}>
        {msgs.map(m => (
          <p key={m.id}><b>{AVS[m.av]} {m.name}</b> {m.text}</p>
        ))}
      </div>
      <form className="row" onSubmit={e => { e.preventDefault(); say(text); setText(''); }}>
        <input value={text} maxLength={120} placeholder="Message likho" onChange={e => setText(e.target.value)} style={{ flex: 1 }} />
        <button type="submit">Bhejo</button>
      </form>
      <div className="row">
        {QUICK.map(t => (
          <button key={t} className="chip" onClick={() => say(t)}>{t}</button>
        ))}
      </div>
    </div>
  );
}
