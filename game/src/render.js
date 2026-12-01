// LUMENBARK — everything the eye sees.
//
// Canvas 2D, drawn from the world state and nothing else: no image
// assets, no fonts fetched, no randomness here that the state does not
// already own. The same state always draws the same frame.

import {
  VIEW,
  DAY_LENGTH,
  NIGHT_LENGTH,
  TREE,
  CAMPFIRE,
  VITALS,
  PLAYER,
  RECIPES,
  COLORS,
  SLOTS,
  SLOT_LABELS,
} from './config.js';

let lightCanvas = null;

function roundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

// How dark the world is right now: 0 in full day, 1 in full night,
// easing over three seconds at each change so dusk actually feels like
// dusk instead of a light switch.
function darknessOf(state) {
  const blend = 3;
  if (state.phase === 'day') {
    const toNight = DAY_LENGTH - state.phaseT;
    if (toNight <= blend) return 1 - toNight / blend;
    return 0;
  }
  const toDawn = NIGHT_LENGTH - state.phaseT;
  if (state.phaseT <= blend) return state.phaseT / blend;
  if (toDawn <= blend) return toDawn / blend;
  return 1;
}

function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) + (((pb >> 16) & 255) - ((pa >> 16) & 255)) * t);
  const g = Math.round(((pa >> 8) & 255) + (((pb >> 8) & 255) - ((pa >> 8) & 255)) * t);
  const bl = Math.round((pa & 255) + ((pb & 255) - (pa & 255)) * t);
  return `rgb(${r},${g},${bl})`;
}

function drawGround(ctx, state, dark) {
  const sky = mix(COLORS.daySky, COLORS.nightSky, dark);
  const ground = mix(COLORS.dayGround, COLORS.nightGround, dark);
  const groundDark = mix(COLORS.dayGroundDark, COLORS.nightFog, dark);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = ground;
  ctx.fillRect(0, 84, VIEW.width, VIEW.height - 84);
  // A soft horizon line where the clearing meets the forest wall.
  ctx.fillStyle = groundDark;
  ctx.fillRect(0, 84, VIEW.width, 6);
  for (const dot of state.groundDots) {
    ctx.fillStyle = dot.shade > 0.5 ? groundDark : ground;
    circle(ctx, dot.x, dot.y, dot.r);
    ctx.fill();
  }
  // Dead trees stand at the edges, watching.
  for (const tree of state.deadTrees) {
    ctx.strokeStyle = mix('#5A4632', '#141824', dark);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(tree.x, tree.y + 26);
    ctx.lineTo(tree.x, tree.y - 18);
    ctx.moveTo(tree.x, tree.y - 2);
    ctx.lineTo(tree.x - 12, tree.y - 16);
    ctx.moveTo(tree.x, tree.y - 8);
    ctx.lineTo(tree.x + 11, tree.y - 22);
    ctx.stroke();
  }
}

function drawNodes(ctx, state, dark) {
  for (const node of state.nodes) {
    if (node.kind === 'log') {
      ctx.fillStyle = mix('#8A5A33', '#3A2E22', dark);
      roundedRect(ctx, node.x - 20, node.y - 8, 40, 16, 7);
      ctx.fill();
      ctx.fillStyle = mix('#C89B6A', '#6B5638', dark);
      circle(ctx, node.x + 20, node.y, 7);
      ctx.fill();
      ctx.fillStyle = mix('#8A5A33', '#3A2E22', dark);
      circle(ctx, node.x + 20, node.y, 3.5);
      ctx.fill();
      // Chop marks show how much of the log is left.
      ctx.strokeStyle = mix('#5A3A1E', '#241A10', dark);
      ctx.lineWidth = 2;
      for (let i = 0; i < 3 - node.hits; i++) {
        const cx = node.x - 12 + i * 10;
        ctx.beginPath();
        ctx.moveTo(cx - 3, node.y - 6);
        ctx.lineTo(cx + 3, node.y + 6);
        ctx.stroke();
      }
    } else if (node.kind === 'resin') {
      ctx.strokeStyle = mix('#4A5A34', '#20242E', dark);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(node.x, node.y + 10);
      ctx.lineTo(node.x, node.y - 14);
      ctx.stroke();
      ctx.fillStyle = mix(COLORS.dayLeaf, '#2E4A3A', dark);
      circle(ctx, node.x - 8, node.y - 10, 7);
      ctx.fill();
      circle(ctx, node.x + 8, node.y - 12, 7);
      ctx.fill();
      circle(ctx, node.x, node.y - 18, 8);
      ctx.fill();
      // The resin itself glows, day or night.
      const glow = ctx.createRadialGradient(node.x, node.y - 8, 1, node.x, node.y - 8, 14);
      glow.addColorStop(0, 'rgba(140, 255, 190, 0.95)');
      glow.addColorStop(1, 'rgba(140, 255, 190, 0)');
      ctx.fillStyle = glow;
      circle(ctx, node.x, node.y - 8, 14);
      ctx.fill();
    } else {
      // Mushroom cluster: a red cap that is easy to spot in the grass.
      for (const off of [-7, 0, 7]) {
        const mx = node.x + off;
        const my = node.y + (off === 0 ? 0 : 4);
        ctx.fillStyle = mix('#E8DCC0', '#8A8296', dark);
        ctx.fillRect(mx - 2, my - 2, 4, 8);
        ctx.fillStyle = mix('#D84A3A', '#7A2A26', dark);
        ctx.beginPath();
        ctx.arc(mx, my - 2, 7, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = mix('#FFFFFF', '#CFC8D8', dark);
        circle(ctx, mx - 3, my - 5, 1.4);
        ctx.fill();
        circle(ctx, mx + 3, my - 6, 1.2);
        ctx.fill();
      }
    }
  }
}

function drawFences(ctx, state, dark) {
  for (const fence of state.fences) {
    const worn = fence.hp < 15;
    ctx.fillStyle = mix(worn ? '#7A5A38' : '#9A6B3F', '#33291D', dark);
    roundedRect(ctx, fence.x - 18, fence.y - 16, 36, 7, 3);
    ctx.fill();
    roundedRect(ctx, fence.x - 18, fence.y - 4, 36, 7, 3);
    ctx.fill();
    ctx.fillRect(fence.x - 20, fence.y - 20, 5, 26);
    ctx.fillRect(fence.x + 15, fence.y - 20, 5, 26);
  }
}

function drawTorch(ctx, x, y, burn, dark) {
  const flicker = 1 + Math.sin((x + y) * 0.7) * 0.08;
  const glowR = RECIPES.torch.lightRadius * 0.55 * flicker;
  const glow = ctx.createRadialGradient(x, y - 14, 2, x, y - 14, glowR);
  glow.addColorStop(0, 'rgba(255, 201, 94, 0.5)');
  glow.addColorStop(1, 'rgba(255, 201, 94, 0)');
  ctx.fillStyle = glow;
  circle(ctx, x, y - 14, glowR);
  ctx.fill();
  ctx.fillStyle = mix('#6B4A2F', '#2E2418', dark);
  ctx.fillRect(x - 2.5, y - 12, 5, 16);
  ctx.fillStyle = COLORS.torchFlame;
  ctx.beginPath();
  ctx.moveTo(x, y - 26 * flicker);
  ctx.quadraticCurveTo(x + 6, y - 14, x, y - 8);
  ctx.quadraticCurveTo(x - 6, y - 14, x, y - 26 * flicker);
  ctx.fill();
  ctx.fillStyle = COLORS.torchGlow;
  ctx.beginPath();
  ctx.moveTo(x, y - 20 * flicker);
  ctx.quadraticCurveTo(x + 3.5, y - 12, x, y - 9);
  ctx.quadraticCurveTo(x - 3.5, y - 12, x, y - 20 * flicker);
  ctx.fill();
  if (burn < 8) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(x - 2.5, y - 12, 5, 16);
  }
}

function drawCampfire(ctx, state, dark) {
  const flick = Math.sin(state.time * 7) * 0.5 + Math.sin(state.time * 13) * 0.5;
  const glow = ctx.createRadialGradient(
    CAMPFIRE.x, CAMPFIRE.y - 8, 4,
    CAMPFIRE.x, CAMPFIRE.y - 8, CAMPFIRE.lightRadius * 0.7,
  );
  glow.addColorStop(0, 'rgba(255, 159, 28, 0.55)');
  glow.addColorStop(1, 'rgba(255, 159, 28, 0)');
  ctx.fillStyle = glow;
  circle(ctx, CAMPFIRE.x, CAMPFIRE.y - 8, CAMPFIRE.lightRadius * 0.7);
  ctx.fill();
  // Stone ring.
  ctx.fillStyle = mix('#8A8A8A', '#3A3F4A', dark);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    circle(ctx, CAMPFIRE.x + Math.cos(a) * 15, CAMPFIRE.y + Math.sin(a) * 8, 4.5);
    ctx.fill();
  }
  // Logs and flame.
  ctx.strokeStyle = mix('#5A3A1E', '#241A10', dark);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(CAMPFIRE.x - 9, CAMPFIRE.y + 4);
  ctx.lineTo(CAMPFIRE.x + 9, CAMPFIRE.y - 2);
  ctx.moveTo(CAMPFIRE.x + 9, CAMPFIRE.y + 4);
  ctx.lineTo(CAMPFIRE.x - 9, CAMPFIRE.y - 2);
  ctx.stroke();
  const h = 20 + flick * 3;
  ctx.fillStyle = COLORS.torchFlame;
  ctx.beginPath();
  ctx.moveTo(CAMPFIRE.x, CAMPFIRE.y - h);
  ctx.quadraticCurveTo(CAMPFIRE.x + 9, CAMPFIRE.y - 6, CAMPFIRE.x, CAMPFIRE.y + 2);
  ctx.quadraticCurveTo(CAMPFIRE.x - 9, CAMPFIRE.y - 6, CAMPFIRE.x, CAMPFIRE.y - h);
  ctx.fill();
  ctx.fillStyle = COLORS.torchGlow;
  ctx.beginPath();
  ctx.moveTo(CAMPFIRE.x, CAMPFIRE.y - h * 0.6);
  ctx.quadraticCurveTo(CAMPFIRE.x + 5, CAMPFIRE.y - 4, CAMPFIRE.x, CAMPFIRE.y + 2);
  ctx.quadraticCurveTo(CAMPFIRE.x - 5, CAMPFIRE.y - 4, CAMPFIRE.x, CAMPFIRE.y - h * 0.6);
  ctx.fill();
}

function drawTree(ctx, state, dark) {
  const light = state.treeLight / VITALS.lightMax;
  // The glow of the canopy is the health bar of the whole forest.
  const glowR = TREE.glowRadius * (0.6 + 0.4 * light);
  const glow = ctx.createRadialGradient(TREE.x, TREE.y - 40, 8, TREE.x, TREE.y - 40, glowR);
  glow.addColorStop(0, `rgba(255, 233, 168, ${0.55 * light + 0.1})`);
  glow.addColorStop(1, 'rgba(255, 233, 168, 0)');
  ctx.fillStyle = glow;
  circle(ctx, TREE.x, TREE.y - 40, glowR);
  ctx.fill();
  // Trunk.
  ctx.fillStyle = mix(COLORS.treeBark, '#33241A', dark);
  ctx.beginPath();
  ctx.moveTo(TREE.x - 20, TREE.y + 34);
  ctx.quadraticCurveTo(TREE.x - 26, TREE.y - 30, TREE.x - 12, TREE.y - 62);
  ctx.lineTo(TREE.x + 12, TREE.y - 62);
  ctx.quadraticCurveTo(TREE.x + 26, TREE.y - 30, TREE.x + 20, TREE.y + 34);
  ctx.closePath();
  ctx.fill();
  // Canopy: layered circles, brighter while the light holds.
  const leaf = mix(COLORS.treeLeaf, '#2E4A2E', dark);
  const leafBright = mix('#B5E39A', '#4A6A3E', dark);
  const canopy = [
    [TREE.x - 38, TREE.y - 58, 30],
    [TREE.x + 38, TREE.y - 58, 30],
    [TREE.x, TREE.y - 84, 36],
    [TREE.x - 18, TREE.y - 44, 26],
    [TREE.x + 18, TREE.y - 44, 26],
  ];
  for (const [cx, cy, r] of canopy) {
    ctx.fillStyle = leaf;
    circle(ctx, cx, cy, r);
    ctx.fill();
  }
  ctx.fillStyle = leafBright;
  circle(ctx, TREE.x - 10, TREE.y - 80, 12);
  ctx.fill();
  circle(ctx, TREE.x + 16, TREE.y - 66, 9);
  ctx.fill();
  // Fireflies of light drift in the canopy while it still glows.
  if (light > 0.05) {
    ctx.fillStyle = `rgba(255, 233, 168, ${0.8 * light})`;
    for (let i = 0; i < 6; i++) {
      const a = state.time * 0.6 + i * 1.05;
      const fx = TREE.x + Math.cos(a) * (18 + (i % 3) * 10);
      const fy = TREE.y - 60 + Math.sin(a * 1.3) * 14;
      circle(ctx, fx, fy, 1.8);
      ctx.fill();
    }
  }
}

function drawWisps(ctx, state) {
  for (const w of state.wisps) {
    const bob = Math.sin(w.wobble * 2) * 2;
    ctx.fillStyle = 'rgba(36, 31, 51, 0.9)';
    circle(ctx, w.x, w.y + bob, 13);
    ctx.fill();
    circle(ctx, w.x - 8, w.y + 6 + bob, 8);
    ctx.fill();
    circle(ctx, w.x + 8, w.y + 6 + bob, 8);
    ctx.fill();
    // Two white eyes, and nothing else: that is what makes them scary.
    ctx.fillStyle = COLORS.wispEye;
    circle(ctx, w.x - 4.5, w.y - 2 + bob, 2.2);
    ctx.fill();
    circle(ctx, w.x + 4.5, w.y - 2 + bob, 2.2);
    ctx.fill();
    ctx.fillStyle = COLORS.wispBody;
    circle(ctx, w.x - 4.5, w.y - 2 + bob, 1);
    ctx.fill();
    circle(ctx, w.x + 4.5, w.y - 2 + bob, 1);
    ctx.fill();
  }
}

function drawPlayer(ctx, state, dark) {
  const p = state.player;
  const blink = p.hurtT > 0 && Math.floor(state.time * 12) % 2 === 0;
  if (blink) return; // Hurt flash: Rook flickers for a beat after a hit.
  const facing = Math.cos(p.face) >= 0 ? 1 : -1;
  // Cloak.
  ctx.fillStyle = mix(COLORS.cloak, '#2E4A38', dark);
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - 16);
  ctx.quadraticCurveTo(p.x + 13, p.y - 2, p.x + 10, p.y + 13);
  ctx.lineTo(p.x - 10, p.y + 13);
  ctx.quadraticCurveTo(p.x - 13, p.y - 2, p.x, p.y - 16);
  ctx.fill();
  ctx.fillStyle = mix(COLORS.cloakDark, '#22382B', dark);
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - 16);
  ctx.lineTo(p.x + 4, p.y + 13);
  ctx.lineTo(p.x - 4, p.y + 13);
  ctx.closePath();
  ctx.fill();
  // Hooded head.
  ctx.fillStyle = mix(COLORS.cloak, '#2E4A38', dark);
  circle(ctx, p.x, p.y - 18, 9);
  ctx.fill();
  ctx.fillStyle = mix('#E8C9A0', '#8A7A66', dark);
  circle(ctx, p.x + facing * 3, p.y - 17, 5.5);
  ctx.fill();
  // The little lantern on Rook's back, always lit.
  ctx.fillStyle = COLORS.torchGlow;
  circle(ctx, p.x - facing * 11, p.y - 6, 3.4);
  ctx.fill();
  ctx.strokeStyle = mix('#6B4A2F', '#2E2418', dark);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(p.x - facing * 8, p.y - 12);
  ctx.lineTo(p.x - facing * 11, p.y - 9);
  ctx.stroke();
  // The swing: a bright arc while the lantern sweeps.
  if (p.swingT > 0) {
    const progress = 1 - p.swingT / PLAYER.swingCooldown;
    const start = p.swingAngle - 1.1 + progress * 1.6;
    ctx.strokeStyle = 'rgba(255, 201, 94, 0.9)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.swingReach * 0.8, start, start + 0.9);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 233, 168, 0.5)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.swingReach * 0.8, start, start + 0.5);
    ctx.stroke();
  }
}

function drawFloaters(ctx, state) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 14px system-ui, sans-serif';
  for (const f of state.floaters) {
    const alpha = 1 - f.t / f.life;
    ctx.fillStyle = `rgba(255, 240, 180, ${alpha})`;
    ctx.fillText(f.text, f.x, f.y - f.t * 26);
  }
}

// Night falls as a sheet of dark with holes cut where the light is.
function drawNight(ctx, state, dark) {
  if (dark <= 0.01) return;
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = VIEW.width;
    lightCanvas.height = VIEW.height;
  }
  const lctx = lightCanvas.getContext('2d');
  lctx.clearRect(0, 0, VIEW.width, VIEW.height);
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = `rgba(9, 13, 34, ${0.62 * dark})`;
  lctx.fillRect(0, 0, VIEW.width, VIEW.height);
  lctx.globalCompositeOperation = 'destination-out';
  const holes = [
    { x: CAMPFIRE.x, y: CAMPFIRE.y - 8, r: CAMPFIRE.lightRadius },
    { x: TREE.x, y: TREE.y - 40, r: TREE.glowRadius * 0.9 },
    { x: state.player.x, y: state.player.y, r: 90 },
  ];
  for (const torch of state.torches) {
    holes.push({ x: torch.x, y: torch.y - 14, r: RECIPES.torch.lightRadius });
  }
  for (const hole of holes) {
    const g = lctx.createRadialGradient(hole.x, hole.y, 4, hole.x, hole.y, hole.r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.75, 'rgba(0,0,0,0.85)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(hole.x, hole.y, hole.r, 0, Math.PI * 2);
    lctx.fill();
  }
  ctx.drawImage(lightCanvas, 0, 0);
}

function bar(ctx, x, y, w, h, frac, fill, empty) {
  ctx.fillStyle = empty;
  roundedRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  if (frac > 0.005) {
    ctx.fillStyle = fill;
    roundedRect(ctx, x, y, Math.max(h, w * frac), h, h / 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 1;
  roundedRect(ctx, x, y, w, h, h / 2);
  ctx.stroke();
}

function drawHud(ctx, state) {
  const panel = COLORS.hudPanel;
  const edge = COLORS.hudEdge;
  ctx.textBaseline = 'middle';

  // Top-left: health and hunger.
  ctx.fillStyle = panel;
  roundedRect(ctx, 12, 10, 300, 48, 9);
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1.5;
  roundedRect(ctx, 12, 10, 300, 48, 9);
  ctx.stroke();
  ctx.fillStyle = '#FFE9A8';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Health', 22, 26);
  bar(ctx, 78, 18, 150, 13, state.health / VITALS.healthMax,
    state.health > 30 ? '#7AC74F' : '#D84A3A', 'rgba(0,0,0,0.55)');
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(`${Math.ceil(state.health)}/100`, 236, 26);
  ctx.fillStyle = '#FFE9A8';
  ctx.fillText('Hunger', 22, 46);
  bar(ctx, 78, 38, 150, 13, state.hunger / VITALS.hungerMax,
    state.hunger > 30 ? '#FFC95E' : '#D84A3A', 'rgba(0,0,0,0.55)');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(`${Math.ceil(state.hunger)}/100`, 236, 46);

  // Top-right: the tree's light and the clock.
  ctx.fillStyle = panel;
  roundedRect(ctx, VIEW.width - 312, 10, 300, 48, 9);
  ctx.fill();
  ctx.strokeStyle = edge;
  roundedRect(ctx, VIEW.width - 312, 10, 300, 48, 9);
  ctx.stroke();
  ctx.fillStyle = '#FFE9A8';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Cahaya', VIEW.width - 302, 26);
  bar(ctx, VIEW.width - 246, 18, 130, 13, state.treeLight / VITALS.lightMax,
    '#FFE9A8', 'rgba(0,0,0,0.55)');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(`${Math.ceil(state.treeLight)}`, VIEW.width - 108, 26);
  const phaseName = state.phase === 'day' ? 'Siang' : 'Malam';
  const left = Math.ceil(
    (state.phase === 'day' ? DAY_LENGTH : NIGHT_LENGTH) - state.phaseT,
  );
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${phaseName} ${state.day} — ${left} dtk`, VIEW.width - 22, 46);

  // Bottom-left: five inventory slots, icon plus count.
  const slotSize = 46;
  const gap = 6;
  const totalW = SLOTS.length * slotSize + (SLOTS.length - 1) * gap;
  const startX = 12;
  const startY = VIEW.height - slotSize - 12;
  for (let i = 0; i < SLOTS.length; i++) {
    const key = SLOTS[i];
    const x = startX + i * (slotSize + gap);
    ctx.fillStyle = panel;
    roundedRect(ctx, x, startY, slotSize, slotSize, 8);
    ctx.fill();
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1.2;
    roundedRect(ctx, x, startY, slotSize, slotSize, 8);
    ctx.stroke();
    drawSlotIcon(ctx, key, x + slotSize / 2, startY + 17);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`x${state.inv[key]}`, x + slotSize / 2, startY + 38);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD gerak · E kumpul · 1 Obor · 2 Pagar · F masak · 3/4 makan · Klik ayun',
    startX, startY - 8);

  // The banner: one big line in the middle when the phase turns.
  if (state.bannerT > 0 && state.banner) {
    const alpha = Math.min(1, state.bannerT);
    ctx.fillStyle = `rgba(0, 0, 0, ${0.35 * alpha})`;
    ctx.fillRect(0, VIEW.height / 2 - 34, VIEW.width, 52);
    ctx.fillStyle = `rgba(255, 233, 168, ${alpha})`;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.banner, VIEW.width / 2, VIEW.height / 2 - 7);
  }

  // Toasts last, on top of everything: a "+1 Kayu" must never hide
  // behind the phase banner when both are up at once.
  ctx.textAlign = 'center';
  ctx.font = 'bold 14px system-ui, sans-serif';
  state.toasts.forEach((toast, i) => {
    const alpha = toast.t > toast.life - 0.5 ? (toast.life - toast.t) / 0.5 : 1;
    const y = 74 + i * 24;
    ctx.fillStyle = `rgba(43, 28, 16, ${0.88 * alpha})`;
    const w = ctx.measureText(toast.text).width + 24;
    roundedRect(ctx, VIEW.width / 2 - w / 2, y - 11, w, 22, 11);
    ctx.fill();
    ctx.fillStyle = `rgba(255, 233, 168, ${alpha})`;
    ctx.fillText(toast.text, VIEW.width / 2, y + 1);
  });
}

function drawSlotIcon(ctx, key, cx, cy) {
  if (key === 'wood') {
    ctx.fillStyle = '#8A5A33';
    roundedRect(ctx, cx - 11, cy - 4, 22, 9, 4);
    ctx.fill();
    ctx.fillStyle = '#C89B6A';
    circle(ctx, cx + 11, cy, 4);
    ctx.fill();
  } else if (key === 'resin') {
    ctx.fillStyle = '#8CFFBE';
    circle(ctx, cx - 5, cy + 2, 4);
    ctx.fill();
    circle(ctx, cx + 5, cy - 2, 4);
    ctx.fill();
    circle(ctx, cx, cy - 6, 3);
    ctx.fill();
  } else if (key === 'mushroom') {
    ctx.fillStyle = '#E8DCC0';
    ctx.fillRect(cx - 2, cy - 1, 4, 7);
    ctx.fillStyle = '#D84A3A';
    ctx.beginPath();
    ctx.arc(cx, cy - 1, 7, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
  } else if (key === 'roast') {
    ctx.fillStyle = '#B06A2E';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 1, 9, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#D84A3A';
    circle(ctx, cx - 3, cy - 2, 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#6B4A2F';
    ctx.fillRect(cx - 1.5, cy - 4, 3, 12);
    ctx.fillStyle = COLORS.torchFlame;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 12);
    ctx.quadraticCurveTo(cx + 4, cy - 5, cx, cy - 3);
    ctx.quadraticCurveTo(cx - 4, cy - 5, cx, cy - 12);
    ctx.fill();
  }
}

function overlay(ctx, title, lines, hint) {
  ctx.fillStyle = 'rgba(10, 12, 26, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFE9A8';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(title, VIEW.width / 2, 150);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '16px system-ui, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillText(line, VIEW.width / 2, 210 + i * 26);
  });
  ctx.fillStyle = '#FFC95E';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText(hint, VIEW.width / 2, 210 + lines.length * 26 + 30);
}

export function draw(state, ctx) {
  const dark = darknessOf(state);
  drawGround(ctx, state, dark);
  drawNodes(ctx, state, dark);
  drawFences(ctx, state, dark);
  drawCampfire(ctx, state, dark);
  for (const torch of state.torches) {
    drawTorch(ctx, torch.x, torch.y, torch.burn, dark);
  }
  drawTree(ctx, state, dark);
  drawWisps(ctx, state);
  drawPlayer(ctx, state, dark);
  drawNight(ctx, state, dark);

  if (state.status === 'title') {
    overlay(ctx, 'LUMENBARK', [
      'Penjaga Cahaya Terakhir',
      '',
      'Siang: kumpulkan Kayu, Resin, dan Jamur. Buat Obor dan Pagar.',
      'Masak Jamur di Api Unggun. Malam: Shadewisp datang memadamkan cahaya.',
      'Ayunkan lentera dengan klik mouse. Bertahanlah 3 malam.',
      '',
      'WASD gerak · E kumpul · 1 Obor (3 Kayu + 2 Resin) · 2 Pagar (4 Kayu)',
      'F masak di api · 3 makan Jamur · 4 makan Panggang · Klik ayun lentera',
    ], 'Tekan Enter untuk mulai');
    return;
  }

  drawHud(ctx, state);

  // Floaters last, on top of the night sheet and the phase banner:
  // a "Terusir!" over a wisp must stay readable at night and never
  // hide behind the banner strip.
  drawFloaters(ctx, state);

  if (state.status === 'win') {
    overlay(ctx, 'HUTAN SELAMAT!', [
      `Rook menjaga cahaya Lumenbark melewati ${NIGHTS_TO_WIN} malam.`,
      `Dikumpulkan: ${state.stats.gathered} · Dibangun: ${state.stats.built} · Shadewisp diusir: ${state.stats.banished}`,
    ], 'Tekan R untuk bermain lagi');
  } else if (state.status === 'lose') {
    const reason =
      state.loseReason === 'light'
        ? 'Cahaya Lumenbark padam — hutan jadi gelap.'
        : 'Rook tumbang — Shadewisp menang.';
    overlay(ctx, 'GAME OVER', [
      reason,
      `Bertahan sampai Hari ${state.day}, ${state.phase === 'day' ? 'Siang' : 'Malam'}.`,
      `Dikumpulkan: ${state.stats.gathered} · Dibangun: ${state.stats.built} · Shadewisp diusir: ${state.stats.banished}`,
    ], 'Tekan R untuk coba lagi');
  }
}
