// All coordinates are local to the chamber. The returned shoes, the
// particular folds and the placement of the tea are staging choices.
export const witnessPoints:Record<'box'|'shoes'|'cup',[number,number,number]>={
  box:[-.235,.629,.763],
  shoes:[.49,.043,.875],
  cup:[-.98,.519,.736],
};
export const witnessLamp=[-1.217,.668,.558] as const;
export const witnessTable={x:-1.095,y:.455,z:.675,w:.506,d:.452};
