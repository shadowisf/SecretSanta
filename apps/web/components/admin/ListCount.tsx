/**
 * The count under a list's search and filter row: "4 total", or "2 shown/4 total" while a search
 * or filter is narrowing it. `extra` adds detail like "3 active".
 */
export function ListCount({
  shown,
  total,
  extra,
}: {
  shown: number;
  total: number;
  extra?: string;
}) {
  return (
    <p className="mt-2 text-sm font-bold text-ink-soft" aria-live="polite">
      {shown < total ? `${shown} shown/${total} total` : `${total} total`}
      {extra ? `, ${extra}` : ""}
    </p>
  );
}
