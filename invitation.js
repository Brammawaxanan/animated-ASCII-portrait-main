(() => {
  "use strict";
  const page = document.querySelector('#intro-page');
  const canvas = document.querySelector('#invitation-art');
  const ctx = canvas.getContext('2d');
  const styles = getComputedStyle(document.documentElement);
  const color = name => styles.getPropertyValue('--' + name).trim();
  const button = document.querySelector('#start-story');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = { x: -1000, y: -1000 };
  let width, height, cells = [], hovered = false;
  let scale, backdrop;
  const sparkle = color('rose-muted');
  const buttonHighlight = color('candlelight');
  const letters = '.:+*x%#@';
  function build() {
    width = innerWidth; height = innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = width * dpr; canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // The design uses the entire viewport, with type sized for its shorter edge.
    backdrop = ctx.createRadialGradient(width*.5,height*.48,0,width*.5,height*.48,Math.max(width,height)*.65);
    backdrop.addColorStop(0,color('burgundy'));
    backdrop.addColorStop(1,color('night'));
    scale = Math.min(1, 1440 / width);
    const artWidth = Math.round(width * scale);
    const artHeight = Math.round(height * scale);
    const mask = document.createElement('canvas');
    mask.width = artWidth; mask.height = artHeight;
    const pen = mask.getContext('2d', { willReadFrequently: true });
    const short = Math.min(artWidth, artHeight);
    const center = artWidth / 2;
    const unit = Math.min(artWidth / 620, artHeight / 720);
    pen.textAlign = 'center'; pen.textBaseline = 'middle';
    function text(value, y, size, color, italic = false) {
      pen.fillStyle = color;
      pen.font = (italic ? 'italic ' : '') + 'bold ' + size + 'px Georgia, serif';
      pen.fillText(value, center, y);
    }
    function heart(x, y, size, color) {
      pen.strokeStyle = color;
      pen.lineWidth = Math.max(1.8, short * .003);
      pen.beginPath();
      pen.moveTo(x, y + size * .7);
      pen.bezierCurveTo(x - size * 1.5, y - size * .2, x - size * .65, y - size, x, y - size * .35);
      pen.bezierCurveTo(x + size * .65, y - size, x + size * 1.5, y - size * .2, x, y + size * .7);
      pen.stroke();
    }
    // Oversized hearts extend beyond the screen like a printed love card.
    heart(artWidth * .035, artHeight * .30, short * .31, color('rose-shadow'));
    heart(artWidth * .97, artHeight * .71, short * .33, color('rose-shadow'));
    heart(artWidth * .86, artHeight * .12, short * .055, color('rose-muted'));
    heart(artWidth * .16, artHeight * .85, short * .042, color('rose-muted'));
    heart(center, artHeight * .15, short * .046, color('candlelight'));

    text('A LITTLE PIECE OF MY HEART', artHeight * .25, 17 * unit, color('rose'));
    text('Always you.', artHeight * .40, 82 * unit, color('petal'));
    text('In every lifetime.', artHeight * .53, 49 * unit, color('rose'), true);
    text('A love letter, just for you.', artHeight * .64, 23 * unit, color('petal'), true);

    const buttonWidth = Math.min(220, artWidth * .48);
    const buttonHeight = Math.max(44 * scale, Math.min(58, artHeight * .085));
    const buttonX = center - buttonWidth / 2;
    const buttonY = artHeight * .76;
    pen.strokeStyle = color('rose-muted'); pen.lineWidth = 2;
    pen.beginPath(); pen.roundRect(buttonX, buttonY, buttonWidth, buttonHeight, buttonHeight / 2); pen.stroke();
    text('START', buttonY + buttonHeight / 2, Math.min(23, buttonHeight * .42), color('candlelight'));
    text('with music', artHeight * .91, 17 * unit, color('rose'), true);
    const data=pen.getImageData(0,0,artWidth,artHeight).data;
    cells=[];
    for(let y=0;y<artHeight;y+=2) for(let x=0;x<artWidth;x+=2) {
      const k=(y*artWidth+x)*4;
      if(data[k+3]<55) continue;
      cells.push({x,y,ch:letters[(x*7+y*13)%letters.length],
        color:'rgb('+data[k]+','+data[k+1]+','+data[k+2]+')',
        alpha:data[k+3]/255,button:y>=buttonY&&y<=buttonY+buttonHeight&&x>=buttonX&&x<=buttonX+buttonWidth});
    }
    Object.assign(button.style,{left:buttonX/scale+'px',top:buttonY/scale+'px',width:buttonWidth/scale+'px',height:buttonHeight/scale+'px'});
  }
  function draw(now) {
    if(page.hidden) return;
    const t=reduced.matches?0:now/1000;
    ctx.fillStyle = backdrop;
    ctx.fillRect(0, 0, width, height);
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font=2.8/scale+'px monospace';
    for(const p of cells) {
      const wave=reduced.matches?0:Math.sin(t*.85+p.x*.012+p.y*.004)*.9;
      const x=p.x/scale, y=(p.y+wave)/scale;
      const distance=Math.hypot(x-pointer.x,y-pointer.y);
      const light=Math.max(0,1-distance/110);
      ctx.globalAlpha=p.alpha*(.78+.16*Math.sin(t*.9+p.x*.02)+light*.2);
      ctx.fillStyle=p.button&&hovered?buttonHighlight:p.color;
      ctx.fillText(p.ch,x,y);
    }
    ctx.font='10px monospace';
    for(let i=0;i<48;i++) {
      ctx.globalAlpha=.12+.12*(.5+.5*Math.sin(t+i));
      ctx.fillStyle=sparkle;
      ctx.fillText(i%4?'·':'+',(i*.618034%1)*width,((i*.381966+t*.003)%1)*height);
    }
    ctx.globalAlpha=1;
    requestAnimationFrame(draw);
  }
  button.addEventListener('pointerenter',()=>{hovered=true});
  button.addEventListener('pointerleave',()=>{hovered=false});
  page.addEventListener('pointermove',e=>{pointer.x=e.clientX;pointer.y=e.clientY});
  page.addEventListener('pointerleave',()=>{pointer.x=-1000;pointer.y=-1000});
  window.addEventListener('resize',build);
  build();requestAnimationFrame(draw);
})();
