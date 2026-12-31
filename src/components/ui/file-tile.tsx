import { FileSpreadsheet, FileText } from "lucide-react";
import { Tile } from "./tile";

const isSheet = (name: string) => /\.xlsx$/i.test(name);
export const fileKind = (name: string) => (isSheet(name) ? "Spreadsheet" : "PDF");
export const FileTile = ({ name, className }: { name: string; className?: string }) => <Tile icon={isSheet(name) ? FileSpreadsheet : FileText} hue={isSheet(name) ? "emerald" : "orange"} className={className} />;
