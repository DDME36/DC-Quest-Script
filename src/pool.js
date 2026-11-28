// Runs task factories with a concurrency limit.
import { CONFIG } from "./config.js";
import { ModeEvents } from "./modes.js";
import { UI } from "./ui/panel.js";
import { sleep, rnd } from "./util.js";

// getLimit is re-read on every slot check, so switching mode mid-cycle takes effect right away.
export async function runPool(tasks, getLimit) {
  const running = [];
  const remove = (promise) => {
    const index = running.indexOf(promise);
    if (index >= 0) running.splice(index, 1);
  };
  for (const [index, fn] of tasks.entries()) {
    if (!CONFIG.RUNNING) break;
    let p;
    p = Promise.resolve()
      .then(fn)
      .catch((error) => UI.log(`Task failed: ${error?.message || error}`, "err"))
      .finally(() => remove(p));
    running.push(p);
    if (index === tasks.length - 1) break;
    await sleep(CONFIG.HEARTBEAT_STAGGER + rnd(-1000, 1500));
    while (CONFIG.RUNNING && running.length >= getLimit()) await Promise.race([...running, ModeEvents.wait()]);
  }
  await Promise.all(running);
}
