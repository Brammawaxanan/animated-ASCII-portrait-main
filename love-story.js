(() => {
  "use strict";
  const intro = [
    "You are not just my love; you are my entire world.",
    "Without you, I may breathe, but I would never truly feel alive.",
    "In every lifetime, my soul would choose you, only you, forever.",
    "Sathu — My Ammu."
  ];
  const scenes = [
    ...intro.map((text, i) => ({ text, duration: [5200, 6200, 6500, 4800][i] })),
    ...window.photoFrames.map((photo, i) => ({ photo, label: 'Portrait ' + (i + 1), duration: 5000 })),
    { text: "I love you Ammu", duration: Infinity }
  ];
  const canvas = document.querySelector('#portrait');
  const ctx = canvas.getContext('2d');
  const styles = getComputedStyle(document.documentElement);
  const theme = name => styles.getPropertyValue('--' + name).trim();
  const letterShades = ['petal', 'rose', 'candlelight', 'rose-muted'].map(theme);
  const candlelight = theme('candlelight');
  const rose = theme('rose');
  const stars = theme('rose-muted');
  let backdrop;
  const caption = document.querySelector('#caption');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const ramp = '.:,-=+ioax%#@';
  const transitionDuration = () => scenes[index].photo || scenes[index - 1]?.photo ? 2800 : 2100;
  const bloom = document.createElement('canvas');
  const bloomPen = bloom.getContext('2d');
  const grainTile = document.createElement('canvas');
  grainTile.width = grainTile.height = 128;
  const grainPen = grainTile.getContext('2d');
  const noise = grainPen.createImageData(128, 128);
  for (let i = 0; i < noise.data.length; i += 4) {
    const shade = Math.random() * 255;
    noise.data[i] = noise.data[i + 1] = noise.data[i + 2] = shade;
    noise.data[i + 3] = 255;
  }
  grainPen.putImageData(noise, 0, 0);
  const grain = ctx.createPattern(grainTile, 'repeat');
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0, active: false, strength: 0 };
  const ripples = [];
  let width, height, ratio, current, previous, index = 0, elapsed = 0, last = null;
  const ease = t => t * t * (3 - 2 * t);
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

  function cropOffset(view, image, bounds, focus, anchor) {
    const target = view * anchor - image * focus;
    const low = Math.max(view - image, -bounds[0] * image);
    const high = Math.min(0, view - bounds[1] * image);
    return low <= high ? clamp(target, low, high) : clamp(target, view - image, 0);
  }

  function photoCells(photo) {
    const rgb = atob(photo.rgb);
    const h = Math.max(height, width / photo.aspect);
    const w = h * photo.aspect;
    const faces = photo.faces || [];
    const boxes = faces.map(face => face.box);
    const xBounds = boxes.length ? [
      Math.min(...boxes.map(([x, , fw]) => x - fw * .55)),
      Math.max(...boxes.map(([x, , fw]) => x + fw * .55))
    ] : [0, 1];
    const yBounds = boxes.length ? [
      Math.min(...boxes.map(([, y, , fh]) => y - fh * .58)),
      Math.max(...boxes.map(([, y, , fh]) => y + fh * .52))
    ] : [0, 1];
    const [focusX, focusY] = photo.focus || [
      (xBounds[0] + xBounds[1]) / 2, (yBounds[0] + yBounds[1]) / 2
    ];
    const left = cropOffset(width, w, xBounds, focusX, .5);
    const top = cropOffset(height, h, yBounds, focusY, boxes.length ? .46 : .5);
    // Sample only the visible crop and cap glyph count on large displays.
    const size = Math.max(8, Math.sqrt(width * height / 16000 / .6));
    const cols = Math.ceil(width / (size * .6)), rows = Math.ceil(height / size);
    const dx = width / cols, dy = height / rows;
    const eyes = faces.flatMap(face => [face.left, face.right].filter(Boolean)).map(
      ([x, y, ew, eh]) => ({
        x: left + x * w, y: top + y * h,
        rx: Math.max(dx, ew * w * .63), ry: Math.max(dy * .72, eh * h * .75)
      })
    );
    const faceZones = faces.map(({ box: [x, y, fw, fh] }) => ({ x, y, fw, fh }));
    const cells = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const x = (col + .5) * dx, y = (row + .5) * dy;
        const u = (x - left) / w, v = (y - top) / h;
        const sourceCol = clamp(Math.floor(u * photo.cols), 0, photo.cols - 1);
        const sourceRow = clamp(Math.floor(v * photo.rows), 0, photo.rows - 1);
        const k = 3 * (sourceRow * photo.cols + sourceCol);
        const r = rgb.charCodeAt(k), g = rgb.charCodeAt(k+1), b = rgb.charCodeAt(k+2);
        const luma = (.299*r + .587*g + .114*b) / 255;
        // Keep the original colour in highlights and tint the darker glyphs burgundy.
        const tint = .24 * (1 - luma);
        const color = 'rgb(' + [r, g, b].map((value, channel) => {
          const lit = 24 + 231 * (value / 255) ** .85;
          return Math.round(lit * (1 - tint) + [111, 40, 68][channel] * tint);
        }).join(',') + ')';
        const eye = eyes.find(e => ((x - e.x) / e.rx)**2 + ((y - e.y) / e.ry)**2 < 1);
        const hair = !eye && luma < .34 && faceZones.some(f =>
          Math.abs(u - f.x) < f.fw * 1.08 && v > f.y - f.fh * .91 && v < f.y + f.fh * .87 &&
          ((u - f.x) / (f.fw * .53))**2 + ((v - f.y) / (f.fh * .53))**2 > 1
        );
        const strand = Math.floor((col + Math.sin(row * .08) * 2.5) / 2);
        cells.push({
          x, y, col, row, eye, hair, color,
          ch: ramp[Math.round(Math.sqrt(luma) * (ramp.length - 1))],
          phase: strand * 2.39996 - row * .09,
          swing: strand % 4 === 0 ? dx * 1.9 : dx * .32,
          breath: ease(clamp((v - .47) / .53, 0, 1)),
          edge: clamp(Math.min(x, y, width - x, height - y) / 28, 0, 1)
        });
      }
    }
    return { cells, grid: cells.slice(), cols, size, photo: true };
  }

  // Typeset into a mask, then replace the ink itself with tiny ASCII glyphs.
  function letterCells(value) {
    const mask = document.createElement('canvas');
    mask.width = width; mask.height = height;
    const pen = mask.getContext('2d', {willReadFrequently:true});
    const short = value.length < 22;
    let size = Math.min(short ? 105 : 74, width * (short ? .104 : .087), height*.14);
    let lines;
    do {
      pen.font = 'bold ' + size + 'px Georgia, serif';
      lines = [''];
      for (const word of value.split(' ')) {
        const i = lines.length-1, line = [lines[i],word].filter(Boolean).join(' ');
        if (lines[i] && pen.measureText(line).width > width*.84) lines.push(word);
        else lines[i] = line;
      }
      if (lines.length*size*1.3 <= height*.67 || size < 16) break;
      size *= .9;
    } while (true);
    pen.fillStyle = '#fff'; pen.textAlign = 'center'; pen.textBaseline = 'middle';
    lines.forEach((line,i) => pen.fillText(line,width/2,height/2-12+(i-(lines.length-1)/2)*size*1.3));
    const pixels = pen.getImageData(0,0,width,height).data;
    const step = Math.max(2,Math.round(size/19)), cells = [];
    for (let y=0;y<height;y+=step) for (let x=0;x<width;x+=step) {
      if (pixels[(y*width+x)*4+3]<70) continue;
      const k = cells.length;
      cells.push({x,y,ch:'*+x@#%'[(x+y+k)%6],color:letterShades[k%4]});
    }
    return { cells, size:step*1.58 };
  }

  function prepare(scene) {
    const layer = scene.photo ? photoCells(scene.photo) : letterCells(scene.text);
    const sheet = document.createElement('canvas');
    sheet.width=canvas.width; sheet.height=canvas.height;
    const pen=sheet.getContext('2d');
    pen.scale(ratio,ratio);
    setFont(pen,layer.size);
    for (const p of layer.cells) {
      pen.fillStyle=p.color; pen.fillText(p.ch,p.x,p.y);
    }
    // Shuffle destinations so adjacent letters break into independent swarms.
    let seed=1979;
    for (let i=layer.cells.length-1;i>0;i--) {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const j=seed%(i+1);
      [layer.cells[i],layer.cells[j]]=[layer.cells[j],layer.cells[i]];
    }
    return {...layer,sheet};
  }
  function setFont(pen,size) {
    pen.font='bold '+size+'px monospace'; pen.textAlign='center'; pen.textBaseline='middle';
  }
  function resize() {
    width=Math.max(1,innerWidth); height=Math.max(1,innerHeight);
    ratio=Math.min(devicePixelRatio || 1,2);
    canvas.width=Math.round(width*ratio); canvas.height=Math.round(height*ratio);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    backdrop = ctx.createRadialGradient(width * .5, height * .46, 0, width * .5, height * .46, Math.hypot(width, height) * .53);
    backdrop.addColorStop(0, theme('burgundy'));
    backdrop.addColorStop(1, theme('night'));
    bloom.width = Math.ceil(width / 3);
    bloom.height = Math.ceil(height / 3);
    previous=index && elapsed<transitionDuration() ? prepare(scenes[index-1]) : null;
    current=prepare(scenes[index]);
  }

  function interaction(now) {
    pointer.x += (pointer.targetX - pointer.x) * .17;
    pointer.y += (pointer.targetY - pointer.y) * .17;
    pointer.strength += ((pointer.active ? 1 : 0) - pointer.strength) * .09;
    while (ripples.length && now - ripples[0].time > 1550) ripples.shift();
    return {
      time: now / 1000,
      radius: clamp(height * .22, 95, 250),
      rings: ripples.map(r => ({
        x: r.x, y: r.y, radius: (now - r.time) * .44, strength: 1 - (now - r.time) / 1550
      }))
    };
  }

  function glyph(ch, color, x, y, effects, edge = 1) {
    if (x < -32 || y < -32 || x > width + 32 || y > height + 32) return;
    let glow = 0;
    if (pointer.strength > .012) {
      const dx = x - pointer.x, dy = y - pointer.y;
      const d2 = dx * dx + dy * dy, r2 = effects.radius ** 2;
      if (d2 < r2) {
        const d = Math.sqrt(d2) || 1;
        const strength = (1 - d2 / r2)**2 * pointer.strength;
        const wave = Math.sin(d * .09 - effects.time * 6);
        const push = wave * strength * 7 * edge;
        x += dx / d * push;
        y += dy / d * push;
        glow = Math.max(0, wave) * strength * .8;
      }
    }
    for (const ring of effects.rings) {
      const dx = x - ring.x, dy = y - ring.y;
      const d = Math.hypot(dx, dy) || 1;
      const band = 1 - Math.abs(d - ring.radius) / 48;
      if (band <= 0) continue;
      const power = band * band * ring.strength;
      x += dx / d * power * 13 * edge;
      y += dy / d * power * 13 * edge;
      glow = Math.max(glow, power);
    }
    ctx.fillStyle = glow > .36 ? candlelight : color;
    ctx.fillText(ch, x, y);
  }

  function drawPortrait(layer, effects) {
    if (!layer.photo) {
      setFont(ctx, layer.size);
      const settle = ease(clamp((elapsed - transitionDuration()) / 900, 0, 1));
      const amplitude = Math.min(3.2, height * .004) * settle;
      for (const p of layer.cells) {
        const phase = p.x / width * Math.PI * 2 + p.y * .003;
        const y = p.y + Math.sin(effects.time * 1.15 + phase) * amplitude;
        const x = p.x + Math.sin(effects.time * .7 + phase) * amplitude * .23;
        glyph(p.ch, p.color, x, y, effects);
      }
      return;
    }
    setFont(ctx, layer.size);
    const t = effects.time;
    const breath = Math.sin(t * 1.25);
    const settled = Math.max(0, elapsed - transitionDuration());
    const hold = scenes[index].duration - transitionDuration();
    const zoom = 1 + .018 * Math.sin(Math.PI * clamp(settled / hold, 0, 1)) ** 2;
    const cycle = (t + index * .83) % 4.6;
    const blink = cycle < .24 ? Math.sin(cycle / .24 * Math.PI) : 0;
    const gazeX = Math.round(clamp((pointer.x - width / 2) / 180, -1, 1) * pointer.strength);
    const gazeY = Math.round(clamp((pointer.y - height / 2) / 210, -1, 1) * pointer.strength);
    for (const p of layer.grid) {
      const sway = p.hair ? (.5 + .5 * Math.sin(t * 1.8 + p.phase))**2 * p.swing : 0;
      const x = width / 2 + (p.x - width / 2) * zoom +
        (sway + (p.x - width / 2) * .006 * breath * p.breath) * p.edge;
      const y = height / 2 + (p.y - height / 2) * zoom -
        (3.2 * breath * p.breath + sway * .13) * p.edge;
      let sample = p, lid = false;
      if (p.eye) {
        const col = p.col - gazeX;
        const shifted = col >= 0 && col < layer.cols
          ? layer.grid[(p.row - gazeY) * layer.cols + col] : null;
        if (shifted?.eye === p.eye) sample = shifted;
        lid = blink > .16 && (p.y - p.eye.y) / p.eye.ry < blink * 2.2 - 1;
        if (lid) sample = layer.grid[(p.row - 2) * layer.cols + p.col] || p;
      }
      const shimmer = (p.col * 73 + p.row * 47 + Math.floor(t * 4) * 31) % 521 === 0;
      glyph(lid ? '-' : sample.ch, shimmer ? rose : sample.color, x, y, effects, p.edge);
    }
  }

  function drawLens(effects) {
    bloomPen.drawImage(canvas, 0, 0, bloom.width, bloom.height);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = .26;
    ctx.filter = 'blur(5px)';
    ctx.drawImage(bloom, 0, 0, width, height);
    ctx.restore();

    const vignette = ctx.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, Math.hypot(width, height) / 2);
    vignette.addColorStop(.28, 'transparent');
    vignette.addColorStop(1, 'rgba(14, 8, 15, .72)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
    if (pointer.strength > .012) {
      const light = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, effects.radius * 1.25);
      light.addColorStop(0, 'rgba(255, 171, 202, ' + pointer.strength * .17 + ')');
      light.addColorStop(1, 'transparent');
      ctx.fillStyle = light;
      ctx.fillRect(0, 0, width, height);
    }
    ctx.save();
    ctx.globalAlpha = .12;
    ctx.globalCompositeOperation = 'soft-light';
    ctx.translate(Math.floor(effects.time * 17) % 128, Math.floor(effects.time * 11) % 128);
    ctx.fillStyle = grain;
    ctx.fillRect(-128, -128, width + 128, height + 128);
    ctx.restore();
  }

  function swarm(progress, effects) {
    const from = previous?.cells || [];
    const to = current.cells;
    const total = Math.max(from.length, to.length);
    const span = Math.min(width, height);
    const blend = ease(progress);
    setFont(ctx, (previous?.size || current.size) * (1 - blend) + current.size * blend);

    for (let i = 0; i < total; i++) {
      const a = from[i], b = to[i];
      // Small timing differences make the characters lift and land in waves.
      const delay = (i * 73 % 157) / 156 * .17;
      const t = ease(clamp((progress - delay) / .83, 0, 1));
      const angle = i * 2.39996 + t * 1.15;
      const radius = span * (.035 + .12 * ((i * 31 % 131) / 130));
      const vx = Math.cos(angle) * radius, vy = Math.sin(angle) * radius;
      const arc = Math.sin(Math.PI * t) ** 2;
      const sx = a?.x ?? b.x + vx, sy = a?.y ?? b.y + vy;
      const ex = b?.x ?? a.x + vx, ey = b?.y ?? a.y + vy;
      const x = sx + (ex - sx) * t + vx * arc;
      const y = sy + (ey - sy) * t + vy * arc;
      const reveal = ease(clamp((t - .32) / .36, 0, 1));
      const out = b ? 1 - reveal : 1 - t;
      const incoming = a ? reveal : t;
      if (a && out > 0) {
        ctx.globalAlpha = out;
        glyph(a.ch, a.color, x, y, effects, a.edge);
      }
      if (b && incoming > 0) {
        ctx.globalAlpha = incoming;
        glyph(b.ch, b.color, x, y, effects, b.edge);
      }
    }
    ctx.globalAlpha=1;
  }
  function frame(now) {
    if (last!==null) elapsed+=now-last;
    last=now;
    if (elapsed>=scenes[index].duration) {
      elapsed-=scenes[index].duration;
      previous=current; current=prepare(scenes[++index]);
      caption.textContent=scenes[index].text || scenes[index].label;
    }
    ctx.fillStyle=backdrop; ctx.fillRect(0,0,width,height);
    // Sparse drifting characters leave the silhouette and lettering clear.
    ctx.font='10px monospace'; ctx.textAlign='center'; ctx.fillStyle=stars;
    const clock=reduced.matches ? 0 : now*.0001;
    for (let i=0;i<58;i++) {
      ctx.globalAlpha=.3+.24*Math.cos(i+clock);
      ctx.fillText(i%6 ? '.' : '+',((i*.618034+clock*.01)%1)*width,((i*.38171+clock*.012)%1)*height);
    }
    ctx.globalAlpha=1;
    const effects = interaction(now);
    const transition = transitionDuration();
    if (elapsed<transition && !reduced.matches) swarm(elapsed/transition, effects);
    else {
      previous=null;
      if (reduced.matches) ctx.drawImage(current.sheet, 0, 0, width, height);
      else drawPortrait(current, effects);
    }
    if (!reduced.matches) drawLens(effects);
    requestAnimationFrame(frame);
  }
  resize();
  window.addEventListener('resize',resize);
  document.addEventListener('visibilitychange',()=>{last=null});
  function movePointer(event) {
    if (!pointer.active && pointer.strength < .05) {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    }
    pointer.targetX = event.clientX;
    pointer.targetY = event.clientY;
    pointer.active = true;
  }
  canvas.addEventListener('pointermove', movePointer);
  canvas.addEventListener('pointerleave', () => { pointer.active = false; });
  canvas.addEventListener('pointerdown', event => {
    if (reduced.matches) return;
    movePointer(event);
    ripples.push({ x: event.clientX, y: event.clientY, time: performance.now() });
    if (ripples.length > 5) ripples.shift();
  });
  canvas.addEventListener('pointerup', event => {
    if (event.pointerType === 'touch') pointer.active = false;
  });
  window.addEventListener('blur', () => { pointer.active = false; });
  const music = document.querySelector('.music');
  const title = document.querySelector('#song-title');
  const controls = document.querySelector('#music-controls');
  let hovering = false;
  let opened = false;
  function showControls() {
    const expanded = hovering || opened;
    controls.hidden = !expanded;
    title.setAttribute('aria-expanded', String(expanded));
  }
  music.addEventListener('pointerenter', event => {
    if (event.pointerType === 'touch') return;
    hovering = true;
    showControls();
  });
  music.addEventListener('pointerleave', () => {
    hovering = false;
    showControls();
  });
  title.addEventListener('click', event => {
    if (hovering && event.detail > 0 && event.pointerType !== 'touch') return;
    opened = !opened;
    showControls();
  });
  music.addEventListener('focusout', event => {
    if (music.contains(event.relatedTarget)) return;
    opened = false;
    showControls();
  });
  music.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || controls.hidden) return;
    hovering = opened = false;
    title.focus();
    showControls();
  });

  const song=document.querySelector('#song'), play=document.querySelector('#play');
  const down=document.querySelector('#down'), up=document.querySelector('#up');
  const startStory = document.querySelector('#start-story');
  const musicStatus = document.querySelector('#music-status');
  let startRequested = false;
  let storyStarted = false;
  let stopped=false;
  function beginStory() {
    if (storyStarted || !startRequested) return;
    storyStarted = true;
    document.querySelector('#intro-page').hidden = true;
    music.hidden = false;
    caption.textContent = intro[0];
    requestAnimationFrame(frame);
  }
  function musicUnavailable() {
    musicStatus.textContent = 'Music could not load.';
    musicStatus.hidden = false;
    if (startRequested) beginStory();
  }
  function sync() {
    play.textContent=song.paused ? '▶' : '■';
    play.title=song.paused ? 'Play music' : 'Stop music';
    play.setAttribute('aria-label',play.title);
    document.querySelector('#level').textContent=Math.round(song.volume*100)+'%';
    down.disabled=song.volume===0; up.disabled=song.volume===1;
  }
  function start() {
    startRequested = true;
    // Keep play() synchronous with the click so it has browser user activation.
    song.play().then(() => {
      musicStatus.hidden = true;
      beginStory();
    }).catch(error => {
      sync();
      if (error.name === 'NotAllowedError') {
        if (!storyStarted) startStory.hidden = false;
      } else if (error.name !== 'AbortError') {
        musicUnavailable();
      }
    });
  }
  song.volume=.5;
  song.addEventListener('play',sync); song.addEventListener('pause',sync);
  song.addEventListener('playing', beginStory);
  song.addEventListener('error', musicUnavailable);
  startStory.addEventListener('click', start);
  play.onclick=()=>{
    if (song.paused) {stopped=false; start();}
    else {stopped=true; song.pause(); song.currentTime=0;}
  };
  function volume(delta) {
    song.volume=Math.min(1,Math.max(0,Math.round((song.volume+delta)*10)/10));
    sync();
  }
  down.onclick=()=>volume(-.1); up.onclick=()=>volume(.1);
  document.addEventListener('click',event=>{
    if (opened && !music.contains(event.target)) {
      opened = false;
      showControls();
    }
    if (storyStarted && !stopped && song.paused && !song.error && event.target!==play && event.target!==startStory) start();
  });
  sync();
})();
