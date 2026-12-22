// Bar heights in 5 % steps: literal classes so Tailwind ships them (strict CSP forbids style attributes).
const HEIGHTS = [
  'h-[0%]',
  'h-[5%]',
  'h-[10%]',
  'h-[15%]',
  'h-[20%]',
  'h-[25%]',
  'h-[30%]',
  'h-[35%]',
  'h-[40%]',
  'h-[45%]',
  'h-[50%]',
  'h-[55%]',
  'h-[60%]',
  'h-[65%]',
  'h-[70%]',
  'h-[75%]',
  'h-[80%]',
  'h-[85%]',
  'h-[90%]',
  'h-[95%]',
  'h-[100%]',
] as const;

/** Height class for a value: any non-zero value stays visible (at least 5 %). */
export function barHeight(value: number, max: number): (typeof HEIGHTS)[number] {
  if (value <= 0 || max <= 0) return HEIGHTS[0];
  return HEIGHTS[Math.max(1, Math.round((value / max) * 20))];
}

/**
 * Single-series column chart in plain HTML (sharp at any width, no dependency).
 * One hue for magnitude, the current period in orange and labelled; tooltip per bar; screen readers get a table.
 */
export function ColumnChart({ data, caption }: { data: { label: string; value: number }[]; caption: string }) {
  const max = Math.max(...data.map((d) => d.value));
  return (
    <figure className="m-0 flex flex-1 flex-col justify-end">
      <div aria-hidden className="flex h-48 items-stretch gap-2 border-b border-line sm:gap-4">
        {data.map((d, i) => {
          const last = i === data.length - 1;
          return (
            <div key={d.label} title={`${d.label} : ${d.value}`} className="group flex flex-1 flex-col justify-end">
              <span
                className={`mb-1 text-center text-caption font-bold text-navy-900 ${last ? '' : 'opacity-0 group-hover:opacity-100'}`}
              >
                {d.value}
              </span>
              <div className="flex h-full items-end justify-center">
                <span
                  className={`w-full max-w-12 rounded-t-sm transition-colors duration-(--duration-fast) ${barHeight(d.value, max)} ${
                    last ? 'bg-orange' : 'bg-navy-500 group-hover:bg-navy-900'
                  }`}
                />
              </div>
            </div>
          );
        })}
      </div>
      <div aria-hidden className="mt-2 flex gap-2 sm:gap-4">
        {data.map((d) => (
          <span key={d.label} className="flex-1 text-center text-caption text-muted-strong">
            {d.label}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>{caption}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.label}>
              <th scope="row">{d.label}</th>
              <td>{d.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
