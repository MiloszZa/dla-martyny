import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage({viewport:{width:1440,height:900}});
await p.goto('http://localhost:4173/'); await p.waitForFunction(()=>document.documentElement.classList.contains('scena-gotowa'));
const go=async(s,f,ms)=>{await p.evaluate(([s,f])=>{const e=document.querySelector(`[data-cue="${s}"]`);scrollTo(0,e.offsetTop+f*(e.offsetHeight-innerHeight))},[s,f]);await p.waitForTimeout(ms)};
await go('rozkwit',0.5,3000);
console.log(await p.evaluate(()=>[scrollY,__state.camAng]));
await go('laka',0.8,3000);
await go('rozkwit',0.5,3000);
for(let i=0;i<4;i++){console.log(await p.evaluate(()=>[scrollY,__state.camAng,__state.open]));await p.waitForTimeout(2000);}
await go('wnetrze',0.55,2000);
await p.setViewportSize({width:800,height:1000});await p.waitForTimeout(2000);
console.log(await p.evaluate(()=>{const e=document.querySelector('[data-cue="wnetrze"]');return [scrollY,e.offsetTop,e.offsetHeight,innerHeight,(scrollY-e.offsetTop)/(e.offsetHeight-innerHeight),e.className,document.documentElement.className,__state.inside]}));
await b.close();
