// Kept out of lib/look.ts on purpose: that module is client-only, and the root layout (a server
// component) needs the actual string to inline in <head>.

/**
 * Runs in <head> before anything is drawn: re-applies the last look this browser showed (its CSS
 * variables, saved by applyLook), so a refresh doesn't flash the default colors first.
 */
export const LOOK_BOOT_SCRIPT =
  'try{var v=JSON.parse(localStorage.getItem("santa-look-vars")||"{}");for(var k in v)document.documentElement.style.setProperty(k,v[k])}catch(e){}';
