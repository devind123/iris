import { Armchair, Building2, Coffee, Factory, Hotel, Package, Printer, Shirt, Snowflake, Store, Warehouse, Wrench, type LucideIcon } from "lucide-react";
import type { Hue } from "@/components/ui/tile";

type Look = { icon: LucideIcon; hue: Hue };
const BUSINESS: [RegExp, LucideIcon][] = [
  [/print|paper|packag/i, Printer], [/cold|refriger|frozen/i, Snowflake], [/coffee|cafe|restaurant/i, Coffee], [/hotel|inn\b|lodg/i, Hotel],
  [/furnitur/i, Armchair], [/textile|weav|cloth|carpet/i, Shirt], [/machin|tool|metal/i, Wrench], [/storage/i, Warehouse],
  [/distribut|wholesale|logistic/i, Package], [/shop|store|retail/i, Store], [/manufactur|factory|making/i, Factory],
];
/** A picture for the kind of business. Neutral, so colour only ever means a status. */
export function businessLook(business: string | null): Look {
  const found = BUSINESS.find(([match]) => match.test(business ?? ""));
  return found ? { icon: found[1], hue: "neutral" } : { icon: Building2, hue: "neutral" };
}
