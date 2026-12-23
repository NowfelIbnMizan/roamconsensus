/**
 * Size props for a photo that fills its box. Next lists every width it knows for a `fill` photo (nine links of 300
 * characters each); a photo drawn at one fixed size ("112px") only needs that size and a double one for sharp screens.
 */
export function boxedImage(sizes: string) {
  const px = /^(\d+)px$/.exec(sizes);
  return px
    ? { width: Number(px[1]), height: Number(px[1]), className: "absolute inset-0 size-full object-cover" }
    : { fill: true, sizes, className: "object-cover" };
}
