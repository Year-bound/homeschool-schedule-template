type Option<T extends string> = { value: T; label: string };

/** A radio group drawn as a segmented control; arrow keys move between options. */
export function Segmented<T extends string>({ legend, value, options, onChange }: { legend: string; value: T; options: Option<T>[]; onChange: (v: T) => void }) {
  return (
    <fieldset className="segmented">
      <legend>{legend}</legend>
      <div className="segmented-track">
        {options.map((o) => (
          <label key={o.value} className={o.value === value ? "on" : undefined}>
            <input type="radio" name={legend} value={o.value} checked={o.value === value} onChange={() => onChange(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
