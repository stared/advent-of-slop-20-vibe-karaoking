export type Song = { id: string; artist: string; title: string; track?: number }
export const songs: Song[] = [
  { id: 'E8gmARGvPlI', artist: 'Wham!', title: 'Last Christmas', track: 7967778 },
  { id: 'j9jbdgZidu8', artist: 'The Pogues', title: 'Fairytale of New York', track: 9291834 },
  { id: 'yN4Uu0OlmTg', artist: 'John Lennon & Yoko Ono', title: 'Happy Xmas (War Is Over)', track: 7289619 },
  { id: 'N8NcQzMQN_U', artist: 'José Feliciano', title: 'Feliz Navidad', track: 7839295 },
  { id: '3Uo0JAUWijM', artist: 'ABBA', title: 'Happy New Year', track: 8157934 },
]

export function videoId(link: string) {
  try {
    const url = new URL(link.includes('://') ? link : 'https://' + link)
    const host = url.hostname.replace(/^(www|music|m)\./, '')
    const [, route, video] = url.pathname.split('/')
    const id =
      host === 'youtu.be'
        ? route
        : host === 'youtube.com'
          ? route === 'watch'
            ? url.searchParams.get('v')
            : ['shorts', 'embed', 'live'].includes(route!)
              ? video
              : null
          : null
    if (id && /^[\w-]{11}$/.test(id)) return id
  } catch {
    /* Invalid link */
  }
}

export function parseLrc(lrc: string) {
  return lrc
    .split(/\r?\n/)
    .flatMap((line) => {
      const stamp = /\[(\d+):(\d+(?:\.\d+)?)\]/g
      const source = line.replace(stamp, '').trim()
      const inline = /<(\d+):(\d+(?:\.\d+)?)>/g
      const text = source.replace(inline, '').trim()
      const times = Array.from(source.matchAll(inline), (m) => Number(m[1]) * 60 + Number(m[2]))
      const marks = times.length && times.length === text.split(/\s+/).length ? times : undefined
      return Array.from(line.matchAll(stamp), (m) => ({
        time: Number(m[1]) * 60 + Number(m[2]),
        text,
        ...(marks ? { marks } : {}),
      }))
    })
    .sort((a, b) => a.time - b.time)
}

export async function lookup(song: Song, duration: number) {
  const path = song.track
    ? 'get/' + song.track
    : 'search?' +
      new URLSearchParams({
        track_name: song.title,
        artist_name: song.artist,
      })
  const response = await fetch('https://lrclib.net/api/' + path, { signal: AbortSignal.timeout(10000) })
  if (!response.ok) throw Error()
  const data = await response.json()
  type Match = { syncedLyrics: string; duration: number }
  const matches: Match[] = song.track ? [data] : data
  const difference = (m: Match) => Math.abs(m.duration - duration)
  const match = matches.filter((m) => m.syncedLyrics).sort((a, b) => difference(a) - difference(b))[0]
  return parseLrc(match?.syncedLyrics ?? '')
}
