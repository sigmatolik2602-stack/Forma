const colorPattern=/^#[\da-f]{6}$/i;
const aligns=['left','center','right','justify'];
const blocks = new Set(['paragraph','heading','blockquote','bulletList','orderedList','listItem','hardBreak','horizontalRule','pageBreak','table','tableRow','tableCell','tableHeader','image','text','variable']);
const marks = new Set(['bold','italic','underline','strike','highlight','textStyle','code']);
export const children={
  doc:['paragraph','heading','blockquote','bulletList','orderedList','horizontalRule','pageBreak','table','image'],
  paragraph:['text','hardBreak','variable'],heading:['text','hardBreak','variable'],
  blockquote:['paragraph','heading','bulletList','orderedList'],
  bulletList:['listItem'],orderedList:['listItem'],
  listItem:['paragraph','bulletList','orderedList','heading'],table:['tableRow'],
  tableRow:['tableCell','tableHeader'],tableCell:['paragraph','heading','bulletList','orderedList'],tableHeader:['paragraph','heading','bulletList','orderedList'],
};
const pageSizes={a4:[595.28,841.89],letter:[612,792],a5:[419.53,595.28]};
const fail = () => { throw Object.assign(Error('invalid_document_properties'),{status:422,code:'invalid_document_properties'}); };
export const allowedAssets=/^\/api\/v1\/assets\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
const hue=s=>colorPattern.test(s??'')?s:null;
const clamped=(n,min,max,fb)=>Number.isFinite(n)?Math.min(max,Math.max(min,n)):fb;

export function normalizeRich(input, assertAsset=()=>{}) {
  if (input==null) return null;
  if (typeof input==='string') {
    try { input=JSON.parse(input); }
    catch { fail(); }
  }
  if (input?.type!=='doc') fail();
  let count=0,textCount=0;
  function node(raw,depth,parent) {
    if (!raw||typeof raw!=='object'||depth>14||++count>6000) fail();
    const type=raw.type;
    if (depth===0 ? type!=='doc' : !blocks.has(type)||!children[parent]?.includes(type)) fail();
    const a=raw.attrs??{},attrs={};
    if (type==='doc') {
      if (Object.hasOwn(pageSizes,a.pageSize)) attrs.pageSize=a.pageSize;
      if (['portrait','landscape'].includes(a.orientation)) attrs.orientation=a.orientation;
      if (['narrow','normal','wide'].includes(a.margin)) attrs.margin=a.margin;
    }
    if (type==='variable') {
      if (typeof a.key!=='string' || !/^[A-Za-z_][\w.]{0,119}$/.test(a.key)) fail();
      attrs.key=a.key;
      if ((textCount+=a.key.length+4)>30000) fail();
    }
    if (type==='heading') attrs.level=Math.round(clamped(a.level,1,3,1));
    if (['paragraph','heading'].includes(type)&&aligns.includes(a.textAlign)) attrs.textAlign=a.textAlign;
    if (type==='orderedList') attrs.start=Math.round(clamped(a.start,1,10000,1));
    if (['tableHeader','tableCell'].includes(type)) {
      attrs.colspan=Math.round(clamped(a.colspan,1,12,1));
      attrs.rowspan=1;
      if (Array.isArray(a.colwidth)&&a.colwidth.length===attrs.colspan) attrs.colwidth=a.colwidth.map(width=>Math.round(clamped(width,25,900,100)));
    }
    if (type==='image') {
      const match=typeof a.src==='string'&&a.src.match(allowedAssets);
      if (!match) fail();
      assertAsset(match[1]);
      attrs.src=match[0];
      if (typeof a.alt==='string') attrs.alt=a.alt.slice(0,180);
      if (Number.isFinite(a.width)) attrs.width=clamped(a.width,24,700,480);
    }
    const output={type};
    if (Object.keys(attrs).length) output.attrs=attrs;
    if (type==='text') {
      if (typeof raw.text!=='string'||!raw.text|| (textCount+=raw.text.length)>30000) fail();
      output.text=raw.text;
      if (Array.isArray(raw.marks)) output.marks=raw.marks.slice(0,8).filter(mark=>marks.has(mark?.type)).map(mark=>{
        if (mark.type==='highlight') return {type:mark.type,attrs:{color:hue(mark.attrs?.color)??'#ffff00'}};
        if (mark.type==='textStyle') {
          const color=hue(mark.attrs?.color);
          const points=Number.parseFloat(mark.attrs?.fontSize);
          return {type:mark.type,attrs:{...(color?{color}:{}),...(points>=8&&points<=48?{fontSize:points+'pt'}:{})}};
        }
        return {type:mark.type};
      });
    }
    if (Array.isArray(raw.content)&&children[type]) {
      if (type==='table'&&raw.content.length>60 || type==='tableRow'&&raw.content.length>15) fail();
      output.content=raw.content.map(child=>node(child,depth+1,type));
    }
    return output;
  }
  return node(input,0,null);
}
