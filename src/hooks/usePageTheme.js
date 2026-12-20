import { useEffect } from 'react';

// Colours a page: 'roster' is green, 'worker' is blue, null keeps the default teal.
// Set on <html> so dialogs and menus (rendered outside the page) match.
export default function usePageTheme(theme) {
  useEffect(() => {
    const root = document.documentElement;
    if (theme) root.dataset.theme = theme;
    else delete root.dataset.theme;
    return () => { delete root.dataset.theme; };
  }, [theme]);
}
