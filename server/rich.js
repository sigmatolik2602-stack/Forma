import { AlignmentType, HeadingLevel, ImageRun, PageBreak, Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, WidthType } from 'docx';
import { rgb } from 'pdf-lib';
import { fail, scoped } from './core.js';
import { readAsset } from './storage.js';

const colorPattern=/^#[\da-f]{6}$/i;
const aligns=['left','center','right','justify'];
const blocks = new Set(['paragraph','heading','blockquote','bulletList','orderedList','listItem','hardBreak','horizontalRule','pageBreak','table','tableRow','tableCell','tableHeader','image','text']);
const marks = new Set(['bold','italic','underline','strike','highlight','textStyle','code']);
const children={
  doc:['paragraph','heading','blockquote','bulletList','orderedList','horizontalRule','pageBreak','table','image'],
  paragraph:['text','hardBreak'],heading:['text','hardBreak'],
  blockquote:['paragraph','heading','bulletList','orderedList'],
  bulletList:['listItem'],orderedList:['listItem'],
  listItem:['paragraph','bulletList','orderedList','heading'],table:['tableRow'],
  tableRow:['tableCell','tableHeader'],tableCell:['paragraph','heading','bulletList','orderedList'],tableHeader:['paragraph','heading','bulletList','orderedList'],
};
const pageSizes={a4:[595.28,841.89],letter:[612,792],a5:[419.53,595.28]};
export function richPageSettings(attrs={}) {
  let [width,height]=pageSizes[attrs.pageSize]??pageSizes.a4;
  if(attrs.orientation==='landscape') [width,height]=[height,width];
  const margin={narrow:36,normal:55,wide:72}[attrs.margin]??55;
  return {width,height,margin};
}
const allowedAssets=/^\/api\/v1\/assets\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
const hue=s=>colorPattern.test(s??'')?s:null;
const clamped=(n,min,max,fb)=>Number.isFinite(n)?Math.min(max,Math.max(min,n)):fb;

export function normalizeRich(input, assertAsset=()=>{}) {
  if (input==null) return null;
  if (typeof input==='string') {
    try { input=JSON.parse(input); }
    catch { fail(422,'invalid_document_properties'); }
  }
  if (input?.type!=='doc') fail(422,'invalid_document_properties');
  let count=0,textCount=0;
  function node(raw,depth,parent) {
    if (!raw||typeof raw!=='object'||depth>14||++count>6000) fail(422,'invalid_document_properties');
    const type=raw.type;
    if (depth===0 ? type!=='doc' : !blocks.has(type)||!children[parent]?.includes(type)) fail(422,'invalid_document_properties');
    const a=raw.attrs??{},attrs={};
    if (type==='doc') {
      if (Object.hasOwn(pageSizes,a.pageSize)) attrs.pageSize=a.pageSize;
      if (['portrait','landscape'].includes(a.orientation)) attrs.orientation=a.orientation;
      if (['narrow','normal','wide'].includes(a.margin)) attrs.margin=a.margin;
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
      if (!match) fail(422,'invalid_document_properties');
      assertAsset(match[1]);
      attrs.src=match[0];
      if (typeof a.alt==='string') attrs.alt=a.alt.slice(0,180);
      if (Number.isFinite(a.width)) attrs.width=clamped(a.width,24,700,480);
    }
    const output={type};
    if (Object.keys(attrs).length) output.attrs=attrs;
    if (type==='text') {
      if (typeof raw.text!=='string'||!raw.text|| (textCount+=raw.text.length)>30000) fail(422,'invalid_document_properties');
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
      if (type==='table'&&raw.content.length>60 || type==='tableRow'&&raw.content.length>15) fail(422,'invalid_document_properties');
      output.content=raw.content.map(child=>node(child,depth+1,type));
    }
    return output;
  }
  return node(input,0,null);
}

export function richPlain(doc) {
  const plain=node=>{
    if (node.type==='text') return node.text;
    if (node.type==='hardBreak') return '\n';
    if (node.type==='pageBreak') return '\n[[page]]\n';
    const separator=node.type==='tableRow'?'\t':children[node.type]?.includes('paragraph')||['doc','table','bulletList','orderedList'].includes(node.type)?'\n':'';
    return (node.content??[]).map(plain).join(separator);
  };
  return plain(doc).slice(0,30000);
}

export function replaceRich(doc,replace) {
  // Treat variables spanning differently formatted runs as one string.
  const visit=node=>{
    if (node.type==='paragraph'||node.type==='heading') {
      const original=node.content??[];
      const content=[];
      let runs=[];
      const flush=()=>{
        const joined=runs.map(item=>item.text).join('');
        const pattern=/\{\{\s*[\w.]+\s*\}\}/g;
        let cursor=0;
        const portion=(start,end)=>{
          let offset=0;
          for (const run of runs) {
            const stop=offset+run.text.length;
            if (start<stop&&end>offset) content.push({...run,text:run.text.slice(Math.max(0,start-offset),Math.min(run.text.length,end-offset))});
            offset=stop;
          }
        };
        for (const match of joined.matchAll(pattern)) {
          portion(cursor,match.index);
          let offset=0;
          const style=runs.find(run=>(offset+=run.text.length)>match.index);
          content.push({...style,type:'text',text:replace(match[0])});
          cursor=match.index+match[0].length;
        }
        portion(cursor,joined.length);
        runs=[];
      };
      for (const item of original) {
        if (item.type==='text') runs.push(item);
        else {flush();content.push(item);}
      }
      flush();
      return {...node,content};
    }
    return node.content ? {...node,content:node.content.map(visit)} : node;
  };
  return visit(doc);
}

const countStyle=(node,base)=>{
  const types=new Set((node.marks??[]).map(mark=>mark.type));
  const style=node.marks?.find(mark=>mark.type==='textStyle')?.attrs;
  return {
    bold:types.has('bold')||base.bold,italics:types.has('italic')||base.italics,
    underline:types.has('underline'),strike:types.has('strike'),
    size:parseFloat(style?.fontSize)||base.size,color:style?.color??'#171923',
    highlight:node.marks?.find(mark=>mark.type==='highlight')?.attrs?.color,
  };
};
const headingSize=level=>level===1?23:level===2?17:14;
const imageData=async (store,org,node)=>readAsset(scoped(store,'canvas_assets',node.attrs.src.match(allowedAssets)[1],org));

export async function richWord(store,org,doc) {
  const paper=richPageSettings(doc.attrs);
  const paragraph=(node,info={})=>{
    const base={size:node.type==='heading'?headingSize(node.attrs?.level):11,bold:node.type==='heading'};
    const children=(node.content??[]).map(item=>{
      if (item.type==='hardBreak') return new TextRun({break:1});
      const style=countStyle(item,base);
      const {highlight,size,color,...rest}=style;
      return new TextRun({text:item.text,...rest,size:Math.round(size*2),color:color.slice(1),
        ...(highlight?{shading:{type:ShadingType.CLEAR,fill:highlight.slice(1)}}:{})});
    });
    const alignment={left:AlignmentType.LEFT,center:AlignmentType.CENTER,right:AlignmentType.RIGHT,justify:AlignmentType.JUSTIFIED}[node.attrs?.textAlign];
    return new Paragraph({children,alignment,...info,...(node.type==='heading'?{heading:[HeadingLevel.HEADING_1,HeadingLevel.HEADING_2,HeadingLevel.HEADING_3][(node.attrs?.level??1)-1]}:{})});
  };
  async function convert(nodes,info={}) {
    const output=[];
    for (const node of nodes??[]) {
      if (node.type==='paragraph'||node.type==='heading') output.push(paragraph(node,info));
      else if (node.type==='blockquote') output.push(...await convert(node.content,{indent:{left:360}}));
      else if (node.type==='bulletList'||node.type==='orderedList') {
        let index=node.attrs?.start??1;
        for (const item of node.content??[]) {
          const entries=item.content??[];
          if (node.type==='bulletList') output.push(...await convert(entries,{bullet:{level:0}}));
          else {
            const [first,...rest]=entries;
            if (first) output.push(paragraph({...first,content:[{type:'text',text:index+'. '},...(first.content??[])]},{indent:{left:240}}));
            output.push(...await convert(rest,{indent:{left:240}}));
          }
          index++;
        }
      } else if (node.type==='table') {
        const rows=[];
        for (const row of node.content??[]) {
          const cells=[];
          for (const cell of row.content??[]) {
            const content=await convert(cell.content);
            cells.push(new TableCell({children:content.length?content:[new Paragraph('')],columnSpan:cell.attrs?.colspan??1,
              ...(cell.type==='tableHeader'?{shading:{type:ShadingType.CLEAR,fill:'EDF1F7'}}:{})}));
          }
          if (cells.length) rows.push(new TableRow({children:cells}));
        }
        if (rows.length) output.push(new Table({rows,width:{size:100,type:WidthType.PERCENTAGE}}));
      } else if (node.type==='image') {
        const data=await imageData(store,org,node);
        const width=Math.min(node.attrs.width??480,Math.floor((paper.width-2*paper.margin)*4/3));
        const height=Math.round(width*data.readUInt32BE(20)/data.readUInt32BE(16));
        const scale=Math.min(1,Math.floor((paper.height-2*paper.margin-15)*4/3)/height);
        output.push(new Paragraph({children:[new ImageRun({data,type:'png',transformation:{width:Math.round(width*scale),height:Math.round(height*scale)}})]}));
      } else if (node.type==='pageBreak') output.push(new Paragraph({children:[new PageBreak()]}));
      else if (node.type==='horizontalRule') output.push(new Paragraph({border:{bottom:{style:'single',size:4,color:'B2BAC7'}}}));
    }
    return output;
  }
  return convert(doc.content);
}

const pdfColor=hex=>rgb(...hex.slice(1).match(/../g).map(channel=>Number.parseInt(channel,16)/255));

export async function richPdf(pdf,store,org,doc,fonts) {
  let page,y;
  const {width:pageWidth,height:pageHeight,margin}=richPageSettings(doc.attrs);
  const add=()=>{page=pdf.addPage([pageWidth,pageHeight]);y=pageHeight-margin;};
  const fontFor=style=>style.bold?(style.italics?fonts.boldItalic:fonts.bold):(style.italics?fonts.italic:fonts.normal);
  function reserve(height) {
    if (y-height<margin) add();
  }
  function wrapped(items,width,base,prefix='') {
    const rows=[];let row=[],used=0;
    function newline(){rows.push({elements:row,width:used});row=[];used=0;}
    function place(text,style) {
      const font=fontFor(style);
      const measure=value=>font.widthOfTextAtSize(value,style.size);
      let chunk=text;
      if (used+measure(chunk)>width && row.length) {
        newline();
        if (/^\s+$/.test(chunk)) return;
      }
      while (measure(chunk)>width&&chunk.length>1) {
        const chars=Array.from(chunk);let n=1;
        while(n<chars.length&&measure(chars.slice(0,n+1).join(''))<=width)n++;
        const part=chars.slice(0,n).join('');
        const w=measure(part);
        row.push({text:part,font,style,width:w});used+=w;
        newline();chunk=chars.slice(n).join('');
      }
      if (chunk.length&&(!row.length?chunk.trim().length:true)) {
        const w=measure(chunk);
        row.push({text:chunk,font,style,width:w});used+=w;
      }
    }
    for (const item of [...(prefix?[{type:'text',text:prefix}]:[]),...items]) {
      if (item.type==='hardBreak') {newline();continue;}
      const style=countStyle(item,base);
      for (const piece of item.text.match(/\S+|\s+/g)??[]) place(piece,style);
    }
    newline();
    return rows;
  }
  const height=(row,base)=>Math.max(base.size,...row.elements.map(item=>item.style.size))*1.45;
  function rowDraw(row,x,top,base,align,width,justify=false) {
    const h=height(row,base);
    let cursor=x+(align==='center'?(width-row.width)/2:align==='right'?width-row.width:0);
    const spaceCount=justify?row.elements.filter(item=>/^\s+$/.test(item.text)).length:0;
    const spaceWidth=spaceCount?Math.max(0,width-row.width)/spaceCount:0;
    for (const item of row.elements) {
      const {style,font,text,width}=item;
      const advance=width+(/^\s+$/.test(text)?spaceWidth:0);
      const baseline=top-h*.77;
      if (style.highlight) page.drawRectangle({x:cursor,y:baseline-2,width,height:style.size+3,color:pdfColor(style.highlight)});
      page.drawText(text,{x:cursor,y:baseline,font,size:style.size,color:pdfColor(style.color)});
      if (style.underline||style.strike) {
        const line=baseline+(style.strike?style.size*.32:-1.2);
        page.drawLine({start:{x:cursor,y:line},end:{x:cursor+width,y:line},thickness:.55,color:pdfColor(style.color)});
      }
      cursor+=advance;
    }
    return h;
  }
  function paragraph(node,depth=0,prefix='') {
    const base={size:node.type==='heading'?headingSize(node.attrs?.level):11,bold:node.type==='heading'};
    const x=margin+depth*15,width=pageWidth-margin-x;
    const rows=wrapped(node.content??[],width,base,prefix);
    for (const [index,row] of rows.entries()) {
      reserve(height(row,base));
      y-=rowDraw(row,x,y,base,node.attrs?.textAlign,width,node.attrs?.textAlign==='justify'&&index<rows.length-1);
    }
    y-=5;
  }
  async function render(nodes,depth=0) {
    for (const node of nodes??[]) {
      if (node.type==='paragraph'||node.type==='heading') paragraph(node,depth);
      else if (node.type==='pageBreak') add();
      else if (node.type==='horizontalRule') {
        reserve(14);
        page.drawLine({start:{x:margin,y:y-5},end:{x:pageWidth-margin,y:y-5},color:rgb(.68,.72,.78),thickness:.7});
        y-=14;
      } else if (node.type==='blockquote') await render(node.content,depth+1);
      else if (node.type==='bulletList'||node.type==='orderedList') {
        let index=node.attrs?.start??1;
        for (const item of node.content??[]) {
          const [first,...rest]=item.content??[];
          if (first) paragraph(first,depth+1,node.type==='bulletList'?'• ':index+'. ');
          index++;
          await render(rest,depth+1);
        }
      } else if (node.type==='image') {
        const image=await pdf.embedPng(await imageData(store,org,node));
        const scale=Math.min((node.attrs.width??480)*.75/image.width,(pageWidth-2*margin)/image.width,Math.min(550,pageHeight-2*margin-15)/image.height,1);
        const w=image.width*scale,h=image.height*scale;
        reserve(h+10);
        page.drawImage(image,{x:margin,y:y-h,width:w,height:h});
        y-=h+10;
      } else if (node.type==='table') {
        const rows=node.content??[];
        const columns=Math.max(1,...rows.map(row=>(row.content??[]).reduce((n,cell)=>n+(cell.attrs?.colspan??1),0)));
        const part=(pageWidth-2*margin)/columns;
        const normal={size:10};
        for (const row of rows) {
          const cells=(row.content??[]).map(cell=>{
            const width=part*(cell.attrs?.colspan??1);
            const inline=block=>['text','hardBreak'].includes(block.type)?[block]:(block.content??[]).flatMap(inline);
            const text=(cell.content??[]).flatMap((block,i)=>[...(i?[{type:'hardBreak'}]:[]),...inline(block)]);
            const base={...normal,bold:cell.type==='tableHeader'};
            return {width,base,lines:wrapped(text,width-10,base),header:cell.type==='tableHeader'};
          });
          const lineCount=Math.max(1,...cells.map(cell=>cell.lines.length));
          for (let from=0;from<lineCount;) {
            const lineMetrics=index=>Math.max(15,...cells.map(cell=>cell.lines[index]?height(cell.lines[index],cell.base):15));
            reserve(lineMetrics(from)+10);
            let to=from,h=10;
            while (to<lineCount&&(y-h-lineMetrics(to)>=margin||to===from)) h+=lineMetrics(to++);
            let x=margin;
            for (const cell of cells) {
              page.drawRectangle({x,y:y-h,width:cell.width,height:h,borderWidth:.5,borderColor:rgb(.6,.64,.7),...(cell.header?{color:rgb(.93,.95,.98)}:{})});
              let top=y-5;
              for (let n=from;n<to;n++) {
                if (cell.lines[n]) rowDraw(cell.lines[n],x+5,top,cell.base,'left',cell.width-10);
                top-=lineMetrics(n);
              }
              x+=cell.width;
            }
            y-=h;
            from=to;
          }
        }
        y-=7;
      }
    }
  }
  add();
  await render(doc.content);
  return {margin,add,current:()=>({page,y})};
}
