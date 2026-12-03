/**
 * The middle dot between items on one line ("DIY with love · Monday · 1 of 4 picked"), with even
 * room on both sides. Hidden from screen readers, which pause at it anyway.
 */
export function Sep({ className = "mx-2" }: { className?: string }) {
  return (
    <span aria-hidden="true" className={`inline-block ${className}`}>
      ·
    </span>
  );
}
