import { useEffect, useRef } from 'react';

/** Keep keyboard navigation inside a sheet, then restore the invoking control. */
export function useSheetFocus() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const sheet = ref.current;
    if (!sheet) return;
    const origin = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    sheet.focus({ preventScroll: true });
    function trap(event: KeyboardEvent) {
      if (event.key !== 'Tab' || !sheet) return;
      const controls = Array.from(sheet.querySelectorAll<HTMLElement>(
        'a[href], button:enabled, input:enabled, select:enabled, textarea:enabled, [tabindex="0"]',
      )).filter(element => element.getClientRects().length > 0);
      const first = controls[0] ?? sheet;
      const last = controls[controls.length - 1] ?? sheet;
      if (document.activeElement === sheet ||
          document.activeElement === (event.shiftKey ? first : last)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    }
    sheet.addEventListener('keydown', trap);
    return () => {
      sheet.removeEventListener('keydown', trap);
      document.body.style.overflow = overflow;
      if (origin instanceof HTMLElement) origin.focus({ preventScroll: true });
    };
  }, []);
  return ref;
}
