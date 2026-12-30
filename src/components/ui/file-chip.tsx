import { FileSpreadsheet, FileText } from "lucide-react";

/** An attachment, with the kind of file told apart by icon and colour. */
export function FileChip({ name }: { name: string }) {
  const sheet = /\.xlsx$/i.test(name);
  const Icon = sheet ? FileSpreadsheet : FileText;
  return (
    <li className="flex h-9 items-center gap-2 rounded-lg bg-white pr-3 pl-2 text-sm shadow-press">
      <span className={`grid size-6 place-items-center rounded-md ${sheet ? "bg-quote-tint text-quote" : "bg-decline-tint text-decline"}`} aria-hidden="true"><Icon className="size-4" strokeWidth={1.75} /></span>{name}
    </li>
  );
}
