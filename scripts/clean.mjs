import { rm } from "node:fs/promises";
import { resolve } from "node:path";

for (const directory of ["build", "artifacts", "playwright-report", "test-results"]) {
  await rm(resolve(directory), { force: true, recursive: true });
}
