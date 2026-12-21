# Vibe Karaoking

A Christmas and New Year sing-along. Press play on Wham! or choose another song. Click a lyric to jump to it. Sync moves the lyrics earlier or later and remembers the correction on this device for each video.

The player follows the original recording. There is no microphone, scoring, or vocal separation. Pasted links use the video title to search for timed lyrics. Use Lyrics to correct the artist or title. Different edits can drift, and some songs have no synced lyrics.

Change room switches between Christmas, Tokyo and Shower without restarting the song. The lyrics alternate between two fixed positions. Each word turns yellow at its cue. Enhanced LRC timestamps take priority. For ordinary line timestamps the app estimates word timing from spelling, so it can differ from the singer.

In Shower, drag across the misted edges to clear the glass. The camera stays fixed while singing. Devices without WebGL 2 display a still render of the same model.

## Local development

Run `pnpm install`, then `pnpm dev`. Use the printed localhost address. In local Chrome tests the numeric loopback address triggered YouTube error 150 on the music videos. If embedding fails, open the recording separately and start the lyric timer manually.

Run `node --test tests/*.mjs` with the Node version from .nvmrc and `pnpm build` for the production bundle. GitHub Actions publishes dist on pushes to main.

## Sources

The [YouTube IFrame API](https://developers.google.com/youtube/iframe_api_reference) plays [Wham!](https://www.youtube.com/watch?v=E8gmARGvPlI), [The Pogues](https://www.youtube.com/watch?v=j9jbdgZidu8), [John Lennon and Yoko Ono](https://www.youtube.com/watch?v=yN4Uu0OlmTg), [José Feliciano](https://www.youtube.com/watch?v=N8NcQzMQN_U) and [ABBA](https://www.youtube.com/watch?v=3Uo0JAUWijM). Timed lyrics come from [LRCLIB](https://lrclib.net/) at playback time. The typeface is [DM Sans](https://fontsource.org/fonts/dm-sans).

## How it was made

Built with Codex using GPT-6, TypeScript and Vite. Christmas and Tokyo use generated photographs. Shower uses [Three.js](https://threejs.org/) with procedural geometry, generated tile, stone and environment textures, and a separate shader for condensation. The scene loads only when selected. The player and lyrics are HTML elements placed inside the mirror bounds. Append `#shower`, `#christmas` or `#tokyo` to open a room directly. Tested with Playwright in Chrome. Token usage was unavailable.
