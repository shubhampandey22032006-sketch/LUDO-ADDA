import { T, LANE, YO, ST, COL, HEX, centerOf, slotsFor, isLegal } from '../lib/game';

export default function Board({ room, myCi, onMove }) {
  const { pieces, turn, dice, status, size } = room;
  const canPick = status === 'play' && dice != null && myCi === turn;
  const seen = {};

  const pieceNodes = slotsFor(size).flatMap(ci =>
    pieces[ci].map((p, i) => {
      let [x, y] = centerOf(ci, p, i);
      if (p >= 0) {
        const key = x + ',' + y;
        const n = (seen[key] = (seen[key] || 0) + 1);
        const o = [[0, 0], [0.25, 0.25], [-0.25, -0.25], [0.25, -0.25]][(n - 1) % 4];
        x += o[0];
        y += o[1];
      }
      const live = canPick && ci === turn && isLegal(p, dice);
      return (
        <g key={`${ci}-${i}`} className={live ? 'piece live' : 'piece'} onClick={live ? () => onMove(i) : undefined}>
          <circle cx={x} cy={y} r="0.36" fill={HEX[COL[ci]]} stroke={live ? '#fff3a3' : '#fff'} strokeWidth={live ? 0.12 : 0.05} />
          <circle cx={x} cy={y} r="0.11" fill="#fff9" />
        </g>
      );
    }),
  );

  return (
    <svg className="board" viewBox="0 0 15 15" role="img" aria-label="Ludo board">
      <rect width="15" height="15" rx="0.4" className="bg" />
      {COL.map(c => (
        <rect key={'y' + c} x={YO[c][1]} y={YO[c][0]} width="6" height="6" rx="0.5" fill={HEX[c]} />
      ))}
      {COL.map(c => (
        <rect key={'yi' + c} x={YO[c][1] + 0.8} y={YO[c][0] + 0.8} width="4.4" height="4.4" rx="0.4" className="yard" />
      ))}
      {T.map(([r, c], k) => (
        <rect key={'t' + k} x={c} y={r} width="1" height="1" className="cell" />
      ))}
      {COL.flatMap((c, ci) =>
        [1, 2, 3, 4, 5].map(k => {
          const [r, x] = LANE(ci, k);
          return <rect key={c + k} x={x} y={r} width="1" height="1" fill={HEX[c]} />;
        }),
      )}
      {ST.map((a, ci) => {
        const [r, c] = T[a];
        return <rect key={'s' + ci} x={c} y={r} width="1" height="1" fill={HEX[COL[ci]]} />;
      })}
      {[9, 22, 35, 48].map(a => {
        const [r, c] = T[a];
        return <text key={'st' + a} x={c + 0.5} y={r + 0.75} className="star">★</text>;
      })}
      <polygon points="6,6 9,6 7.5,7.5" fill={HEX.green} />
      <polygon points="9,6 9,9 7.5,7.5" fill={HEX.yellow} />
      <polygon points="9,9 6,9 7.5,7.5" fill={HEX.blue} />
      <polygon points="6,9 6,6 7.5,7.5" fill={HEX.red} />
      {pieceNodes}
    </svg>
  );
}
