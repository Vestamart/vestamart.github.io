(() => {
  "use strict";
  const arena = document.getElementById("arena");
  const modal = document.getElementById("transition");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const turn = 2 * Math.PI;
  const colors = ["#227657", "#d48319", "#147d91", "#bb5570"];
  // One short-lived canvas per result, independent of the game clock.
  function animate(host, duration, paint) {
    if (reduced.matches) return;
    const canvas = document.createElement("canvas");
    canvas.className = "effects";
    canvas.setAttribute("aria-hidden", "true");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    host.prepend(canvas);
    const start = performance.now();
    function frame(now) {
      const t = Math.max(0, now - start);
      if (t >= duration || !canvas.isConnected || !host.clientWidth || reduced.matches) {
        canvas.remove();
        return;
      }
      const w = host.clientWidth, h = host.clientHeight;
      const scale = Math.min(devicePixelRatio, 2);
      if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h * scale)) {
        canvas.width = Math.round(w * scale);
        canvas.height = Math.round(h * scale);
      }
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.lineCap = "round";
      paint(ctx, w, h, t);
      ctx.restore();
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function line(ctx, x, y, endX, endY, width, color) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(endX, endY);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  // The sparks decelerate horizontally and fall under gravity.
  function burst(ctx, x, y, size, age, palette, inset = 0) {
    if (age < 0 || age >= 1) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha *= 1 - age * age;
    for (let i = 0; i < 48; i++) {
      const angle = turn * i / 48;
      const speed = (size - inset) * (0.65 + 0.25 * Math.sin(i * 17));
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const distance = inset + speed * (1 - (1 - age) ** 3);
      const tail = inset + speed * (1 - (1 - Math.max(0, age - 0.09)) ** 3);
      const drop = (size - inset) * 0.48 * age ** 2;
      line(ctx, dx * tail, dy * tail + drop * 0.8, dx * distance,
        dy * distance + drop, 2 + i % 3, palette[i % palette.length]);
    }
    ctx.restore();
  }

  function clock(ctx, w, h, t) {
    const radius = Math.min(w, h, 360) * 0.21;
    ctx.translate(w / 2, h / 2);
    ctx.globalAlpha = Math.min(1, (1200 - t) / 220);
    const phase = Math.min(1, t / 550);
    const progress = phase * phase * (3 - 2 * phase);
    ctx.save();
    ctx.globalAlpha *= Math.min(1, Math.max(0, (610 - t) / 140));
    for (let i = 0; i < 12; i++) {
      ctx.rotate(turn / 12);
      line(ctx, 0, radius * 0.88, 0, radius, radius * 0.055, "#63927b");
    }
    ctx.restore();
    // Both hands finish as the two strokes of a check mark.
    const pivot = progress * radius * 0.25;
    for (const [from, length] of [[-0.5, 0.48], [-0.25, 0.87]]) {
      const a = turn * (from + progress / 8);
      line(ctx, 0, pivot, Math.cos(a) * radius * length,
        pivot + Math.sin(a) * radius * length, radius * 0.13, "#215c40");
    }
    burst(ctx, 0, 0, radius * 2.2, (t - 530) / 670, colors, radius);
  }

  function fireworks(ctx, w, h, t) {
    const palette = ["#ffda79", "#adffe1", "#ffffff", "#ffc1b5"];
    const size = Math.min(225, w * 0.32, h * 0.4);
    for (const [x, y, delay] of [[0.14, 0.18, 0], [0.85, 0.76, 360],
      [0.83, 0.14, 770], [0.15, 0.83, 1180], [0.5, 0.1, 1500]]) {
      const age = t - delay;
      if (age < 0) continue;
      if (age < 350) {
        const altitude = y * h + size * (1 - age / 350) ** 2;
        line(ctx, x * w, altitude, x * w, altitude + 18, 3, palette[0]);
      } else {
        burst(ctx, x * w, y * h, size, (age - 350) / 1050, palette);
      }
    }
  }

  arena.addEventListener("round-result", ({ detail }) => {
    if (detail.correct) animate(arena, 1200, clock);
  });
  modal.addEventListener("victory", () => {
    animate(modal, 2900, fireworks);
  });
})();
