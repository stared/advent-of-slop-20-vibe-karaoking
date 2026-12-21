// A repeatable night sky and layers of firs, drawn once at page load.
let seed = 1984
function random() {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}
const repeat = (count: number, draw: (i: number) => string) =>
  Array.from({ length: count }, (_, i) => draw(i)).join('')
const stars = repeat(185, (i) => {
  const x = random() * 1440,
    y = random() * 810
  if (y > 115 && y < 650 && x > 65 && x < 1375) return ''
  return i % 12
    ? `<circle cx="${x}" cy="${y}" r="${random() * 1.7 + 0.3}" opacity="${0.15 + random() * 0.55}"/>`
    : `<path transform="translate(${x} ${y}) scale(${random() + 0.5})" d="M0 -7Q.5 0 5 0Q0 .5 0 7Q-.5 0 -5 0Q0 -.5 0 -7" fill="#ffda91"/>`
})
function tree(x: number, y: number, h: number) {
  return `<use href="#fir" transform="translate(${x} ${y}) scale(${h / 100})"/>`
}
function woods(y: number, color: string, height: number, count: number) {
  const slope = (x: number) => y + 32 * Math.sin(x / 210 - 1) + 23 * Math.cos(x / 130)
  return `<g fill="${color}">${repeat(count, (i) => {
    const x = (i * 1440) / count
    return tree(x, slope(x) + 4, height * (0.25 + random() * 0.8))
  })}<path d="M0 310 ${repeat(145, (i) => 'L' + i * 10 + ' ' + slope(i * 10))} V310Z"/></g>`
}
document.querySelector('#landscape')!.innerHTML = `
<svg width="100%" height="100%" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" fill="#fff">${stars}</svg>
<svg id="valley" preserveAspectRatio="none" viewBox="0 0 1440 300" xmlns="http://www.w3.org/2000/svg">
<defs>
<path id="fir" d="M0 -100L-9 -74L-5 -76L-14 -59L-8 -61L-19 -41L-12 -44L-24 -22L-16 -25L-29 -6L-3 -10V0H3V-10L26 -6L15 -25L22 -23L11 -45L18 -41L8 -62L14 -59L5 -77L9 -74Z"/>
<radialGradient id="light"><stop stop-color="#ffbf64" stop-opacity=".7"/><stop offset="1" stop-color="#ffac46" stop-opacity="0"/></radialGradient>
</defs>
<path fill="#486698" d="M0 42L146 102L274 45L402 125L528 106L670 167L833 113L946 122L1136 31L1210 65L1292 25L1440 109V300H0Z"/>
<path fill="#91abce" d="M151 100L274 45L345 89L286 69L293 83L257 63L216 91L222 78ZM975 108L1136 31L1210 65L1130 48L1099 78L1102 63ZM1210 65L1292 25L1380 75L1293 41L1300 51L1271 44Z"/>
${woods(176, '#254474', 66, 200)}
<path fill="#7696bf" d="M0 182Q372 117 720 222Q1110 120 1440 173V300H0Z"/>
${woods(235, '#142d53', 86, 135)}
<path fill="#b9ccea" d="M0 151Q200 165 447 226T980 215T1440 172V300H0Z"/>
<g transform="translate(1110 130)">
<path fill="#242944" d="M0 65V20L45 -13L87 20V65Z"/><path fill="#171f39" d="M87 65V20H161V65Z"/>
<path fill="#ffb951" d="M15 34h17v18H15ZM56 34h17v18H56ZM101 34h15v18h-15ZM134 34h15v18h-15ZM39 9h12v12H39Z"/>
<path stroke="#633941" stroke-width="2" d="M23 34v18M64 34v18M108 34v18M142 34v18M14 43h60M100 43h50"/>
<path fill="#713747" d="M45 -15H124L174 24H85Z"/><path fill="#dbe7fd" d="M-14 22L40 -23H125L177 18H86L45 -8L-10 30Z"/>
<path fill="#372f4d" d="M96 -10V-38H109V-5Z"/><path stroke="white" stroke-width="4" d="M94 -38h17"/>
${repeat(5, (i) => `<circle cx="${[23, 64, 108, 142, 45][i]}" cy="${i === 4 ? 15 : 43}" r="29" fill="url(#light)"/>`)}
${repeat(12, (i) => `<circle cx="${89 + 7 * i}" cy="22" r="1.7" fill="#ffdd81"/>`)}
</g>
<path fill="#8faed6" d="M0 206Q297 174 700 275Q1020 152 1440 194V300H0Z"/>
<path fill="#dce8f8" d="M0 254Q285 192 630 276Q1075 175 1440 238V300H0Z"/>
<g fill="#102749">${tree(1040, 218, 120)}${tree(1082, 212, 83)}${tree(1294, 212, 133)}${tree(303, 239, 125)}${tree(348, 247, 81)}</g>
<g fill="#0b1c38">${tree(0, 304, 302)}${tree(84, 281, 220)}${tree(157, 274, 167)}${tree(215, 298, 114)}${tree(1417, 301, 283)}${tree(1337, 313, 190)}
<path d="M0 236Q235 241 496 300H0ZM1440 224Q1260 230 1050 300H1440Z"/></g>
</svg>`
