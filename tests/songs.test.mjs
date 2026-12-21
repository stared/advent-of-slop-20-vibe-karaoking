import test from 'node:test'
import assert from 'node:assert/strict'
import { videoId, parseLrc, songs } from '../src/songs.ts'

test('Wham! opens first, and radio links pick the requested video', () => {
  assert.equal(songs[0].id, 'E8gmARGvPlI')
  const id = 'j9jbdgZidu8'
  for (const link of [
    'https://www.youtube.com/watch?v=j9jbdgZidu8&list=RDj9jbdgZidu8&start_radio=1',
    'youtu.be/j9jbdgZidu8?t=22',
    'https://music.youtube.com/watch?v=j9jbdgZidu8',
    'https://m.youtube.com/shorts/j9jbdgZidu8',
  ])
    assert.equal(videoId(link), id)
})

test('bad links are rejected', () => {
  for (const link of [
    '',
    'not a link',
    'https://youtube.com/watch?v=x',
    'https://example.com/watch?v=j9jbdgZidu8',
  ]) {
    assert.equal(videoId(link), undefined)
  }
})

test('LRC parsing handles repeats, unordered lines and instrumental gaps', () => {
  assert.deepEqual(parseLrc('[ar:artist]\r\n[00:02.03][01:05.2] Repeat\r\n[00:07]\n[00:01.00]Start'), [
    { time: 1, text: 'Start' },
    { time: 2.03, text: 'Repeat' },
    { time: 7, text: '' },
    { time: 65.2, text: 'Repeat' },
  ])
})

test('enhanced LRC keeps per-word timing and removes embedded time codes', () => {
  assert.deepEqual(parseLrc('[01:12.20]<01:12.20>two <01:12.81>words'), [
    { time: 72.2, text: 'two words', marks: [72.2, 72.81] },
  ])
})
