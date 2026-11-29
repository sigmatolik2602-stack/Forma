import { id } from './core.js';
import { Canvas, parse } from './documents.js';

const safeKinds = new Set(['text','frame','line','signature','qr','table','rectangle','ellipse']);
const number = (value,fallback,min,max) => typeof value==='number'&&Number.isFinite(value)
  ? Math.max(min,Math.min(max,value)) : fallback;
const hue = (value,fallback) => typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value)?value:fallback;

export function generatedElement(raw,page,fallbackY=20) {
  if (!raw||!safeKinds.has(raw.kind)) return null;
  const width=number(raw.width,Math.min(155,page.width-16),2,page.width);
  const height=number(raw.height,Math.min(18,page.height),2,page.height);
  const item={
    id:id(),kind:raw.kind,
    text:typeof raw.text==='string'?raw.text.slice(0,4000):'',
    x:number(raw.x,Math.min(8,page.width-width),0,page.width-width),
    y:number(raw.y,Math.min(fallbackY,page.height-height),0,page.height-height),
    width,height,size:number(raw.size,12,6,96),bold:raw.bold===true,
    align:['L','C','R'].includes(raw.align)?raw.align:'L',
    color:hue(raw.color,'#111111'),fill:hue(raw.fill,null),
    opacity:number(raw.opacity,1,0.05,1),
  };
  if (item.kind==='table') {
    const rows=Array.isArray(raw.cells)?raw.cells.filter(Array.isArray).slice(0,15):[];
    if (!rows.length) rows.push(['',''],['','']);
    const cols=Math.min(8,Math.max(1,...rows.map(row=>row.length)));
    item.cells=rows.map(row=>Array.from({length:cols},(_,index)=>String(row[index]??'').slice(0,800)));
    item.header=raw.header!==false;
  }
  return item;
}

export function editableDesign(result) {
  const source=result.layout&&typeof result.layout==='object'?result.layout:{};
  const normalize=(input,fallback={width:210,height:297})=>{
    const page={
      width:number(input.width,fallback.width,50,600),
      height:number(input.height,fallback.height,50,600),
      background:hue(input.background,'#ffffff'),
    };
    page.elements=(Array.isArray(input.elements)?input.elements:[]).slice(0,60)
      .map((element,index)=>generatedElement(element,page,20+index*20)).filter(Boolean);
    return page;
  };
  const root=normalize(source);
  const pages=Array.isArray(source.pages)?source.pages.slice(0,11).filter(p=>p&&typeof p==='object').map(p=>normalize(p,root)):[];
  if (!root.elements.some(item=>item.text||item.kind==='table')) {
    const frame={kind:'frame', x:10,y:10,width:root.width-20,height:root.height-20,color:'#475569'};
    const title={kind:'text',x:19,y:24,width:root.width-38,height:30,
      text:String(result.title??'').slice(0,180),size:24,bold:true,align:'C'};
    const body={kind:'text',x:19,y:62,width:root.width-38,height:root.height-87,
      text:String(result.body??'').slice(0,4000),size:12};
    if (root.height>=110&&root.width>=100) root.elements.unshift(...[frame,title,body].map(item=>generatedElement(item,root)));
    else root.elements.push(generatedElement({kind:'text',text:title.text},root));
  }
  root.elements=root.elements.slice(0,60);
  return parse(Canvas,{...root,pages});
}
