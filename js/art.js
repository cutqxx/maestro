const sleeves = [
  ['#ff8fab','#ff708c','#ffb560','#ffdf87',
  `<path d="M32 55Q57 27 55 10Q69 28 69 58" fill="none" stroke-width="4"/>
   <path fill="#8bcc79" d="M55 11C76 -4 93 15 98 19Q68 29 55 11Z"/><path d="M56 11l30 6"/>
   <path fill="#fa506b" d="M32 49C2 37 1 84 26 86C52 90 61 42 32 49Z"/>
   <path fill="#ff6078" d="M70 48C43 40 41 84 69 86C93 91 103 46 70 48Z"/>
   <path d="M19 63q0 -5 6 -7M58 62q1 -5 5 -6" stroke="#fff2df" stroke-width="5"/>
   <path d="M24 47q6 7 13 4M64 49q5 4 11 1" fill="none"/>`],
  ['#ffd467','#83cba8','#53abc6','#6979de',
  `<g transform="rotate(-15 50 52)">
    <path fill="#f78fa9" d="M8 22L87 18L95 26L93 75L15 79L7 72Z"/>
    <path fill="#fff7dc" d="M7 22L87 18L86 69L7 72Z"/>
    <path d="M23 23V71M39 22V71M55 21V69M71 20V69" fill="none" stroke-width="2"/>
    <path fill="#412030" d="M17 23h10v26h-9ZM34 22h9v27h-9ZM65 20h10l-1 26h-9Z"/>
    <path d="M87 69l6 6"/></g><path d="M7 11l7 6M21 4l2 9M85 89l-6 -8" fill="none"/>`],
  ['#8dd8ad','#ff905f','#ffbe4f','#ffe88d',
  `<path fill="#ffb237" d="M49 2L59 21L78 9L76 31L97 32L81 48L97 63L75 64L78 86L58 75L48 95L39 75L19 87L22 65L2 63L17 48L2 32L23 31L20 10L39 21Z"/>
   <circle cx="49" cy="48" r="27" fill="#ffe66b"/><path d="M31 46Q32 33 44 31" stroke="#fff9cf" stroke-width="5" fill="none"/>
   <path d="M58 37v19c-16-4-15 11-5 9q8-2 8-9V42l9 3-3-6Z" fill="#42212a" stroke-width="1.8"/>`],
  ['#b5a1f8','#ee739f','#ffacd1','#ffdbac',
  `<g transform="rotate(13 50 50)"><path fill="#ffb0bf" d="M7 26L94 24L92 81L8 79Z"/>
   <path d="M8 78L49 40L92 81Z" fill="#ffdace"/><path d="M8 26L48 60L94 24Z" fill="#ffe4de"/>
   <path fill="#ff5577" d="M48 47C34 28 13 51 48 69C87 44 57 31 48 47Z"/></g>
   <path d="M15 6l6 8M31 3v8M85 9l-5 9" fill="none"/>`]
];
// Keep the original illustrations for personal imports, independent of library order.
const covers = {
  'bad-habit': sleeves[0][4],
  'jingle-bells': `<g transform="rotate(14 50 50)">
    <circle cx="50" cy="15" r="9" fill="#ffce44"/><circle cx="50" cy="15" r="3" fill="#fff0b8"/>
    <circle cx="50" cy="78" r="12" fill="#f18b36"/>
    <path d="M14 69Q24 63 25 45C27 9 73 9 75 45Q76 62 86 69Z" fill="#ffcf46"/>
    <rect x="10" y="67" width="80" height="12" rx="6" fill="#ffab38"/>
    <path d="M35 46Q35 36 44 32" stroke="#fff6d0" stroke-width="6"/>
    <path d="M14 31L6 24M27 19L23 10M84 33L93 27"/></g>`,
  'we-wish-you-a-merry-christmas': `<path fill="#5cbfa1" d="M48 64Q46 42 25 43Q27 28 8 15Q29 19 37 8Q43 26 60 23Q51 39 48 64Z"/>
    <path fill="#91d079" d="M43 59Q65 59 67 40Q80 44 93 29Q86 46 95 58Q77 61 78 78Q59 66 43 59Z"/>
    <path d="M48 58L30 25M54 58L79 48"/>
    <circle cx="34" cy="55" r="14" fill="#ff6279"/><circle cx="53" cy="70" r="14" fill="#f94166"/>
    <circle cx="25" cy="78" r="14" fill="#f54f57"/><path d="M29 51l2-2M47 67l2-2M19 75l2-2" stroke="#fff4dd" stroke-width="5"/>`,
  'brass-fanfare': `<g transform="rotate(-22 50 50)">
    <path fill="#ffbc48" fill-rule="evenodd" d="M31 44H59A16 16 0 0 1 59 76H31A16 16 0 0 1 31 44M31 54A6 6 0 0 0 31 66H59A6 6 0 0 0 59 54Z"/>
    <path fill="#ffda58" d="M7 43H54Q72 43 85 25V71Q72 53 54 53H7Z"/>
    <rect x="82" y="21" width="9" height="54" rx="4" fill="#ff9741"/>
    <path d="M9 39v18M31 38v19M42 38v19M53 38v19M28 37h6M39 37h6M50 37h6" stroke-width="4"/>
    <path d="M63 32l2-10M71 34l7-8"/></g>`,
  'ode-to-joy-op125': sleeves[2][4]
};

function sticker(s) {
  const hash = Array.from(String(s.id)).reduce((a,b)=>(a*31+b.charCodeAt(0))>>>0,0);
  const art = (s.builtin && covers[s.id]) || sleeves[hash % sleeves.length][4];
  return `<svg aria-hidden="true" viewBox="0 0 100 98" fill="none" stroke="#40212b" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${art}</svg>`;
}

export { sticker };
