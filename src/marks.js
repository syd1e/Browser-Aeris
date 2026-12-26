const aerisMarks = {
 "youtube.com":'<rect x="10" y="17" width="46" height="32" fill="#ff0033" rx="9"/><path fill="white" d="M29 26v14l12-7z"/>',
 "discord.com":'<rect width="66" height="66" fill="#5865f2"/><path fill="white" d="M15 43Q14 31 21 21L29 18L30 21H36L37 18L45 21Q52 32 51 43L42 48L39 44L43 41Q33 46 23 41L27 44L24 48Z"/><g fill="#5865f2"><ellipse cx="26" cy="34" rx="3.5" ry="4.3"/><ellipse cx="40" cy="34" rx="3.5" ry="4.3"/></g>',
 "music.yandex.ru":'<rect width="66" height="66" fill="#111"/><path stroke="#ffcc00" stroke-width="4" d="M33 8v50M8 33h50M15 15l36 36m0-36L15 51M23 10l20 46M10 23l46 20M10 43l46-20M23 56l20-46"/><ellipse fill="#ffcc00" cx="33" cy="33" rx="13" ry="13"/>',
 "mail.google.com":'<path fill="#4285f4" d="M11 22h9v27h-6q-3 0-3-3z"/><path fill="#34a853" d="M55 22h-9v27h6q3 0 3-3z"/><path fill="#ea4335" d="M11 27v-6q1-6 7-3l15 11 15-11q6-3 7 3v6L33 41Z"/><path fill="#fbbc04" d="M46 20l2-2q6-3 7 3v6l-9 6z"/><path fill="#c5221f" d="M20 20l-2-2q-6-3-7 3v6l9 6z"/>',
 "pinterest.com":'<circle fill="#e60023" cx="33" cy="33" r="23"/><path fill="white" d="M25 55q-1-6 1-13l2-9c-6-15 11-13 6-2-6 16 11 10 9-3-2-14-27-8-20 8l-1 4c-9-3-8-22 11-23 23 0 18 34 1 27l-3-2q-1 8-6 13"/>',
 "kwork.ru":'<path fill="#182939" d="M16 16h10v14l12-14h12L35 32l16 18H38L26 35v15H16z"/><circle fill="#ffac27" cx="49" cy="17" r="5"/>'
};

// Recognise only the original bundled shortcuts.
const legacyLinks=[
  ["YouTube","https://www.youtube.com/","#f21d37","▶"],
  ["Discord","https://discord.com/app","#5865f2","D"],
  ["Музыка","https://music.yandex.ru/","#f89800","♫"],
  ["Gmail","https://mail.google.com/","#da4343","M"],
  ["Pinterest","https://www.pinterest.com/","#ca1235","P"],
  ["Kwork","https://kwork.ru/","#168555","K"]
];
