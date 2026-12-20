// パネル用の挿絵。中央のモチーフは横長の帯と正方形のサムネイルで共用する。
const motifs = {
  pin: ['#18616d', `
    <path d="M-56 36l9-51 30-10 34 10 30-10 9 51-36 11-36-11z" fill="url(#glass)"/>
    <path d="M-17-25l1 51m33-41 3 52M-50 7l23-9 23 12 32-2 21-16" opacity=".65"/>
    <path d="M-39 19Q-32 7-11 18T35 14" stroke-dasharray="3 5"/>
    <path d="M0 19C-9 7-23-6-23-22a23 23 0 1146 0C23-6 9 7 0 19Z" fill="url(#gold)"/>
    <circle cy="-22" r="9" fill="#11283a"/>`],
  search: ['#344f87', `
    <g transform="rotate(-10)"><rect x="-46" y="-28" width="74" height="58" rx="5" fill="url(#glass)"/>
    <path d="M-36-16h48M-36-5H3M-36 6H8M-36 17h22" opacity=".7"/></g>
    <path d="M23 7l29 28-7 7-29-29z" fill="url(#gold)"/>
    <circle cx="5" cy="-10" r="30" fill="url(#glass)" stroke-width="4"/>
    <circle cx="5" cy="-10" r="25" opacity=".5"/>
    <path d="M-10 2V-9h7V2m3 0v-23h8V2m4 0v-14h7V2m-34 0h39"/>`],
  bookmark: ['#73404c', `
    <g transform="rotate(12)"><rect x="-34" y="-42" width="70" height="86" rx="6" fill="#172237"/>
    <path d="M-27 32H36v10h-63a5 5 0 010-10" fill="url(#gold)"/>
    <path d="M-34 36v-70q0-8 8-8h62v74h-62q-8 0-8 4Z" fill="url(#glass)"/>
    <path d="M-23-41v72M-13-15H0M-13-7H0M-13 1h28" opacity=".7"/>
    <path d="M6-43h18v34l-9-8-9 8z" fill="url(#gold)"/></g>`],
  clock: ['#185561', `
    <path d="M-45 29Q-63-5-39-30M-49-32l11 1-1 11M45-29Q63 5 39 30M49 32l-11-1 1-11"/>
    <circle r="42" fill="url(#glass)" stroke-width="3"/><circle r="36" opacity=".6"/>
    ${Array.from({length:12}, (_,i)=>`<path transform="rotate(${i*30})" d="M0-31v4"/>`).join('')}
    <path d="M-17-11L0 0l13-22" stroke-width="3"/><circle r="4" fill="url(#gold)"/>`],
  folders: ['#514570', `
    <path d="M-48 31v-57q0-6 6-6h29l10 10h39q5 0 5 6v47z" fill="url(#glass)"/>
    <g transform="rotate(8)"><rect x="-27" y="-39" width="58" height="52" rx="3" fill="#243351"/>
    <path d="M-17-28h37M-17-20H8"/></g>
    <path d="M-48 34l9-41q1-4 6-4h81q6 0 5 5l-9 40z" fill="url(#glass)"/>
    <path d="M-31 1h23v6h-24Z" fill="url(#gold)"/>`],
  shield: ['#245867', `
    <path d="M0-46Q13-34 37-31v26Q36 27 0 46Q-36 27-37-5v-26Q-13-34 0-46Z" fill="url(#glass)"/>
    <path d="M0-38Q12-28 30-25v20Q29 22 0 38Q-29 22-30-5v-20Q-12-28 0-38Z" opacity=".6"/>
    <rect x="-15" y="-6" width="30" height="24" rx="4" fill="url(#gold)"/>
    <path d="M-9-6v-7a9 9 0 1118 0v7" stroke-width="3"/><path d="M0 3v6" stroke="#432e21" stroke-width="4"/>`],
  book: ['#604631', `
    <path d="M0-18Q-21-33-52-26v56Q-22 23 0 37Q22 23 52 30v-56Q21-33 0-18Z" fill="#14263b"/>
    <path d="M0-21Q-20-38-45-34v56Q-22 19 0 35Q22 19 45 22v-56Q20-38 0-21Z" fill="url(#glass)"/>
    <path d="M0-21v56M-36-21q14 0 27 9m-27 2q14 0 27 9m-27 2q14 0 27 9M9-12q13-9 27-9M9-1q13-9 27-9M9 10q13-9 27-9"/>`],
  help: ['#435080', `
    <path d="M4 20v-23q0-9 9-9h31q8 0 8 9v22q0 8-8 8h-3v12L25 27H13q-9 0-9-7Z" fill="#212e4e"/>
    <path d="M-50-24q0-10 10-10h50q10 0 10 10V6q0 10-10 10h-23l-20 15V16h-7q-10 0-10-10Z" fill="url(#glass)"/>
    <path d="M-23-16c0-11 17-11 17-1 0 7-9 6-9 13m0 8v1" stroke-width="4"/>`],
};

export function panelArt() {
  return Object.entries(motifs).map(([key, [tone, drawing]]) => [`panel-${key}.svg`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="560" height="144" viewBox="-280 -72 560 144">
    <defs>
      <radialGradient id="sky" r="65%"><stop stop-color="${tone}"/><stop offset="1" stop-color="#0a111e"/></radialGradient>
      <linearGradient id="glass" x2="1" y2="1"><stop stop-color="${tone}"/><stop offset=".65" stop-color="#142337"/><stop offset="1" stop-color="#09121e"/></linearGradient>
      <linearGradient id="gold" x2=".4" y2="1"><stop stop-color="#fff0bf"/><stop offset="1" stop-color="#c28a4f"/></linearGradient>
      <path id="star" d="M0-6Q0 0 5 0Q0 0 0 6Q0 0-5 0Q0 0 0-6" fill="#ffdea4"/>
    </defs>
    <path fill="url(#sky)" d="M-280-72h560V72h-560z"/>
    <g fill="none" stroke="#ffdba0" stroke-linecap="round" stroke-linejoin="round">
      <g opacity=".24"><circle r="60"/><circle r="66" stroke-dasharray="1 6"/>
      <ellipse rx="177" ry="42" transform="rotate(-13)" stroke-dasharray="3 6"/>
      ${Array.from({length:9},(_,i)=>`<path d="M-290 ${-32+i*8} C-155 ${-45+i*11} -145 ${90+i*3} 0 76 S181 ${-52+i*8} 290 ${-19+i*9}"/>`).join('')}</g>
      <use href="#star" x="-83" y="-24"/><use href="#star" x="91" y="16"/>
      <path d="M-138 8h.1M126-24h.1M-95 32h.1M77-35h.1M149 5h.1" stroke-width="3"/>
      <g stroke-width="1.8">${drawing}</g>
    </g></svg>`]);
}
