# Ludo Mahal

Neon Ludo King style game: setup page, online rooms with WhatsApp share, one-phone pass and play, bots, 2 vs 2 teams (with a random option), 3D dice, golden rank labels and gold, silver and bronze crowns.

## Files
- `index.html`: the game (HTML, CSS and JavaScript in one file, no build step).
- `supabase/schema.sql`: database table, security policies and realtime setup.
- `vercel.json`: static hosting settings.

## 1. Supabase (backend)
1. Create a project at supabase.com.
2. Open SQL Editor, paste `supabase/schema.sql`, and run it once.
3. Open Project Settings > API. Copy the Project URL and the `anon` public key.
4. Open `index.html`, find the `window.LUDO_CONFIG` block near the top of the file, and paste both values there. Leave them empty to play locally.

## 2. Vercel (hosting)
1. Push this folder to a GitHub repository.
2. On vercel.com, click Add New > Project and import the repository.
3. Framework preset: Other. Build command: empty. Output directory: `.` (root).
4. Click Deploy. Your game is live at the Vercel URL.

## Local test
Open `index.html` in a browser. With `config.js` empty, rooms work between tabs of the same browser.

## Security note
The anon key is public by design. Anyone with a room code can read and change that room, which suits friends playing together. Dice and moves are checked in the browser. For strict fairness, move the roll and move rules into Supabase database functions (RPC).

## Not included yet
- Voice chat (needs WebRTC on top of Supabase Realtime).

Made by ❤️ Shubham Kumar Pandey
