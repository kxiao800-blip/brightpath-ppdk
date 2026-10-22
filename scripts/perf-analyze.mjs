/**
 * T9.2 analysis script: reads a sampler JSON payload (window.__tapSampler
 * .summary() copied from the browser) and prints the metric table, the P95
 * budget verdict and a markdown snippet for the evidence report.
 *
 * Usage: node scripts/perf-analyze.mjs docs/evidence/T9.2-performance.json
 * Exit code 1 when any scenario's visual or audio P95 is >= 100 ms.
 */
import { readFileSync } from "node:fs";

const BUDGET_MS = 100;
const file = process.argv[2];
if (!file) {
  console.error("Usage: node scripts/perf-analyze.mjs <summary.json>");
  process.exit(2);
}

const payload = JSON.parse(readFileSync(file, "utf8"));

function stats(values) {
  const sorted = values
    .filter((value) => typeof value === "number" && Number.isFinite(value))
    .sort((a, b) => a - b);
  if (sorted.length === 0) return { n: 0 };
  const pct = (p) => sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)];
  return {
    n: sorted.length,
    min: +sorted[0].toFixed(2),
    p50: +pct(0.5).toFixed(2),
    p95: +pct(0.95).toFixed(2),
    max: +sorted[sorted.length - 1].toFixed(2),
    mean: +(sorted.reduce((sum, value) => sum + value, 0) / sorted.length).toFixed(2),
  };
}

const samples = Array.isArray(payload) ? payload : payload.samples;
let rows;
if (Array.isArray(samples) && samples.length > 0) {
  const scenarios = [...new Set(samples.map((sample) => sample.scenario))];
  rows = scenarios.map((scenario) => {
    const group = samples.filter((sample) => sample.scenario === scenario);
    return {
      scenario,
      taps: group.length,
      visual: stats(group.map((sample) => sample.visual)),
      audio: stats(group.map((sample) => sample.audio)),
    };
  });
} else if (Array.isArray(payload.table) && payload.table.length > 0) {
  // The evidence file keeps the summary table (per-tap samples stay in the
  // browser); accept it so the same analyzer validates archived results.
  rows = payload.table.map((row) => ({
    scenario: row.scenario,
    taps: row.visual?.n ?? 0,
    visual: row.visual,
    audio: row.audio,
  }));
} else {
  console.error("No samples or table found in", file);
  process.exit(2);
}

console.log("| Scenario | Taps | Visual P50 | Visual P95 | Visual max | Audio P50 | Audio P95 | Audio max | Budget |");
console.log("| --- | --- | --- | --- | --- | --- | --- | --- | --- |");
let failed = false;
for (const row of rows) {
  const pass = row.visual.n > 0 && row.audio.n > 0 && row.visual.p95 < BUDGET_MS && row.audio.p95 < BUDGET_MS;
  if (!pass) failed = true;
  const cell = (stat, key) => (stat.n > 0 ? `${stat[key]} ms` : "n/a");
  console.log(
    `| ${row.scenario} | ${row.taps} | ${cell(row.visual, "p50")} | ${cell(row.visual, "p95")} | ${cell(row.visual, "max")} | ${cell(row.audio, "p50")} | ${cell(row.audio, "p95")} | ${cell(row.audio, "max")} | ${pass ? "PASS" : "FAIL"} |`,
  );
}
console.log("");
console.log(failed ? `FAIL: P95 budget is ${BUDGET_MS} ms.` : `PASS: every P95 is under ${BUDGET_MS} ms.`);
process.exit(failed ? 1 : 0);
