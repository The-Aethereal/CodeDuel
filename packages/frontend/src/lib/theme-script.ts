import { DEFAULT_THEME, SYSTEM_THEMES, THEMES } from './themes';

export const THEME_KEY = 'cd-theme';

const boot = Object.fromEntries(Object.entries(THEMES).map(([id, t]) => [id, [t.chrome, ...t.fonts]]));
/**
 * Runs before first paint, inlined in <head>, so the page never flashes the wrong theme. It mirrors
 * `parseThemeChoice` and `resolveTheme`, and starts loading the theme's own two typefaces.
 */
export const THEME_SCRIPT = `(function(){var T=${JSON.stringify(boot)},S=${JSON.stringify(SYSTEM_THEMES)},d=document,t=null;try{t=localStorage.getItem('${THEME_KEY}')}catch(e){}if(t==='system')t=matchMedia('(prefers-color-scheme: light)').matches?S.light:S.dark;else if(S.hasOwnProperty(t))t=S[t];if(!T.hasOwnProperty(t))t='${DEFAULT_THEME}';d.documentElement.dataset.theme=t;T[t].forEach(function(v,i){var e=d.createElement(i?'link':'meta');if(i){e.rel='preload';e.as='font';e.type='font/woff2';e.crossOrigin='';e.href='/fonts/'+v+(v==='geist-mono'?'.woff':'.woff2')}else{e.name='theme-color';e.content=v}d.head.appendChild(e)})})()`;
