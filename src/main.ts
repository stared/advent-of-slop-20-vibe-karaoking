import '@fontsource-variable/dm-sans'
import './style.css'
import { Lyrics } from './lyrics'
import { songs, lookup, videoId, type Song, type parseLrc } from './songs'

const el = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!
const button = (text: string, action: () => void) => {
  const b = document.createElement('button')
  b.textContent = text
  b.onclick = action
  return b
}
const picker = el<HTMLDialogElement>('#picker')
const search = el<HTMLDialogElement>('#search')
const band = el<HTMLInputElement>('#band')
const track = el<HTMLInputElement>('#track')
const link = el<HTMLInputElement>('#url input')
const lines = el('#lines')
const cue = el('#cue')
const timing = el('#timing')
const timeline = el<HTMLInputElement>('#timeline')

interface Player {
  getCurrentTime(): number
  getDuration(): number
  getVideoData(): { title?: string; author?: string }
  getPlayerState(): number
  seekTo(time: number, allowSeekAhead: boolean): void
  playVideo(): void
  destroy(): void
}
declare global {
  interface Window {
    YT?: { Player: new (id: string, options: object) => Player }
    onYouTubeIframeAPIReady: () => void
  }
}

let song = songs[0]!
let player: Player | undefined
let ready = false
let rows: ReturnType<typeof parseLrc> = []
let revision = 0
let generation = 0
let delay = 0
let manual = false
let position = 0
let started: number | undefined
const lyricsView = new Lyrics(lines, (t) => seek(t + delay))
const again = el('#again')
again.onclick = () => seek(0)
let timeout: number

function title() {
  el('h1').textContent = song.title
  el('#artist').textContent = song.artist
  document.title = song.title + ' · Vibe Karaoking'
}

function changeDelay(value: number) {
  delay = Math.round(value * 10) / 10
  timing.textContent = 'Sync' + (delay ? '  ·  ' + (delay > 0 ? '+' : '') + delay.toFixed(1) + 's' : '')
  try {
    localStorage.setItem('delay:' + song.id, String(delay))
  } catch {
    /* Private browsing */
  }
  render()
}

async function lyrics() {
  const request = ++revision
  rows = []
  again.hidden = true
  cue.textContent = ''
  lines.textContent = 'Finding lyrics…'
  try {
    const result = await lookup(song, ready ? player!.getDuration() : 0)
    if (request !== revision) return
    rows = result
    if (!rows.some((r) => r.text)) {
      rows = []
      lines.textContent = 'No timed lyrics found. Try another artist or title.'
      return
    }
    lyricsView.load(rows)
    timeline.max = String(Math.ceil(rows.at(-1)!.time + 20))
    render()
  } catch {
    if (request === revision) lines.replaceChildren('Couldn’t load lyrics. ', button('Try again', lyrics))
  }
}

function time() {
  if (!manual) return ready ? player!.getCurrentTime() || 0 : 0
  return position + (started === undefined ? 0 : (performance.now() - started) / 1000)
}

function seek(seconds: number) {
  if (manual) {
    position = Math.max(0, seconds)
    started = performance.now()
  } else if (ready) {
    player!.seekTo(Math.max(0, seconds), true)
    player!.playVideo()
  }
  render()
}

function render() {
  const now = time()
  if (manual) {
    if (now >= Number(timeline.max)) {
      started = undefined
      position = Number(timeline.max)
    }
    timeline.value = String(now)
    el('#timer').textContent = started === undefined ? 'Start lyrics' : 'Pause lyrics'
    el('#elapsed').textContent = Math.floor(now / 60) + ':' + String(Math.floor(now % 60)).padStart(2, '0')
  }
  if (!rows.length) return
  const t = now - delay
  const index = rows.findLastIndex((r) => r.time <= t)
  const next = rows.findIndex((r, i) => i > index && r.text)
  const current = rows[index]
  const waiting =
    !current?.text || (t - current.time > 6 && (next < 0 || rows[next]!.time - current.time > 10))
  const ended = ready && player!.getPlayerState() === 0
  const first = ended ? -1 : waiting ? next : index

  const countdown = first < 0 ? 0 : Math.ceil(rows[first]!.time - t)
  const label = first < 0 ? 'Outro' : waiting ? 'Sing in ' + countdown + 's' : ''
  if (cue.textContent !== label) cue.textContent = label

  if (again.hidden !== first >= 0) again.hidden = first >= 0
  lyricsView.draw(t, rows[first], waiting, manual || ready)
}
// Word changes are discrete. Read the media clock directly so seeks and pauses
// need no independent animation clock.
setInterval(render, 50)

function fallback() {
  clearTimeout(timeout)
  ready = false
  manual = true
  const old = player
  player = undefined
  old?.destroy()
  el('#screen').hidden = true
  el('#fallback').hidden = false
  el('#reason').textContent = 'YouTube couldn’t play this video here.'
  render()
}

function embed() {
  const version = ++generation
  clearTimeout(timeout)
  ready = manual = false
  player?.destroy()
  player = undefined
  position = 0
  started = undefined
  el('#fallback').hidden = true
  render()
  el('#screen').hidden = false
  el('#screen').innerHTML = '<div id="player"></div>'
  el<HTMLAnchorElement>('#external').href = 'https://www.youtube.com/watch?v=' + song.id
  timeout = window.setTimeout(fallback, 15000)
  const active = () => version === generation && !manual
  const setup = () => {
    if (!active()) return
    player = new window.YT!.Player('player', {
      videoId: song.id,
      playerVars: { playsinline: 1, origin: location.origin },
      events: {
        onReady() {
          if (!active()) return
          clearTimeout(timeout)
          ready = true
          if (!song.artist) {
            const meta = player!.getVideoData()
            const clean = (meta.title || '')
              .replace(/\s*[(\[](official|lyrics?|audio|video|hd|4k|remaster).*$/i, '')
              .trim()
            const parts = clean.split(/\s+[-–—]\s+/)
            song.artist =
              parts.length > 1 ? parts.shift()! : (meta.author || '').replace(/ - Topic$|VEVO$/i, '')
            song.title = parts.join(' - ') || 'YouTube video'
            title()
            if (clean) lyrics()
          }
          render()
        },
        onError() {
          if (active()) fallback()
        },
        onStateChange() {
          if (active() && ready) render()
        },
      },
    })
  }
  if (window.YT?.Player) setup()
  else {
    window.onYouTubeIframeAPIReady = setup
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    script.onerror = () => {
      if (active()) fallback()
    }
    document.head.append(script)
  }
}

function select(id: string) {
  picker.close()
  song = { ...(songs.find((s) => s.id === id) || { id, title: 'YouTube video', artist: '' }) }
  revision++
  rows = []
  again.hidden = true
  cue.textContent = ''
  lines.textContent = 'Use Lyrics to enter the song and artist.'
  title()
  embed()
  el('#adjust').hidden = true
  timing.setAttribute('aria-expanded', 'false')
  let saved = 0
  try {
    saved = Number(localStorage.getItem('delay:' + id)) || 0
  } catch {
    /* Private browsing */
  }
  changeDelay(saved)
  if (song.track) lyrics()
  for (const item of el('#playlist').children) item.classList.toggle('selected', item.id === 'song-' + id)
}

for (const s of songs) {
  const item = button(s.title, () => select(s.id))
  item.id = 'song-' + s.id
  const artist = document.createElement('small')
  artist.textContent = s.artist
  item.append(artist)
  el('#playlist').append(item)
}
el('#choose').onclick = () => {
  link.value = ''
  el('#picker p').textContent = ''
  picker.showModal()
}
el('#url').onsubmit = (e) => {
  e.preventDefault()
  const id = videoId(link.value.trim())
  if (id) select(id)
  else el('#picker p').textContent = 'Paste a YouTube video link, including the video ID.'
}
el('#match').onclick = () => {
  band.value = song.artist
  track.value = song.title === 'YouTube video' ? '' : song.title
  search.showModal()
}
el('#query').onsubmit = (e) => {
  e.preventDefault()
  song = { id: song.id, artist: band.value.trim(), title: track.value.trim() }
  search.close()
  title()
  lyrics()
}
const booths = el<HTMLDialogElement>('#booths')
el('#rooms').onclick = () => booths.showModal()
const choices = booths.querySelectorAll<HTMLButtonElement>('button[data-room]')
let bath: Promise<() => void> | undefined
function room(id: string) {
  document.body.dataset.room = id
  if (id === 'shower') {
    bath ??= import('./bathroom')
      .then((module) => module.bathroom(el('main')))
      .catch((err) => {
        console.warn('Using the still shower scene', err)
        return () => {}
      })
    bath.then((render) => render())
  }
  el(id === 'shower' ? '#stage' : '#record').append(cue)
  for (const choice of choices) choice.setAttribute('aria-pressed', String(choice.dataset.room === id))
  booths.close()
  try {
    localStorage.setItem('karaoke-room', id)
  } catch {}
}
for (const choice of choices)
  choice.onclick = () => {
    const id = choice.dataset.room!
    history.replaceState(null, '', '#' + id)
    room(id)
  }
let remembered = 'christmas'
try {
  remembered = localStorage.getItem('karaoke-room') || remembered
} catch {}
function openRoom() {
  const requested = location.hash.slice(1)
  room([...choices].some((choice) => choice.dataset.room === requested) ? requested : remembered)
}
openRoom()
window.addEventListener('hashchange', openRoom)
for (const dialog of [picker, search, booths]) {
  dialog.querySelector('button')!.onclick = () => dialog.close()
  dialog.onclick = (e) => {
    if (e.target === dialog) dialog.close()
  }
}
timing.onclick = () => {
  const panel = el('#adjust')
  panel.hidden = !panel.hidden
  timing.setAttribute('aria-expanded', String(!panel.hidden))
  if (!panel.hidden) panel.scrollIntoView({ block: 'nearest' })
}
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-by]'))
  b.onclick = () => changeDelay(delay + Number(b.dataset.by))
el('#reset').onclick = () => changeDelay(0)
el('#retry').onclick = embed
el('#timer').onclick = () => {
  position = time() >= Number(timeline.max) ? 0 : time()
  started = started === undefined ? performance.now() : undefined
  render()
}
timeline.oninput = () => {
  position = Number(timeline.value)
  if (started !== undefined) started = performance.now()
  render()
}
el('#expand').hidden = !document.fullscreenEnabled
el('#expand').onclick = () => {
  if (document.fullscreenElement) void document.exitFullscreen()
  else void document.documentElement.requestFullscreen()
}
document.onfullscreenchange = () => {
  const label = document.fullscreenElement ? 'Exit full screen' : 'Full screen'
  el('#expand').title = label
  el('#expand').setAttribute('aria-label', label)
}
select(songs[0]!.id)
