// LUMENBARK renderer: Canvas 2D only, everything drawn in code. The HUD
// always shows Health and Hunger as bar + number, the tree's light, the
// day/night clock, and a 5-slot inventory. All canvas text is >= 16 px.
import {
  CAMPFIRE, CYCLE_LEN, DAY_LEN, FIELD, FONT, ITEM_ORDER, ITEMS, MIN_TEXT,
  NIGHT_LEN, PALETTE, PLAYER, TREE,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(c1, c2, t) {
  const a = hexRgb(c1); const b = hexRgb(c2);
  return `rgb(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))})`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, label, valueText) {
  // Label sits left of the bar, value right of it — never on the fill.
  ctx.fillStyle = '#FFF6DC';
  ctx.font = `bold ${MIN_TEXT}px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x - 8, y + h / 2);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = fill;
  const iw = Math.max(0, Math.min(1, frac)) * (w - 4);
  if (iw > 0) {
    roundRect(ctx, x + 2, y + 2, iw, h - 4, 4);
    ctx.fill();
  }
  ctx.fillStyle = '#FFF6DC';
  ctx.textAlign = 'left';
  ctx.fillText(valueText, x + w + 8, y + h / 2);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  // Deterministic clock for all animation: driven by the world's own time,
  // never Date.now(), so a staged shot renders byte-identical every run.
  let nowT = 0;

  function drawBackground(world) {
    const t = world.state.cycleT;
    // 0 = full day, 1 = full night; smooth at the edges.
    let nightT = 0;
    if (t >= DAY_LEN - 4 && t < DAY_LEN) nightT = (t - (DAY_LEN - 4)) / 4;
    else if (t >= DAY_LEN) nightT = 1;
    else if (t >= CYCLE_LEN - 4) nightT = 1 - (t - (CYCLE_LEN - 4)) / 4;
    const sky = mix(PALETTE.skyDayTop, PALETTE.skyNightTop, nightT);
    const skyB = mix(PALETTE.skyDay, PALETTE.skyNight, nightT);
    const g = ctx.createLinearGradient(0, 64, 0, 512);
    g.addColorStop(0, sky);
    g.addColorStop(1, skyB);
    ctx.fillStyle = g;
    ctx.fillRect(0, 64, FIELD.width, 448);
    // Ground
    ctx.fillStyle = mix(PALETTE.groundDay, PALETTE.groundNight, nightT);
    ctx.fillRect(0, 300, FIELD.width, 212);
    ctx.fillStyle = mix(PALETTE.groundDayDark, PALETTE.groundNightDark, nightT);
    ctx.fillRect(0, 300, FIELD.width, 6);
    // Grass tufts
    ctx.fillStyle = mix(PALETTE.grassDay, '#3D4A6B', nightT);
    const rng = world.state.random;
    // Deterministic tufts from a fixed seed walk (no Math.random).
    let s = 12345;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 46; i += 1) {
      const x = 20 + rnd() * 984;
      const y = 320 + rnd() * 180;
      ctx.fillRect(x, y, 14, 4);
      ctx.fillRect(x + 3, y - 5, 3, 6);
      ctx.fillRect(x + 9, y - 4, 3, 5);
    }
    void rng;
    // Sun / moon
    if (nightT < 0.7) {
      ctx.fillStyle = '#FFF3C4';
      ctx.beginPath();
      ctx.arc(880, 110, 26, 0, Math.PI * 2);
      ctx.fill();
    }
    if (nightT > 0.3) {
      ctx.fillStyle = '#E8ECF5';
      ctx.beginPath();
      ctx.arc(140, 108, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = mix(PALETTE.skyDay, PALETTE.skyNight, nightT);
      ctx.beginPath();
      ctx.arc(132, 104, 17, 0, Math.PI * 2);
      ctx.fill();
    }
    return nightT;
  }

  function drawTree(world, nightT) {
    const light = world.state.treeLight / 100;
    // Glow
    const glow = ctx.createRadialGradient(TREE.x, TREE.y - 40, 10, TREE.x, TREE.y - 40, TREE.crownR + 60);
    glow.addColorStop(0, `rgba(255, 233, 168, ${0.55 * light})`);
    glow.addColorStop(1, 'rgba(255, 233, 168, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(TREE.x - 220, TREE.y - 260, 440, 440);
    // Crown
    ctx.fillStyle = mix('#7A9B6D', '#2E3A5E', nightT);
    for (const [dx, dy, r] of [[-70, -90, 52], [0, -120, 62], [70, -90, 52], [-40, -60, 48], [40, -60, 48]]) {
      ctx.beginPath();
      ctx.arc(TREE.x + dx, TREE.y + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Glowing leaves
    ctx.fillStyle = `rgba(255, 233, 168, ${0.25 + 0.55 * light})`;
    for (const [dx, dy] of [[-60, -100], [10, -130], [60, -100], [-30, -70], [30, -80], [0, -95]]) {
      ctx.beginPath();
      ctx.arc(TREE.x + dx, TREE.y + dy, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Trunk
    ctx.fillStyle = mix('#6B4A2F', '#3A2A4A', nightT);
    ctx.fillRect(TREE.x - TREE.trunkW / 2, TREE.y - 60, TREE.trunkW, 90);
    ctx.fillStyle = mix('#54371F', '#2C1F3A', nightT);
    ctx.fillRect(TREE.x - 8, TREE.y - 60, 5, 90);
    ctx.fillRect(TREE.x + 6, TREE.y - 60, 4, 90);
    // Light meter ring on the trunk
    ctx.fillStyle = '#FFF6DC';
    ctx.font = `bold ${MIN_TEXT}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('LUMENBARK', TREE.x, TREE.y + 52);
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    roundRect(ctx, TREE.x - 46, TREE.y + 58, 92, 12, 6);
    ctx.fill();
    ctx.fillStyle = light > 0.4 ? '#FFD166' : '#E63946';
    roundRect(ctx, TREE.x - 44, TREE.y + 60, 88 * light, 8, 4);
    ctx.fill();
    ctx.textAlign = 'left';
  }

  function drawNode(n, nightT) {
    if (n.kind === 'dead') {
      ctx.strokeStyle = mix('#7A6A55', '#4A3A55', nightT);
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(n.x, n.y);
      ctx.lineTo(n.x + Math.sin(n.sway) * 3, n.y - 44);
      ctx.moveTo(n.x, n.y - 22);
      ctx.lineTo(n.x - 16, n.y - 40);
      ctx.moveTo(n.x, n.y - 28);
      ctx.lineTo(n.x + 15, n.y - 48);
      ctx.stroke();
      ctx.fillStyle = mix('#5C4A38', '#3A2C48', nightT);
      ctx.beginPath();
      ctx.ellipse(n.x, n.y, 14, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Chop hits left as notches
      ctx.fillStyle = '#FFF6DC';
      ctx.font = `${MIN_TEXT}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('Kayu Mati', n.x, n.y + 22);
      ctx.textAlign = 'left';
      return;
    }
    if (n.kind === 'resin') {
      ctx.fillStyle = mix('#5F7F55', '#2E3A5E', nightT);
      ctx.beginPath();
      ctx.arc(n.x, n.y - 26, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = mix('#6B4A2F', '#3A2A4A', nightT);
      ctx.fillRect(n.x - 4, n.y - 12, 8, 14);
      if (n.amount > 0) {
        ctx.fillStyle = '#FFD166';
        for (let i = 0; i < n.amount; i += 1) {
          ctx.beginPath();
          ctx.arc(n.x - 10 + i * 10, n.y - 30 + (i % 2) * 8, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.fillStyle = '#FFF6DC';
      ctx.font = `${MIN_TEXT}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('Resin', n.x, n.y + 20);
      ctx.textAlign = 'left';
      return;
    }
    // mushroom
    ctx.fillStyle = mix('#8A7A5A', '#3A2C48', nightT);
    ctx.fillRect(n.x - 2, n.y - 10, 4, 12);
    ctx.fillStyle = '#E76F51';
    ctx.beginPath();
    ctx.arc(n.x, n.y - 10, 11, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#FFF6DC';
    ctx.beginPath();
    ctx.arc(n.x - 4, n.y - 14, 2, 0, Math.PI * 2);
    ctx.arc(n.x + 4, n.y - 16, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFF6DC';
    ctx.font = `${MIN_TEXT}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Jamur', n.x, n.y + 20);
    ctx.textAlign = 'left';
  }

  function drawTorch(t, nightT) {
    ctx.fillStyle = mix('#5C4326', '#3A2C48', nightT);
    ctx.fillRect(t.x - 3, t.y - 18, 6, 20);
    const flick = Math.sin(nowT * 11 + t.x) * 2;
    ctx.fillStyle = '#FF9F1C';
    ctx.beginPath();
    ctx.moveTo(t.x, t.y - 34 + flick);
    ctx.quadraticCurveTo(t.x + 8, t.y - 22, t.x, t.y - 16);
    ctx.quadraticCurveTo(t.x - 8, t.y - 22, t.x, t.y - 34 + flick);
    ctx.fill();
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.arc(t.x, t.y - 22, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawCampfire(world, nightT) {
    const lit = world.state.campfireFuel > 0;
    ctx.fillStyle = mix('#8A8A8A', '#4A4A5E', nightT);
    for (const [dx, dy] of [[-18, 6], [18, 6], [0, 12], [-10, 12], [10, 12]]) {
      ctx.beginPath();
      ctx.arc(CAMPFIRE.x + dx, CAMPFIRE.y + dy, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = mix('#5C4326', '#3A2C48', nightT);
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(CAMPFIRE.x - 14, CAMPFIRE.y + 4);
    ctx.lineTo(CAMPFIRE.x + 14, CAMPFIRE.y + 4);
    ctx.moveTo(CAMPFIRE.x - 14, CAMPFIRE.y + 8);
    ctx.lineTo(CAMPFIRE.x + 14, CAMPFIRE.y + 2);
    ctx.stroke();
    if (lit) {
      const flick = Math.sin(nowT * 12) * 3;
      ctx.fillStyle = '#FF9F1C';
      ctx.beginPath();
      ctx.moveTo(CAMPFIRE.x, CAMPFIRE.y - 26 + flick);
      ctx.quadraticCurveTo(CAMPFIRE.x + 12, CAMPFIRE.y - 8, CAMPFIRE.x, CAMPFIRE.y + 2);
      ctx.quadraticCurveTo(CAMPFIRE.x - 12, CAMPFIRE.y - 8, CAMPFIRE.x, CAMPFIRE.y - 26 + flick);
      ctx.fill();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(CAMPFIRE.x, CAMPFIRE.y - 6, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#FFF6DC';
    ctx.font = `${MIN_TEXT}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(lit ? 'Api Unggun' : 'Api Padam — E: +Kayu', CAMPFIRE.x, CAMPFIRE.y + 32);
    ctx.textAlign = 'left';
  }

  function drawFence(f, nightT) {
    ctx.fillStyle = mix('#8B5A2B', '#4A3A55', nightT);
    ctx.fillRect(f.x - 26, f.y - 16, 52, 6);
    ctx.fillRect(f.x - 26, f.y - 4, 52, 6);
    ctx.fillRect(f.x - 24, f.y - 22, 6, 28);
    ctx.fillRect(f.x - 3, f.y - 22, 6, 28);
    ctx.fillRect(f.x + 18, f.y - 22, 6, 28);
  }

  function drawWisp(w) {
    const bob = Math.sin(w.wob) * 3;
    ctx.fillStyle = 'rgba(42, 33, 64, 0.92)';
    ctx.beginPath();
    ctx.arc(w.x, w.y + bob, WISP_R, 0, Math.PI * 2);
    ctx.arc(w.x - 10, w.y + 6 + bob, 10, 0, Math.PI * 2);
    ctx.arc(w.x + 10, w.y + 6 + bob, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(61, 44, 90, 0.9)';
    ctx.beginPath();
    ctx.arc(w.x, w.y - 4 + bob, 9, 0, Math.PI * 2);
    ctx.fill();
    // White eyes — the threat is readable even in the dark.
    ctx.fillStyle = PALETTE.wispEye;
    ctx.beginPath();
    ctx.arc(w.x - 5, w.y - 2 + bob, 3.2, 0, Math.PI * 2);
    ctx.arc(w.x + 5, w.y - 2 + bob, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1B2A4A';
    ctx.beginPath();
    ctx.arc(w.x - 5, w.y - 2 + bob, 1.4, 0, Math.PI * 2);
    ctx.arc(w.x + 5, w.y - 2 + bob, 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFF6DC';
    ctx.font = `${MIN_TEXT}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Shadewisp', w.x, w.y + 30 + bob);
    ctx.textAlign = 'left';
  }

  const WISP_R = 15;

  function drawPlayer(world) {
    const p = world.state.player;
    const blink = p.invuln > 0 && Math.floor(nowT * 8) % 2 === 0;
    if (blink) return;
    const x = p.x; const y = p.y;
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x, y + 16, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Moss-green cloak
    ctx.fillStyle = '#4E7A4E';
    ctx.beginPath();
    ctx.moveTo(x, y - 22);
    ctx.lineTo(x - 13, y + 14);
    ctx.lineTo(x + 13, y + 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3C5F3C';
    ctx.fillRect(x - 13, y + 10, 26, 4);
    // Hood + face
    ctx.fillStyle = '#4E7A4E';
    ctx.beginPath();
    ctx.arc(x, y - 16, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F2C89B';
    ctx.beginPath();
    ctx.arc(x + Math.cos(p.face) * 3, y - 15, 6.5, 0, Math.PI * 2);
    ctx.fill();
    // Little lantern on the back
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.arc(x - Math.cos(p.face) * 10, y - 8, 4, 0, Math.PI * 2);
    ctx.fill();
    // Axe while chopping
    if (p.chopAnim > 0) {
      const a = -0.9 + (0.3 - p.chopAnim) * 6;
      ctx.save();
      ctx.translate(x + Math.cos(p.face) * 14, y - 6);
      ctx.rotate(a);
      ctx.strokeStyle = '#8B5A2B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -18);
      ctx.stroke();
      ctx.fillStyle = '#C0C0C0';
      ctx.fillRect(-2, -24, 10, 7);
      ctx.restore();
    }
    // Torch swing arc
    if (p.swing > 0) {
      const prog = 1 - p.swing / 0.28;
      const a0 = p.face - 1.1 + prog * 2.2;
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.9)';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(x, y - 8, 52, a0 - 0.5, a0 + 0.5);
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      for (let i = 0; i < 5; i += 1) {
        const sa = a0 + (i - 2) * 0.22;
        ctx.beginPath();
        ctx.arc(x + Math.cos(sa) * 56, y - 8 + Math.sin(sa) * 56, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = '#FFF6DC';
    ctx.font = `bold ${MIN_TEXT}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Rook', x, y + 34);
    ctx.textAlign = 'left';
  }

  function drawNight(world, nightT) {
    if (nightT <= 0) return;
    // Darkness over the field, then warm light pools cut back in.
    ctx.fillStyle = `rgba(13, 18, 48, ${0.62 * nightT})`;
    ctx.fillRect(0, 64, FIELD.width, 448);
    ctx.fillStyle = `rgba(61, 44, 90, ${0.18 * nightT})`;
    ctx.fillRect(0, 64, FIELD.width, 448);
    ctx.globalCompositeOperation = 'lighter';
    const pools = [];
    if (world.state.campfireFuel > 0) pools.push([CAMPFIRE.x, CAMPFIRE.y - 6, CAMPFIRE.lightR]);
    for (const t of world.state.torches) pools.push([t.x, t.y - 14, 110]);
    pools.push([TREE.x, TREE.y - 40, 150]);
    pools.push([world.state.player.x, world.state.player.y - 8, 70]);
    for (const [x, y, r] of pools) {
      const g = ctx.createRadialGradient(x, y, 8, x, y, r);
      g.addColorStop(0, 'rgba(255, 159, 28, 0.34)');
      g.addColorStop(0.6, 'rgba(255, 159, 28, 0.14)');
      g.addColorStop(1, 'rgba(255, 159, 28, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawHUD(world) {
    const s = world.state;
    const p = s.player;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, FIELD.width, 64);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, 62, FIELD.width, 2);
    // Title
    ctx.fillStyle = '#FFD166';
    ctx.font = `bold 26px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('LUMENBARK', 16, 22);
    ctx.fillStyle = '#FFF6DC';
    ctx.font = `${MIN_TEXT}px ${FONT}`;
    ctx.fillText('Penjaga Cahaya Terakhir', 16, 46);
    // Day / night clock
    const night = world.isNight();
    const clockX = 300;
    ctx.fillStyle = '#FFF6DC';
    ctx.font = `bold ${MIN_TEXT + 2}px ${FONT}`;
    ctx.fillText(night ? `Malam ${s.night}` : `Siang — Hari ${s.night}`, clockX, 20);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    roundRect(ctx, clockX, 32, 180, 10, 5);
    ctx.fill();
    ctx.fillStyle = night ? '#7F7FD0' : '#FFD166';
    roundRect(ctx, clockX, 32, 180 * (s.cycleT / CYCLE_LEN), 10, 5);
    ctx.fill();
    ctx.fillStyle = '#FFF6DC';
    ctx.font = `${MIN_TEXT}px ${FONT}`;
    ctx.fillText(night ? 'Bertahanlah sampai fajar!' : 'Kumpulkan sebelum malam', clockX, 54);
    // Health + hunger (bar + number, always visible)
    const healthFrac = p.health / 100;
    bar(ctx, 580, 12, 120, 18, healthFrac, healthFrac > 0.7 ? PALETTE.healthGreen : PALETTE.healthRed,
      'Health', `${Math.round(p.health)}/100`);
    const hungerFrac = p.hunger / 100;
    bar(ctx, 580, 36, 120, 18, hungerFrac, hungerFrac > 0.35 ? PALETTE.hungerYellow : PALETTE.healthRed,
      'Hunger', `${Math.round(p.hunger)}/100`);
    // Tree light
    const lightFrac = s.treeLight / 100;
    bar(ctx, 860, 12, 100, 18, lightFrac, '#FFD166', 'Cahaya', `${Math.round(s.treeLight)}%`);
    ctx.fillStyle = '#FFF6DC';
    ctx.font = `${MIN_TEXT}px ${FONT}`;
    ctx.fillText(`Skor ${world.score()}`, 860, 46);
    ctx.textBaseline = 'alphabetic';
  }

  function drawInventory(world) {
    const s = world.state;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 512, FIELD.width, 64);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, 512, FIELD.width, 2);
    ctx.fillStyle = '#FFF6DC';
    ctx.font = `bold ${MIN_TEXT}px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Inventory', 16, 544);
    let x = 90;
    for (const key of ITEM_ORDER) {
      const item = ITEMS[key];
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      roundRect(ctx, x, 522, 84, 44, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      roundRect(ctx, x, 522, 84, 44, 8);
      ctx.stroke();
      ctx.fillStyle = item.color;
      ctx.beginPath();
      ctx.arc(x + 14, 544, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFF6DC';
      ctx.font = `${MIN_TEXT}px ${FONT}`;
      ctx.fillText(item.short, x + 26, 536);
      ctx.font = `bold ${MIN_TEXT + 2}px ${FONT}`;
      ctx.fillText(`x${s.inv[key]}`, x + 26, 556);
      x += 86;
    }
    // Controls hint
    ctx.fillStyle = '#FFF6DC';
    ctx.font = `${MIN_TEXT}px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText('WASD · E kumpul · 1 Obor · 2 Pagar · F masak · Q makan · Klik ayun', 1008, 544);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  function drawFloats(world) {
    const s = world.state;
    ctx.font = `bold ${MIN_TEXT + 2}px ${FONT}`;
    ctx.textAlign = 'center';
    for (const f of s.floats) {
      ctx.globalAlpha = Math.min(1, f.life);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    if (s.toast) {
      ctx.globalAlpha = Math.min(1, s.toast.life);
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      const w = ctx.measureText(s.toast.text).width + 36;
      roundRect(ctx, FIELD.width / 2 - w / 2, 84, w, s.toast.sub ? 58 : 40, 10);
      ctx.fill();
      ctx.fillStyle = '#FFD166';
      ctx.font = `bold 22px ${FONT}`;
      ctx.fillText(s.toast.text, FIELD.width / 2, 112);
      if (s.toast.sub) {
        ctx.fillStyle = '#FFF6DC';
        ctx.font = `${MIN_TEXT}px ${FONT}`;
        ctx.fillText(s.toast.sub, FIELD.width / 2, 134);
      }
      ctx.globalAlpha = 1;
    }
    ctx.textAlign = 'left';
  }

  function drawPanel(title, lines, foot) {
    ctx.fillStyle = 'rgba(10, 8, 20, 0.72)';
    ctx.fillRect(0, 64, FIELD.width, 448);
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 232, 130, 560, 330, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, 232, 130, 560, 330, 14);
    ctx.stroke();
    ctx.fillStyle = '#FFD166';
    ctx.font = `bold 34px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(title, FIELD.width / 2, 178);
    ctx.fillStyle = '#FFF6DC';
    ctx.font = `${MIN_TEXT + 2}px ${FONT}`;
    let y = 214;
    for (const line of lines) {
      ctx.fillText(line, FIELD.width / 2, y);
      y += 30;
    }
    ctx.fillStyle = '#FFD166';
    ctx.font = `bold ${MIN_TEXT + 2}px ${FONT}`;
    ctx.fillText(foot, FIELD.width / 2, 428);
    ctx.textAlign = 'left';
  }

  function draw(world, screen, best) {
    nowT = world.state.totalT;
    const nightT = drawBackground(world);
    for (const n of world.state.nodes) drawNode(n, nightT);
    for (const f of world.state.fences) drawFence(f, nightT);
    for (const t of world.state.torches) drawTorch(t, nightT);
    drawCampfire(world, nightT);
    drawTree(world, nightT);
    for (const pk of world.state.pickups) {
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(pk.x, pk.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFF6DC';
      ctx.font = `${MIN_TEXT}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('Resin', pk.x, pk.y + 22);
      ctx.textAlign = 'left';
    }
    drawPlayer(world);
    for (const w of world.state.wisps) drawWisp(w);
    drawNight(world, nightT);
    drawFloats(world);
    drawHUD(world);
    drawInventory(world);

    if (screen === SCREEN_TITLE) {
      drawPanel('LUMENBARK', [
        'Kamu Rook, penjaga terakhir pohon cahaya raksasa.',
        'Siang: tebang Kayu Mati, kumpulkan Resin dan Jamur.',
        'Bangun Obor (1) dan Pagar (2) sebelum gelap.',
        'Malam: Shadewisp merayap dari kegelapan — usir dengan cahaya.',
        'Jaga Cahaya Pohon tetap menyala sampai fajar ketiga.',
      ], 'Tekan Spasi untuk mulai  ·  Skor terbaik: Malam ' + best);
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Jeda', ['Permainan dijeda.', 'P / Esc untuk lanjut.'], 'Tekan P untuk lanjut');
    } else if (screen === SCREEN_OVER) {
      drawPanel(world.state.win ? 'FAJAR MENANG' : 'CAHAYA PADAM', [
        world.state.overReason,
        `Malam tercapai: ${world.state.night}  ·  Shadewisp diusir: ${world.state.banished}`,
        `Dikumpulkan: ${world.state.gathered}  ·  Dibangun: ${world.state.built}`,
        `Skor: ${world.score()}`,
      ], 'Tekan Spasi untuk main lagi');
    }
  }

  return { draw };
}
