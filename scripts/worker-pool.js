/* Reparte trabajo entre varios hilos del mismo script. */
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';

/** Envía cada tarea al hilo que quede libre y llama a "onResult" con cada respuesta. Usa medio procesador. */
export async function runInWorkers(script, tasks, onResult) {
  const pending = [...tasks];
  const work = () =>
    new Promise((resolve, reject) => {
      const worker = new Worker(new URL(script));
      const next = () => {
        if (pending.length) worker.postMessage(pending.shift());
        else resolve(worker.terminate());
      };
      worker.on('error', reject);
      worker.on('message', (result) => {
        onResult(result);
        next();
      });
      next();
    });
  const threads = Math.max(1, Math.min(tasks.length, availableParallelism() >> 1));
  await Promise.all(Array.from({ length: threads }, work));
}
