import { Armchair, Building2, Coffee, Factory, Hotel, Package, Printer, Shirt, Snowflake, Store, Warehouse, Wrench, type LucideIcon } from "lucide-react";
import type { Hue } from "@/components/ui/tile";

type Look = { icon: LucideIcon; hue: Hue };
const BUSINESS: [RegExp, LucideIcon, Hue][] = [
  [/print|paper|packag/i, Printer, "indigo"], [/cold|refriger|frozen/i, Snowflake, "cyan"], [/coffee|cafe|restaurant/i, Coffee, "orange"], [/hotel|inn\b|lodg/i, Hotel, "indigo"],
  [/furnitur/i, Armchair, "cyan"], [/textile|weav|cloth|carpet/i, Shirt, "violet"], [/machin|tool|metal/i, Wrench, "yellow"], [/storage/i, Warehouse, "violet"],
  [/distribut|wholesale|logistic/i, Package, "lime"], [/shop|store|retail/i, Store, "orange"], [/manufactur|factory|making/i, Factory, "yellow"],
];
/** A picture and a colour for the kind of business, so files are easy to tell apart. */
export function businessLook(business: string | null): Look {
  const found = BUSINESS.find(([match]) => match.test(business ?? ""));
  return found ? { icon: found[1], hue: found[2] } : { icon: Building2, hue: "indigo" };
}
