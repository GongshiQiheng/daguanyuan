/** Only the eight public documents needed to open the garden. */
export const canonFiles = {
  places:'data/places.json',
  characters:'data/characters.json',
  events:'data/events.json',
  sources:'data/sources.json',
  routes:'data/routes.json',
  relations:'data/relations.json',
  editionCatalog:'data/editionCatalog.json',
  manifest:'scene-manifest.json',
} as const;

// Vite supplies only the verified descriptor, never the document bodies, to the entry.
export type GardenDocument={path:string;bytes:number;sha256:string};
declare const __GARDEN_CANON_BUNDLE__: GardenDocument&{planting?:GardenDocument};
export const canonBundle = typeof __GARDEN_CANON_BUNDLE__==='undefined' ? null : __GARDEN_CANON_BUNDLE__;
