import { useLayoutEffect, useRef } from 'react';
import { useExplorer, VIEW_MODES } from '@/state/explorer';
import { useMediaQuery } from './useMediaQuery';
import { useReducedMotion } from './useReducedMotion';

export function useGlobalKeyboard() {
  const isMobile = useMediaQuery('(max-width: 899px)');
  const reducedMotion = useReducedMotion();
  const isMobileRef = useRef(isMobile);
  const reducedMotionRef = useRef(reducedMotion);
  isMobileRef.current = isMobile;
  reducedMotionRef.current = reducedMotion;

  useLayoutEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target && /input|textarea|select/i.test(target.tagName)) return;
      const mobile = isMobileRef.current;
      const store = useExplorer.getState();
      if (e.key === 'Escape' && mobile) {
        // Radix may already have set mobileSheet=null in its document-level
        // keydown handler before this window handler runs. Escape on mobile
        // always dismisses UI first and never clears the inspected object.
        store.closeMobileSheet();
        return;
      }
      const num = Number(e.key);
      if (num >= 1 && num <= 9) { store.setMode(VIEW_MODES[num - 1]!); return; }
      if (e.key === 'h' || e.key === 'H' || e.key === 'Home') store.resetView();
      if (e.key === ' ' && !reducedMotionRef.current) { e.preventDefault(); store.toggleTimePlaying(); }
      if (e.key === 'Escape') store.select(null);
      if (e.key === 'l' || e.key === 'L') {
        if (mobile) store.openMobileSheet('layers'); else store.togglePanel('layers');
      }
      if (e.key === 'i' || e.key === 'I') {
        if (mobile) store.openMobileSheet('info'); else store.togglePanel('info');
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);
}
