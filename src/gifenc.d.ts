declare module 'gifenc' {
  export type Paleta = number[][];
  export function quantize(rgba: Uint8Array | Uint8ClampedArray, max: number, op?: { format?: 'rgb565' | 'rgb444' | 'rgba4444' }): Paleta;
  export function applyPalette(rgba: Uint8Array | Uint8ClampedArray, paleta: Paleta, format?: 'rgb565' | 'rgb444' | 'rgba4444'): Uint8Array;
  export function GIFEncoder(op?: { auto?: boolean; initialCapacity?: number }): { writeFrame(ix: Uint8Array, w: number, h: number, op?: { palette?: Paleta; delay?: number; repeat?: number; transparent?: boolean; dispose?: number }): void; finish(): void; bytes(): Uint8Array };
}
