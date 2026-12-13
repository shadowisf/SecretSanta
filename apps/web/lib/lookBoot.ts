// Kept out of lib/look.ts on purpose: that module is client-only, and server components need the
// actual strings to inline.

const RESTORE =
  'try{var v=JSON.parse(localStorage.getItem("santa-look-vars")||"{}");for(var k in v)document.documentElement.style.setProperty(k,v[k])}catch(e){}';

/**
 * Runs in <head> before anything is drawn: re-applies the last look this browser showed, so a
 * refresh doesn't flash the default colors first. Skipped on participant and admin pages, which
 * get their group's current theme from the server instead (see components/ThemedPage).
 */
export const LOOK_BOOT_SCRIPT = `if(!/^\\/(s\\/|admin)/.test(location.pathname)){${RESTORE}}`;

/** The same, unconditionally: for a themed page whose theme couldn't be fetched. */
export const LOOK_RESTORE_SCRIPT = RESTORE;
