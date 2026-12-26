import { BUILTIN_SONGS } from './songs.js?v=a4165e6920a9b724de48b09867610e221d87ee41';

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
function jacket(s) {
  const index = BUILTIN_SONGS.findIndex(d=>d.id===s.id);
  const hash = Array.from(String(s.id)).reduce((a,b)=>(a*31+b.charCodeAt(0))>>>0,0);
  return sleeves[index<0 ? hash%4 : index];
}
function sticker(s){
  return `<svg aria-hidden="true" viewBox="0 0 100 98" fill="none" stroke="#40212b" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${jacket(s)[4]}</svg>`;
}

export { sticker };
