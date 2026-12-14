(() => {
  const paths={
    sliders:'M3 7h4m4 0h10M3 17h10m4 0h4M7 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
    sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M7.5 12a4.5 4.5 0 1 0 9 0 4.5 4.5 0 1 0-9 0',
    moon:'M20.7 14A9 9 0 0 1 10 3.3 9 9 0 1 0 20.7 14Z',
    gear:'M10 2h4l.6 2.4 2.2 1.3L19.3 5l2 3.5-1.8 1.8v3.4l1.8 1.8-2 3.5-2.5-.7-2.2 1.3L14 22h-4l-.6-2.4-2.2-1.3-2.5.7-2-3.5 1.8-1.8v-3.4L2.7 8.5l2-3.5 2.5.7 2.2-1.3ZM8.7 12a3.3 3.3 0 1 0 6.6 0 3.3 3.3 0 1 0-6.6 0',
    wave:'M2 10v4m4-8v12m4-16v20m4-14v8m4-11v14m4-9v4',
    users:'M2 20v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1M5.5 7.5a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0M16 4.2a3.5 3.5 0 0 1 0 6.6m2 3.5q4 1 4 5.7',
    home:'M3 10 12 2.7 21 10v9a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2z',
    play:'M5 4h14a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Zm5 5 5 3-5 3Z',
    search:'M3 10a7 7 0 1 0 14 0 7 7 0 1 0-14 0m12 5 6 6M7 10l2 2 4-4',
    image:'M6 3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3V6q0-3 3-3ZM3 17l5-5 3 3 5-5 5 5M7 8a1 1 0 1 0 2 0 1 1 0 1 0-2 0',
    heart:'M12 21 4 13C-2 6 7 0 12 6 17 0 26 6 20 13Z',
    check:'M3 12a9 9 0 1 1 18 0 9 9 0 1 1-18 0m5 0 2.7 2.7L16 9.5',
    ban:'M3 12a9 9 0 1 1 18 0 9 9 0 1 1-18 0M6 6l12 12',
    back:'M19 12H5m6-6-6 6 6 6',
    refresh:'M20 4v6h-6M4 20v-6h6M4.3 9a8.2 8.2 0 0 1 15.5.6M19.7 15a8.2 8.2 0 0 1-15.5-.6',
    trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7'
  };
  function decorate(el) {
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
    const line=document.createElementNS(icon.namespaceURI,'path');
    line.setAttribute('d',paths[el.dataset.icon]);
    icon.setAttribute('aria-hidden','true');icon.setAttribute('viewBox','0 0 24 24');
    icon.append(line);el.prepend(icon);
  }
  document.querySelectorAll('[data-icon]').forEach(decorate);
  const theme=document.querySelector('#theme');
  function setTheme(light) {
    document.body.classList.toggle('light',light);
    theme.dataset.icon=light?'moon':'sun';
    theme.setAttribute('aria-label',light?'Switch to dark theme':'Switch to light theme');
    theme.replaceChildren(); decorate(theme);
  }
  setTheme(localStorage.getItem('theme')==='light');
  theme.onclick=()=>{
    const light=!document.body.classList.contains('light');
    localStorage.setItem('theme',light?'light':'dark');setTheme(light);
  };
  // Original fine-line field. Draw once, avoiding an idle animation loop.
  const ctx=document.getElementById('waves').getContext('2d');
  ctx.scale(2,2);
  const ink=ctx.createLinearGradient(0,0,380,0);
  for(const [at,color] of [[0,'#86aeff'],[.15,'#e7abff'],[.35,'#957bff36'],[.58,'#466dff30'],[.83,'#8ab6ff'],[1,'#ff9eba']]) ink.addColorStop(at,color);
  ctx.strokeStyle=ink;ctx.lineWidth=.62;
  for(let i=0;i<44;i++){
    const t=i/43;
    ctx.beginPath();ctx.globalAlpha=.13+.35*t*t;
    ctx.moveTo(-5,4+88*t);
    ctx.bezierCurveTo(60,100-59*t,100,17+89*t,188,95+30*t);
    ctx.bezierCurveTo(292,178-90*t,329,-83+166*t,389,15+96*t);
    ctx.stroke();
  }
  ctx.fillStyle='#e7e6ff';
  for(let i=1;i<160;i++){
    const x=(Math.sin(i*99)+1)*190;
    ctx.globalAlpha=.06+.52*(i%13)/13;
    if(x<105||x>275)ctx.fillRect(x,(i*17.7)%104,i%6?.7:1.4,1);
  }
  for(let i=0;i<62;i++){
    const bar=document.createElement('i');
    bar.style.height=String(4+Math.abs(Math.sin(i*2.4))*(7+27*Math.sin(i*.14)**4))+'px';
    document.querySelector('#bars').append(bar);
  }
})();
