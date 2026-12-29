// Inline drawings keep all three playable files self-contained when offline.
const arrow='<path d="M37 9 10 24l27 15-6-15Z" fill="currentColor"/><path d="m23 10-17 10m17 18L6 28" stroke-width="2"/>';
const art={
  left:arrow,
  right:'<g transform="translate(48) scale(-1 1)">'+arrow+'</g>',
  jump:'<path d="M5 24 24 5l19 19-14-6v15H19V18Z" fill="currentColor"/><path d="M9 33Q24 47 39 33M15 42l-4 2m22-2 4 2"/>',
  dodge:'<path d="m12 11 14 13-14 13M25 11l14 13-14 13" stroke-width="5"/><path d="M4 20h8M1 26h14M5 32h5" stroke-width="2"/>',
  kick:'<g transform="rotate(-32 24 24)"><path d="M12 37C-2-2 50-2 36 37l-7-2C42 5 6 6 19 35Z" fill="currentColor"/><path d="M10 38h10m8 0h10"/><path stroke="#62421d" d="M11 23v1m26-1v1M16 13v.5m16-.5v.5"/></g><path d="m36 7 3-4m1 11 5-2m-5 8 4 2"/>',
  attack:'<g transform="rotate(40 24 24)"><path d="M24 21v21" stroke-width="5"/><path d="M19 41h10M17 25h14M15 19l-3-7 6-7 6-3 6 3 6 7-3 7-9 3Z" fill="currentColor"/><path stroke="#574328" stroke-width="2" d="m21 6-2 6 2 6m6-12 2 6-2 6"/></g>',
  power:'<path d="M26 3 10 27h13l-5 18 21-27H26l7-15Z" fill="currentColor"/><path d="m7 12 4 3M5 36l5-3m26 0 5 3m-9 3 1 4"/>',
  guard:'<path d="M24 4c5 4 12 6 18 7-2 17-5 25-18 33C11 36 8 28 6 11c6-1 13-3 18-7Z"/><path d="M24 11v26c7-5 10-12 11-21Z" fill="currentColor" stroke="none"/>',
  mount:'<path d="m10 41 6-11 7-6-1-4-7 6-10-2 3-6 10-9 1-7 5 6C38 6 45 17 42 32l-5-7 2 15H10Z" fill="currentColor"/><path stroke="#23413e" d="m17 15 1-.7M27 11q9 5 8 13l-4-4q2 8-3 15"/>',
  sound:'<path d="M5 19h8l10-9v28l-10-9H5Z" fill="currentColor"/><path class="waves" d="M30 16q8 8 0 16m6-22q14 14 0 28"/><path class="mute" d="m30 18 12 12m0-12L30 30"/>'
};
export function addIcons(page){
  return page.replace(/<button\b[^>]*>/g,tag=>{
    const action=tag.match(/data-(?:input|control)="(\w+)"/)?.[1] ||
      (/id="(?:heroSound|sound)"/.test(tag)?"sound":null);
    if(!action)return tag;
    if(!art[action])throw Error("Missing touch icon for "+action);
    return tag.replace("<button ",'<button data-action="'+action+'" ')+
      '<svg class="touchArt" aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="3">'+art[action]+'</svg>';
  });
}
