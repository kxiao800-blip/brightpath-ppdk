/**
 * T9.2 tap latency sampler (Performance API).
 *
 * Runs entirely in the browser against the activity player page. It measures,
 * for every real option tap:
 *   visual — tap -> the frame that paints the feedback (class change or the
 *            result dialog), via requestAnimationFrame
 *   audio  — tap -> the first Web Audio oscillator is scheduled, plus the
 *            context's base/output latency (actual speaker delay estimate)
 *
 * Usage on a player page (desktop DevTools console or a real tablet via
 * remote debugging):
 *   fetch('/evidence/tap-latency-sampler.js').then(r => r.text()).then(eval)
 *   await window.__tapSampler.run({ target: 50, scenario: 'pairing' })
 *   window.__tapSampler.summary()
 *
 * `run` taps options itself, presses "Play again" when the celebration dialog
 * appears, and keeps samples in `window.__tapSamplerSamples` so batched runs
 * accumulate. Copy `summary()` into docs/evidence/T9.2-performance.json.
 */
(() => {
  if (window.__tapSampler) return window.__tapSampler;

  window.__tapSamplerSamples = window.__tapSamplerSamples || [];
  window.__tapSamplerPendingTapAt = null;
  window.__tapSamplerLastAudio = null;

  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (Ctor && !Ctor.prototype.__tapLatencyPatched) {
    const original = Ctor.prototype.createOscillator;
    Ctor.prototype.createOscillator = function patchedCreateOscillator(...args) {
      if (window.__tapSamplerPendingTapAt !== null) {
        const latency =
          ((this.baseLatency || 0) + (this.outputLatency || 0)) * 1000;
        window.__tapSamplerLastAudio =
          performance.now() - window.__tapSamplerPendingTapAt + latency;
        window.__tapSamplerPendingTapAt = null;
      }
      return original.apply(this, args);
    };
    Ctor.prototype.__tapLatencyPatched = true;
  }

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  /**
   * Wait for the first committed paint after a tap. Any DOM mutation counts:
   * a wrong answer changes the tapped button's classes, a correct answer
   * replaces the whole option grid for the next question, and finishing opens
   * the result dialog — all of them are the same visual feedback frame.
   */
  function waitVisual(tapAt) {
    return new Promise((resolve) => {
      const root = document.querySelector("main") || document.body;
      let settled = false;
      const observer = new MutationObserver(() => {
        if (settled) return;
        settled = true;
        observer.disconnect();
        // The frame callback after the commit is the painted feedback frame.
        requestAnimationFrame(() => resolve(performance.now() - tapAt));
      });
      observer.observe(root, {
        subtree: true,
        childList: true,
        attributes: true,
        characterData: true,
      });

      const started = performance.now();
      const watchdog = () => {
        if (settled) return;
        if (performance.now() - started > 1500) {
          settled = true;
          observer.disconnect();
          resolve(null);
          return;
        }
        requestAnimationFrame(watchdog);
      };
      requestAnimationFrame(watchdog);
    });
  }

  async function tapOnce(button) {
    window.__tapSamplerLastAudio = null;
    const tapAt = performance.now();
    window.__tapSamplerPendingTapAt = tapAt;
    const visualPromise = waitVisual(tapAt);
    button.click();
    const visual = await visualPromise;
    const audio = window.__tapSamplerLastAudio;
    window.__tapSamplerPendingTapAt = null;
    return { visual, audio };
  }

  function stats(values) {
    const sorted = values
      .filter((value) => typeof value === "number" && Number.isFinite(value))
      .sort((a, b) => a - b);
    if (sorted.length === 0) return { n: 0 };
    const pct = (p) =>
      sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)];
    return {
      n: sorted.length,
      min: +sorted[0].toFixed(2),
      p50: +pct(0.5).toFixed(2),
      p95: +pct(0.95).toFixed(2),
      max: +sorted[sorted.length - 1].toFixed(2),
      mean: +(sorted.reduce((sum, v) => sum + v, 0) / sorted.length).toFixed(2),
    };
  }

  function summary() {
    const samples = window.__tapSamplerSamples;
    const scenarios = [...new Set(samples.map((sample) => sample.scenario))];
    const table = scenarios.map((scenario) => {
      const rows = samples.filter((sample) => sample.scenario === scenario);
      return {
        scenario,
        visual: stats(rows.map((row) => row.visual)),
        audio: stats(rows.map((row) => row.audio)),
      };
    });
    return {
      table,
      verdict: table.every(
        (row) => row.visual.p95 < 100 && row.audio.p95 < 100,
      ),
      samples,
      userAgent: navigator.userAgent,
    };
  }

  async function run({ target = 50, scenario = "tap", gap = 1000 } = {}) {
    const samples = window.__tapSamplerSamples;
    const deadline = performance.now() + 15 * 60 * 1000;
    let collected = 0;
    let attempts = 0;
    while (
      collected < target &&
      attempts < target * 4 &&
      performance.now() < deadline
    ) {
      attempts += 1;

      // The celebration dialog sits above the option grid: replay instead of
      // tapping options hidden behind the overlay (those taps are no-ops).
      const replay = [...document.querySelectorAll('[role="dialog"] button')].find(
        (button) => /Play again/i.test(button.textContent || ""),
      );
      if (replay) {
        replay.click();
        await sleep(700);
        continue;
      }

      const options = [...document.querySelectorAll("section.grid button")];
      if (options.length === 0) {
        const anyReplay = [...document.querySelectorAll("button")].find((button) =>
          /Play again/i.test(button.textContent || ""),
        );
        if (anyReplay) {
          anyReplay.click();
          await sleep(700);
          continue;
        }
        await sleep(250);
        continue;
      }

      const button = options[(collected + attempts) % options.length];
      const sample = await tapOnce(button);
      // Only taps that actually painted feedback count as samples.
      if (sample.visual !== null) {
        samples.push({ scenario, i: samples.length + 1, ...sample });
        collected += 1;
      }
      // Correct feedback clears at 550 ms, incorrect at 900 ms.
      await sleep(gap);
    }
    return summary();
  }

  window.__tapSampler = {
    run,
    summary,
    reset() {
      window.__tapSamplerSamples = [];
    },
  };
  return window.__tapSampler;
})();
