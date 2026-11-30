export type Resultado<T = undefined> = { ok: true; data: T } | { ok: false; error: string };
