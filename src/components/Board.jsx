import { T, LANE, YO, ST, COL, HEX, centerOf, slotsFor, isLegal } from '../lib/game';

// Solid chess-style soldier (pawn), drawn in a 40 x 50 box and centred on the piece's cell.
const SHADE = {
  red: ['#ff9a84', '#e0442f', '#6e170d'],
  green: ['#7ef0d2', '#16a085', '#08392f'],
  yellow: ['#fff0a0', '#f5b719', '#6e4a03'],
  blue: ['#9cc0ff', '#3165c4', '#132a55'],
};

function Pawn({ x, y, ci, live, onClick }) {
  const s = 0.017;
  const fill = `url(#pawn-${COL[ci]})`;
  const edge = { stroke: '#1d0c02', strokeWidth: 1.4 };
  return (
    <g
      className={live ? 'piece live' : 'piece'}
      onClick={onClick}
      transform={`translate(${x - 20 * s} ${y - 28 * s}) scale(${s})`}
    >
      {live && <circle cx="20" cy="28" r="30" fill="none" stroke="#ffe27a" strokeWidth="3" />}
      <ellipse cx="20" cy="49" rx="16" ry="3" fill="#000" opacity="0.45" />
      <rect x="5" y="42" width="30" height="7" rx="3.5" fill={fill} {...edge} />
      <path d="M12 42 Q13 33 15 29 L25 29 Q27 33 28 42 Z" fill={fill} {...edge} />
      <rect x="11" y="24" width="18" height="6" rx="3" fill={fill} {...edge} />
      <circle cx="20" cy="16" r="9.5" fill={fill} {...edge} />
      <circle cx="16.5" cy="12.5" r="2.6" fill="#fff" opacity="0.65" />
    </g>
  );
}

export default function Board({ room, myCi, onMove }) {
  const { pieces, turn, dice, status, size } = room;
  const canPick = status === 'play' && dice != null && myCi === turn;
  const seen = {};

  const pawns = slotsFor(size).flatMap(ci =>
    pieces[ci].map((p, i) => {
      let [x, y] = centerOf(ci, p, i);
      if (p >= 0) {
        // Pieces sharing a cell are nudged apart so each stays visible.
        const key = x + ',' + y;
        const n = (seen[key] = (seen[key] || 0) + 1);
        const o = [[0, 0], [0.22, 0.22], [-0.22, -0.22], [0.22, -0.22]][(n - 1) % 4];
        x += o[0];
        y += o[1];
      }
      const live = canPick && ci === turn && isLegal(p, dice);
      return (
        <Pawn key={`${ci}-${i}`} x={x} y={y} ci={ci} live={live}
          onClick={live ? () => onMove(i) : undefined} />
      );
    }),
  );

  return (
    <svg className="board" viewBox="0 0 15 15" role="img" aria-label="Ludo board">
      <defs>
        {COL.map(c => (
          <radialGradient key={c} id={`pawn-${c}`} cx="35%" cy="28%" r="75%">
            <stop offset="0" stopColor={SHADE[c][0]} />
            <stop offset="0.55" stopColor={SHADE[c][1]} />
            <stop offset="1" stopColor={SHADE[c][2]} />
          </radialGradient>
        ))}
      </defs>

      <rect width="15" height="15" rx="0.4" fill="#2a1740" />
      {COL.map(c => (
        <rect key={'y' + c} x={YO[c][1]} y={YO[c][0]} width="6" height="6" rx="0.5" fill={HEX[c]} />
      ))}
      {COL.map(c => (
        <rect key={'yi' + c} x={YO[c][1] + 0.8} y={YO[c][0] + 0.8} width="4.4" height="4.4" rx="0.4" fill="#fff1cf" />
      ))}
      {T.map(([r, c], k) => (
        <rect key={'t' + k} x={c} y={r} width="1" height="1" fill="#fff4d6" stroke="#c9a66b" strokeWidth="0.03" />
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
        return (
          <text key={'st' + a} x={c + 0.5} y={r + 0.75} fontSize="0.75" textAnchor="middle" fill="#b8860b">★</text>
        );
      })}
      <polygon points="6,6 9,6 7.5,7.5" fill={HEX.green} />
      <polygon points="9,6 9,9 7.5,7.5" fill={HEX.yellow} />
      <polygon points="9,9 6,9 7.5,7.5" fill={HEX.blue} />
      <polygon points="6,9 6,6 7.5,7.5" fill={HEX.red} />
      {pawns}
    </svg>
  );
}
