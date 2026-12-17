# Ludo Adda — Private Friends Edition

Royal Desi themed React + Vite starter for private invite-link rooms.

## What is included now
- Royal Desi responsive home screen
- Room mode selection: 2 players, 3 players, 4 players, Team 2v2
- Guest name entry (no account/signup)
- Private room creation and room-code invite URL
- Join room using invite link or code
- Live lobby player list and ready state using Supabase Realtime
- Host-only Start Game button in the UI

## Important status
This is the **first build foundation**, not the finished Ludo game yet. The game screen is a placeholder. Full Ludo rules, server-authoritative dice/moves, team rules, chat, reconnect recovery, and production-grade room security still need to be implemented before real use.

## 1. Create Supabase project
1. Create a project at https://supabase.com/
2. Open SQL Editor.
3. Run `supabase/schema.sql`.
4. In Project Settings > API, copy Project URL and anon/public key.

## 2. Configure locally
1. Install Node.js on a computer, or use a browser-based development environment.
2. Copy `.env.example` to `.env`.
3. Fill in:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Install and run:
   ```bash
   npm install
   npm run dev
   ```

## 3. Deploy to Vercel
1. Upload this project to a GitHub repository.
2. Import the repository in Vercel.
3. Add the two environment variables from `.env`.
4. Deploy.

## Security note
The included SQL policies are deliberately permissive for a first UI/lobby prototype. They are **not suitable for an exposed production service**: anyone with the public anon key can potentially read or alter room/player rows. Before sharing the site widely, replace them with secure membership-based RPC policies and server-side validation. Invite URLs should use high-entropy tokens rather than short room codes alone.

## Planned next build
- Full playable 2/3/4-player and 2v2 board
- Server-controlled dice and legal move validation
- Live chat and emoji reactions
- Reconnect and rematch
- Room cleanup and host transfer
- Proper private-room security
