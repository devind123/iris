import { Armchair, Building2, Coffee, Factory, Hotel, Package, Printer, Shirt, Snowflake, Store, Warehouse, Wrench, type LucideIcon } from "lucide-react";

const BUSINESS: [RegExp, LucideIcon][] = [
  [/print|paper|packag/i, Printer], [/cold|refriger|frozen/i, Snowflake], [/coffee|cafe|restaurant/i, Coffee], [/hotel|inn\b|lodg/i, Hotel],
  [/furnitur/i, Armchair], [/textile|weav|cloth|carpet/i, Shirt], [/machin|tool|metal/i, Wrench], [/storage/i, Warehouse],
  [/distribut|wholesale|logistic/i, Package], [/shop|store|retail/i, Store], [/manufactur|factory|making/i, Factory],
];
/** A picture for the kind of business, so rows are easy to tell apart. */
export const businessIcon = (business: string | null): LucideIcon => BUSINESS.find(([match]) => match.test(business ?? ""))?.[1] ?? Building2;
