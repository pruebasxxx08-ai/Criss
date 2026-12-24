// Mezcla el sonido fuera de la pantalla para que la app no se congele.
import { mezclar } from './mezcla';
import type { PlanSonido } from './plan';

const yo = self as unknown as { onmessage: ((e: MessageEvent<{ n: number; plan: PlanSonido }>) => void) | null; postMessage(m: unknown, t?: Transferable[]): void };
yo.onmessage = (e) => { const { n, plan } = e.data; mezclar(plan).then((m) => yo.postMessage({ n, l: m.l, r: m.r }, [m.l.buffer, m.r.buffer]), (x: unknown) => yo.postMessage({ n, error: String((x as Error)?.message ?? x) })); };
