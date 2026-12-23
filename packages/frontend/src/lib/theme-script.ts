export const THEME_KEY = 'cd-theme';
/** Runs before first paint, inlined in <head>, so the page never flashes the wrong theme. */
export const THEME_SCRIPT = `(function(){var t='dark';try{t=localStorage.getItem('${THEME_KEY}')||t}catch(e){}if(t==='system')t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';document.documentElement.dataset.theme=t})()`;
