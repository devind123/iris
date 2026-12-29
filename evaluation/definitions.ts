import type { Maybe, Submission, Building } from "../src/engine/submission.ts";

/* Twenty submissions the reader was not built with. Layouts, wording and traps
   differ from samples/ on purpose. The first score on these files is the honest
   one; see README for it, and for what was fixed afterwards. */

const MISSING = { unknown: "missing" } as const;
export type Layout = "pdf-table" | "split-values" | "thousands" | "one-document" | "plain-sheet" | "claims-sheet";
export type Loc = { name: string; street: string; city: string; state: string; zip: string; use: string; value: number; built: number | null; roof: number | null; area: number; spr: boolean | null; warehouse?: boolean; rewired?: number | null };
export type Spec = {
  id: string; layout: Layout; insured: string; business: string; industry: string; start: string; revenue: number; payroll: number | null;
  locs: Loc[]; claims: [string, string, number][] | null; note?: string; email: string; about: string; truth?: { buildings?: Partial<Building>[] };
};

const L = (name: string, street: string, city: string, state: string, zip: string, use: string, value: number, built: number | null, roof: number | null, area: number, spr: boolean | null, extra: Partial<Loc> = {}): Loc =>
  ({ name, street, city, state, zip, use, value, built, roof, area, spr, ...extra });

export const HELDOUT: Spec[] = [
  { id: "alder-dental", layout: "pdf-table", insured: "Alder Dental Laboratories Inc.", business: "Manufacture of dental crowns and bridges", industry: "accepted", start: "2027-02-20", revenue: 6_150_000, payroll: 2_450_000, about: "Clean, schedule inside a PDF",
    locs: [L("Main laboratory", "18 Alder Court", "Raleigh", "NC", "27601", "Laboratory", 3_150_000, 2001, 2017, 18_400, true), L("Annex", "20 Alder Court", "Raleigh", "NC", "27601", "Offices", 1_020_000, 2011, 2011, 7_900, true)], claims: [["2024-02-11", "Hail damage to skylights", 12_600]], email: "Submission for Alder Dental attached. Looking for February 20 inception." },
  { id: "bexley-bottling", layout: "split-values", insured: "Bexley Bottling Company", business: "Soft drink bottling", industry: "accepted", start: "2027-04-05", revenue: 38_400_000, payroll: 7_100_000, about: "Buildings and contents in separate columns, over $10M",
    locs: [L("Plant 1", "700 Bexley Way", "Macon", "GA", "31201", "Bottling plant", 14_200_000, 1996, 2014, 88_000, true), L("Plant 2", "712 Bexley Way", "Macon", "GA", "31201", "Bottling plant", 6_300_000, 2008, 2008, 41_000, true)], claims: [["2022-11-09", "Conveyor fire", 212_000], ["2025-03-30", "Forklift collision", 8_300]], email: "Please find Bexley Bottling. Values split by building and contents on the SOV." },
  { id: "corwin-carpets", layout: "thousands", insured: "Corwin Carpets LLC", business: "Carpet weaving and wholesale", industry: "accepted", start: "2027-03-02", revenue: 9_800_000, payroll: 2_050_000, about: "Values given in thousands of dollars",
    locs: [L("Mill", "5 Loom Street", "Dalton", "GA", "30720", "Weaving mill", 5_400_000, 1988, 2013, 47_500, true), L("Showroom", "61 Main Street", "Dalton", "GA", "30720", "Showroom", 880_000, 1999, 2016, 6_200, false)], claims: [], email: "Corwin Carpets for your review, nil claims." },
  { id: "dunmore-fireworks", layout: "one-document", insured: "Dunmore Display Company", business: "Professional fireworks displays, including storage of display shells", industry: "explosives", start: "2027-05-15", revenue: 2_900_000, payroll: 640_000, about: "Excluded industry, described in other words",
    locs: [L("Magazine and office", "4410 County Road 9", "Lima", "OH", "45801", "Storage magazine and office", 1_240_000, 2006, 2018, 9_800, true)], claims: [["2023-07-04", "Grass fire at display site", 41_000]], email: "New account: Dunmore, display contractors in Ohio." },
  { id: "eastgate-lumber", layout: "plain-sheet", insured: "Eastgate Lumber Mills", business: "Sawing of hardwood logs into boards", industry: "sawmills", start: "2027-03-18", revenue: 12_300_000, payroll: 3_300_000, about: "Excluded industry: a sawmill",
    locs: [L("Saw mill", "1 Mill Pond Road", "Berea", "KY", "40403", "Mill", 4_600_000, 1991, 2012, 39_000, true), L("Drying kilns", "3 Mill Pond Road", "Berea", "KY", "40403", "Kilns", 1_100_000, 2002, 2015, 11_000, true)], claims: [["2024-09-17", "Bearing fire", 66_000]], email: "Eastgate Lumber attached." },
  { id: "fenwick-club", layout: "one-document", insured: "Fenwick Hospitality Group", business: "Late-night dance club with DJs and bar service until 4 am", industry: "nightclubs", start: "2027-02-28", revenue: 3_700_000, payroll: 980_000, about: "Excluded industry: a nightclub under a neutral name",
    locs: [L("The Fenwick", "212 Union Street", "Memphis", "TN", "38103", "Entertainment venue", 2_050_000, 1984, 2019, 14_300, true)], claims: [["2025-08-23", "Patron injury", 27_500]], email: "Hospitality risk in Memphis, please see attached." },
  { id: "garrity-tools", layout: "claims-sheet", insured: "Garrity Tool & Die", business: "Tool and die making", industry: "accepted", start: "2027-04-11", revenue: 7_250_000, payroll: 2_900_000, about: "Five claims, in a spreadsheet",
    locs: [L("Works", "905 Garrity Lane", "Erie", "PA", "16501", "Machine shop", 4_350_000, 1978, 2015, 28_000, true)], claims: [["2022-05-19", "Compressor failure", 19_400], ["2023-01-08", "Frozen pipe", 33_100], ["2023-09-27", "Theft of tooling", 11_900], ["2024-12-14", "Roof leak", 8_700], ["2025-10-02", "Electrical arc", 45_200]], email: "Garrity Tool & Die. Loss run is the second workbook." },
  { id: "holloway-books", layout: "split-values", insured: "Holloway Book Distributors", business: "Wholesale distribution of books", industry: "accepted", start: "2027-03-29", revenue: 24_000_000, payroll: 4_200_000, about: "Large warehouse without sprinklers",
    locs: [L("Fulfilment centre", "3300 Commerce Drive", "Edison", "NJ", "08817", "Distribution warehouse", 9_100_000, 1999, 2016, 112_000, false, { warehouse: true })], claims: [["2024-04-04", "Water damage to stock", 58_800]], email: "Holloway Books, one big shed in Edison." },
  { id: "ibsen-clinic", layout: "pdf-table", insured: "Ibsen Eye Clinic PLLC", business: "Ophthalmology clinic", industry: "accepted", start: "2027-02-10", revenue: 8_900_000, payroll: 4_700_000, about: "Old building, rewired",
    locs: [L("Clinic", "77 Grove Avenue", "Richmond", "VA", "23220", "Medical offices", 3_900_000, 1938, 2018, 12_700, true, { rewired: 2009 })], claims: [], email: "Ibsen Eye Clinic. No claims to report in the period." },
  { id: "jarvis-storage", layout: "plain-sheet", insured: "Jarvis Archive Storage", business: "Secure storage of paper records", industry: "accepted", start: "2027-05-03", revenue: 5_600_000, payroll: 1_150_000, about: "Large warehouse, sprinkler column left blank",
    locs: [L("Archive", "1450 Depot Road", "Omaha", "NE", "68102", "Records warehouse", 6_700_000, 1994, 2017, 74_000, null, { warehouse: true })], claims: [["2023-06-13", "Pallet rack collapse", 23_700]], email: "Jarvis Archive for May 3." },
  { id: "kingsley-farms", layout: "claims-sheet", insured: "Kingsley Farm Supply", business: "Retail of animal feed and garden tools", industry: "accepted", start: "2027-03-07", revenue: 6_900_000, payroll: 1_300_000, about: "Two claims, but over $1M paid",
    locs: [L("Store", "8 Prairie Avenue", "Salina", "KS", "67401", "Retail store", 2_700_000, 1995, 2014, 21_000, false)], claims: [["2023-03-21", "Tornado", 940_000], ["2025-05-05", "Customer fall", 71_500]], email: "Kingsley Farm Supply with loss history." },
  { id: "larkin-marine", layout: "one-document", insured: "Larkin Marine Outfitters", business: "Sale of boat parts and accessories", industry: "accepted", start: "2027-04-22", revenue: 4_100_000, payroll: 870_000, about: "One of two shops is in Louisiana",
    locs: [L("Mobile shop", "40 Harbor Road", "Mobile", "AL", "36602", "Retail store", 1_600_000, 2003, 2015, 9_300, true), L("Slidell shop", "9 Bayou Street", "Slidell", "LA", "70458", "Retail store", 740_000, 2010, 2020, 5_100, true)], claims: [["2024-06-29", "Storm surge", 38_400]], email: "Larkin Marine, two shops on the Gulf." },
  { id: "mercer-pharma", layout: "thousands", insured: "Mercer Packaging Corp.", business: "Packaging of vitamins and supplements", industry: "accepted", start: "2027-06-01", revenue: 47_500_000, payroll: 9_900_000, about: "In thousands, and over $50M, so it goes to the CUO",
    locs: [L("Campus A", "100 Mercer Park", "Fort Collins", "CO", "80521", "Packaging plant", 31_250_000, 2009, 2009, 140_000, true), L("Campus B", "200 Mercer Park", "Fort Collins", "CO", "80521", "Packaging plant", 24_900_000, 2015, 2015, 96_000, true)], claims: [["2025-01-16", "Sprinkler discharge", 184_000]], email: "Mercer Packaging. SOV is in $000s." },
  { id: "norcross-gym", layout: "pdf-table", insured: "Norcross Fitness Centers", business: "Gyms", industry: "accepted", start: "2027-03-15", revenue: 5_050_000, payroll: 2_100_000, about: "One roof is 24 years old",
    locs: [L("North gym", "12 Peak Street", "Boise", "ID", "83702", "Gym", 1_900_000, 1998, 2016, 22_000, true), L("South gym", "480 Valley Road", "Boise", "ID", "83706", "Gym", 1_750_000, 2003, 2003, 20_500, true)], claims: [["2023-12-12", "Member injury", 16_200]], email: "Norcross Fitness, two gyms in Boise." },
  { id: "orchard-press", layout: "plain-sheet", insured: "Orchard Hill Cider Press", business: "Cider making and tasting room", industry: "accepted", start: "2027-04-30", revenue: 1_950_000, payroll: 520_000, about: "Old barn, nothing said about wiring",
    locs: [L("Press barn", "66 Orchard Hill", "Ithaca", "NY", "14850", "Cider press", 1_350_000, 1921, 2012, 8_800, true)], claims: [], email: "Orchard Hill Cider, nil losses." },
  { id: "pemberton-shoes", layout: "split-values", insured: "Pemberton Shoe Stores", business: "Shoe shops", industry: "accepted", start: "2027-02-25", revenue: 11_700_000, payroll: 3_050_000, about: "A small kiosk with no roof year, which can't matter",
    locs: [L("Flagship", "1 Arcade", "Hartford", "CT", "06103", "Shop", 2_600_000, 1972, 2013, 11_500, true), L("Mall store", "88 Ring Road", "Waterbury", "CT", "06702", "Shop", 1_400_000, 1990, 2010, 7_000, true), L("Kiosk", "3 Station Plaza", "New Haven", "CT", "06510", "Kiosk", 95_000, 2015, null, 300, false)], claims: [["2024-10-31", "Smash and grab", 9_100]], email: "Pemberton Shoes, two shops and a kiosk." },
  { id: "quayle-ceramics", layout: "thousands", insured: "Quayle Ceramics", business: "Making of ceramic tiles", industry: "accepted", start: "2027-05-20", revenue: 8_300_000, payroll: 2_600_000, about: "In thousands, build year missing on the main works",
    locs: [L("Tile works", "2 Kiln Road", "Tulsa", "OK", "74103", "Factory", 4_850_000, null, 2016, 36_000, true)], claims: [["2022-08-15", "Kiln explosion", 97_300]], email: "Quayle Ceramics. We are chasing the insured for the year of construction." },
  { id: "rosewood-care", layout: "one-document", insured: "Rosewood Home Care Agency", business: "Home care for older people", industry: "accepted", start: "2027-03-12", revenue: 53_600_000, payroll: 31_000_000, about: "Revenue over the liability limit",
    locs: [L("Head office", "500 Rosewood Plaza", "St. Paul", "MN", "55102", "Offices", 2_300_000, 2007, 2007, 16_000, true)], claims: [["2025-02-02", "Caregiver negligence allegation", 120_000]], email: "Rosewood Home Care, liability is the main interest." },
  { id: "stanton-paper", layout: "pdf-table", insured: "Stanton Paper Goods", business: "Making of paper cups and plates", industry: "accepted", start: "2027-04-08", revenue: 13_900_000, payroll: 3_700_000, about: "No claims history attached",
    locs: [L("Factory", "31 Pulp Street", "Appleton", "WI", "54911", "Factory", 7_900_000, 1997, 2018, 49_000, true)], claims: null, email: "Stanton Paper Goods. Loss runs to follow from the current carrier." },
  { id: "tremont-bikes", layout: "plain-sheet", insured: "Tremont Bicycle Works", business: "Bicycle assembly", industry: "accepted", start: "2027-03-22", revenue: 5_900_000, payroll: null, about: "Payroll missing, which holds nothing up",
    locs: [L("Workshop", "19 Spoke Lane", "Burlington", "VT", "05401", "Workshop", 2_250_000, 1986, 2014, 15_600, true)], claims: [["2024-07-07", "Lithium battery fire", 52_000]], email: "Tremont Bicycle Works attached." },
];

export function truthOf(s: Spec, received: string): Submission {
  const orMissing = <V,>(v: V | null | undefined): Maybe<V> => v ?? MISSING;
  return {
    received, startDate: s.start, insured: s.insured, industry: s.industry, revenue: s.revenue, payroll: orMissing(s.payroll),
    claims: s.claims ? s.claims.map(([date, , paid], i) => ({ id: `claim${i + 1}`, date, paid })) : MISSING,
    buildings: s.locs.map((l, i) => ({
      id: `b${i + 1}`, name: l.name, state: l.state, value: l.value, built: orMissing(l.built), roofYear: orMissing(l.roof), area: l.area, warehouse: l.warehouse ?? false,
      sprinklers: orMissing(l.spr), rewired: l.rewired ? true : MISSING,
    })),
  };
}
