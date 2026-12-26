const base=import.meta.env.BASE_URL+'textures/';
export const firstCanopy=base+'vegetation/canopy-atlas-fast.webp';
export const groundResources = (coarse:boolean) => [
  base+'landscape-light'+(coarse?'-low':'')+'.webp',
  base+'ground/garden-ground.webp',
  base+'ground/garden-ground-zones-fast.webp',
];
export const pondResources = [base+'ground/pond-normal-fast.webp',base+'ground/surface-zones-fast.png'];
