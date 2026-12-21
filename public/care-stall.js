import { html } from './ui.js';

// Artwork shares the 460 × 310 coordinate system of the two horse models.
export function stall(uid) {
  return html`<defs>
 <linearGradient id="${uid}-sun" x2="0" y2="1"><stop stop-color="#83afb0"/><stop offset="1" stop-color="#ffe1a6"/></linearGradient>
 <linearGradient id="${uid}-wood" x2="0" y2="1"><stop stop-color="#452c21"/><stop offset=".64" stop-color="#986241"/><stop offset="1" stop-color="#513123"/></linearGradient>
 <linearGradient id="${uid}-floor" x2="0" y2="1"><stop stop-color="#855735"/><stop offset="1" stop-color="#cf9855"/></linearGradient>
 <pattern id="${uid}-straw" width="68" height="20" patternUnits="userSpaceOnUse"><path stroke="#f3c674" stroke-width="1.4" d="M6 8l14 4m5 3 19-6m5 2 12 2M31 2l14 1"/><path stroke="#6c4024" d="M15 18l15-1m10-3 14 3M4 2l15 4"/></pattern>
 </defs>
 <rect width="460" height="310" fill="url(#${uid}-wood)"/>
 <path stroke="#3d241b" stroke-width="2" opacity=".46" d="M0 36H460M0 69H460M0 102H460M0 135H460M0 168H460M0 201H460M0 234H460"/>
 <path d="M22 0V245M438 0V245M0 210H460M16 0H444" stroke="#38251f" stroke-width="21"/>
 <path d="M27 0V245M432 0V245M0 204H460" stroke="#ae7645" stroke-width="3"/>
 <rect x="184" y="17" width="214" height="103" rx="3" fill="url(#${uid}-sun)" stroke="#39231a" stroke-width="10"/>
 <circle cx="332" cy="57" r="22" fill="#fff3c9"/>
 <path fill="#68887b" d="M184 95Q210 62 256 83T333 79T398 73V120H184Z"/>
 <path fill="#486448" d="M184 85Q236 109 285 96T398 98V120H184Z"/>
 <path d="M290 17V120M184 68H398M174 120H408" stroke="#523224" stroke-width="8"/>
 <path d="M185 122H398L278 246H37Z" fill="#ffdb84" opacity=".14"/>
 <path d="M0 236H460V310H0Z" fill="url(#${uid}-floor)"/>
 <path d="M0 236H460V310H0Z" fill="url(#${uid}-straw)" opacity=".7"/>
 <ellipse cx="235" cy="273" rx="149" ry="13" fill="#351a16" opacity=".43"/>
 <path stroke="#41251d" stroke-width="5" fill="none" d="M52 48v39q0 17 12 9"/>
 <g stroke="#cd914d" stroke-width="3" fill="none"><ellipse cx="55" cy="106" rx="14" ry="30"/><ellipse cx="57" cy="106" rx="11" ry="31"/><path d="M50 79q17 2 12 13t-4 56"/></g>`;
}
