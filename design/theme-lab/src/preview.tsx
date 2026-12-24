import { IconContext, MagnifyingGlass, Medal, Sword, ListBullets, House, type IconWeight } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Arena } from './arena';
import { ME } from './data';
import { Duel } from './duel';
import { Home } from './home';
import { Recap } from './recap';
import { THEMES, type ThemeId } from './themes';
import { Logo, TierMark } from './ui';
import './fonts.css';
import './base.css';
import './themes/apparatus.css';
import './themes/enamel.css';
import './themes/overprint.css';
import './themes/treatise.css';
import './themes/grandstand.css';
import './themes/undertone.css';

const query = new URLSearchParams(location.search);
const SCREENS = { home: Home, arena: Arena, duel: Duel, recap: Recap };
type ScreenId = keyof typeof SCREENS;
const NAV = [
  ['Home', 'home', House],
  ['Problems', 'duel', ListBullets],
  ['Arena', 'arena', Sword],
  ['Leaderboard', 'recap', Medal],
] as const;

function App() {
  const [screen, setScreen] = useState<ScreenId>((query.get('screen') as ScreenId) ?? 'home');
  const [theme, setTheme] = useState<ThemeId>((query.get('theme') as ThemeId) ?? 'apparatus');
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.data?.type !== 'lab') return;
      const root = document.documentElement;
      if (e.data.theme && e.data.theme !== root.dataset.theme) {
        // Themes swap in one frame. Transitions would smear a hundred properties at once.
        root.dataset.swapping = '';
        root.dataset.theme = e.data.theme;
        setTheme(e.data.theme);
        requestAnimationFrame(() => requestAnimationFrame(() => delete root.dataset.swapping));
      }
      if (e.data.screen) {
        setScreen((s) => {
          if (s !== e.data.screen) scrollTo(0, 0);
          return e.data.screen;
        });
      }
    };
    addEventListener('message', onMessage);
    // Every face is fetched up front, so the first switch is as quick as the tenth.
    document.fonts.forEach((f) => void f.load().catch(() => {}));
    return () => removeEventListener('message', onMessage);
  }, []);
  const go = (s: string) => {
    if (parent !== window) parent.postMessage({ type: 'lab-go', screen: s }, location.origin);
    setScreen(s as ScreenId);
    scrollTo(0, 0);
  };
  const Screen = SCREENS[screen];
  const current = { home: '', arena: 'Arena', duel: 'Arena', recap: 'Arena' }[screen];
  return (
    <IconContext.Provider value={{ weight: THEMES[theme].icons as IconWeight }}>
      <div className="app" data-screen={screen}>
        <header className="topbar">
          <a className="home-link" href="#home" aria-label="CodeDuel home" onClick={(e) => (e.preventDefault(), go('home'))}>
            <Logo />
          </a>
          <nav aria-label="Main">
            {NAV.slice(1).map(([label, to]) => (
              <a key={label} href={`#${to}`} aria-current={label === current ? 'page' : undefined} onClick={(e) => (e.preventDefault(), go(to))}>
                {label}
              </a>
            ))}
          </nav>
          <button type="button" className="search">
            <MagnifyingGlass size={16} aria-hidden />
            <span>Search or jump to</span>
            <kbd>Ctrl K</kbd>
          </button>
          <span className="account">
            <TierMark rating={ME.rating} />
            <span className="name">{ME.name}</span>
            <span className="num">{ME.rating}</span>
          </span>
        </header>
        <main>
          <Screen go={go} />
        </main>
        {screen !== 'duel' && (
          <nav className="dock" aria-label="Main, compact">
            {NAV.map(([label, to, Icon]) => (
              <a key={label} href={`#${to}`} aria-current={label === (current || 'Home') ? 'page' : undefined} onClick={(e) => (e.preventDefault(), go(to))}>
                <Icon size={20} aria-hidden />
                {label === 'Leaderboard' ? 'Ladder' : label}
              </a>
            ))}
          </nav>
        )}
      </div>
    </IconContext.Provider>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
