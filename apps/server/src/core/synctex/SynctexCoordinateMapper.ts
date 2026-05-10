export function pdfJsToSynctexPoint(input: { x: number; y: number; scale: number }): { x: number; y: number } {
  return {
    x: input.x / input.scale,
    y: input.y / input.scale
  };
}

export function synctexToPdfJsRect(input: { x: number; y: number; width: number; height: number; scale: number }) {
  return {
    x: input.x * input.scale,
    y: input.y * input.scale,
    width: input.width * input.scale,
    height: input.height * input.scale
  };
}
