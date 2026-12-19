import type { Mode } from "@/lib/rules.ts";

const OPTIONS: { value: Mode; title: string; detail: string }[] = [
  { value: "random", title: "Aleatória", detail: "Sorteia uma imagem, sem repetir a última entregue." },
  { value: "sequential", title: "Sequencial", detail: "Segue a ordem de envio e recomeça no final." },
];

export function ModeOptions({ value, onChange }: { value: Mode; onChange: (mode: Mode) => void }) {
  return (
    <div className="modes" role="radiogroup" aria-label="Ordem de entrega">
      {OPTIONS.map((option) => (
        <label key={option.value}>
          <input
            type="radio"
            name="mode"
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
          />
          <span><strong>{option.title}</strong><small>{option.detail}</small></span>
        </label>
      ))}
    </div>
  );
}
