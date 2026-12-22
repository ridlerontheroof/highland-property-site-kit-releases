import type { FeeLine } from "../data/siteTypes";

export function FeeTable({ label, lines }: { label: string; lines: FeeLine[] }) {
  return (
    <table aria-label={label} className="w-full border rounded-sm text-left bg-card">
      <thead className="bg-secondary/30 border-b">
        <tr>
          <th scope="col" className="px-6 py-4 font-medium">Charge</th>
          <th scope="col" className="px-6 py-4 font-medium">Amount</th>
        </tr>
      </thead>
      <tbody className="divide-y">
        {lines.map((line) => (
          <tr key={line.id}>
            <th scope="row" className="px-6 py-4 font-medium align-top">{line.label}</th>
            <td className="px-6 py-4 text-muted-foreground align-top">
              {line.value}
              {line.note && <span className="block text-sm mt-1">({line.note})</span>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
