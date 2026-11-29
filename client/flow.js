import { CellSelection } from '@tiptap/pm/tables';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
let flowPaperSequence = 0;
import { richPageSettings } from '../frontend/page-settings.js';
import * as patch from '../frontend/patch.js';
import { Editor, Node } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { TableKit } from '@tiptap/extension-table';
import TextAlign from '@tiptap/extension-text-align';
import Highlight from '@tiptap/extension-highlight';
import { TextStyle, Color, FontSize } from '@tiptap/extension-text-style';
import Image from '@tiptap/extension-image';

const pageBreak=Node.create({
  name:'pageBreak',group:'block',atom:true,selectable:true,
  addKeyboardShortcuts(){return {'Mod-Enter':()=>this.editor.commands.insertContent({type:'pageBreak'})};},
  parseHTML(){return [{tag:'div[data-page-break]'}];},
  renderHTML(){return ['div',{'data-page-break':'','aria-label':'Page break'}];},
});
const variable=Node.create({
  name:'variable',group:'inline',inline:true,atom:true,
  addAttributes(){return {key:{default:'person.full_name'}};},
  parseHTML(){return [{tag:'span[data-variable]',getAttrs:node=>({key:node.getAttribute('data-variable')})}];},
  renderHTML({node}){return ['span',{'data-variable':node.attrs.key,class:'rich-variable'},'{{'+node.attrs.key+'}}'];},
  renderText({node}){return '{{'+node.attrs.key+'}}';},
});
const localImage=Image.extend({
  addAttributes(){
    return {...this.parent?.(), width:{
      default:null,
      parseHTML:element=>{
        const value=Number.parseInt(element.getAttribute('width'),10);
        return Number.isFinite(value)?value:null;
      },
    }};
  },
  parseHTML(){return [{tag:'img[src^="/api/v1/assets/"]'}];},
});

const words={
  ru:{pageSize:'Размер листа',orientation:'Ориентация',portrait:'Книжная',landscape:'Альбомная',margin:'Поля',narrow:'Узкие',normal:'Обычные',wide:'Широкие',text:'Текст',format:'Формат',paragraph:'Обычный текст',h1:'Заголовок 1',h2:'Заголовок 2',h3:'Заголовок 3',bold:'Жирный',italic:'Курсив',underline:'Подчёркнутый',strike:'Зачёркнутый',left:'По левому краю',center:'По центру',right:'По правому краю',justify:'По ширине',bullet:'Маркеры',number:'Нумерация',quote:'Цитата',undo:'Отменить',redo:'Повторить',size:'Кегль',color:'Цвет текста',highlight:'Выделить маркером',insert:'Вставка',table:'Таблица',image:'Изображение',rule:'Линия',break:'Разрыв страницы',row:'Добавить строку',column:'Добавить столбец',removeRow:'Удалить строку',removeColumn:'Удалить столбец',removeTable:'Удалить таблицу',variable:'Поле документа',recipient:'ФИО получателя',company:'Компания',date:'Дата',docNumber:'Номер',words:'Слов',clear:'Сбросить стиль'},
  en:{pageSize:'Page size',orientation:'Orientation',portrait:'Portrait',landscape:'Landscape',margin:'Margins',narrow:'Narrow',normal:'Normal',wide:'Wide',text:'Text',format:'Format',paragraph:'Normal text',h1:'Heading 1',h2:'Heading 2',h3:'Heading 3',bold:'Bold',italic:'Italic',underline:'Underline',strike:'Strikethrough',left:'Align left',center:'Center',right:'Align right',justify:'Justify',bullet:'Bullets',number:'Numbering',quote:'Quote',undo:'Undo',redo:'Redo',size:'Font size',color:'Text color',highlight:'Highlight',insert:'Insert',table:'Table',image:'Image',rule:'Line',break:'Page break',row:'Add row',column:'Add column',removeRow:'Delete row',removeColumn:'Delete column',removeTable:'Delete table',variable:'Document field',recipient:'Recipient name',company:'Company',date:'Date',docNumber:'Number',words:'Words',clear:'Clear style'},
  uz:{pageSize:'Sahifa o‘lchami',orientation:'Yo‘nalish',portrait:'Kitob',landscape:'Albom',margin:'Chegaralar',narrow:'Tor',normal:'Oddiy',wide:'Keng',text:'Matn',format:'Format',paragraph:'Oddiy matn',h1:'Sarlavha 1',h2:'Sarlavha 2',h3:'Sarlavha 3',bold:'Qalin',italic:'Kursiv',underline:'Tagiga chizilgan',strike:'Ustiga chizilgan',left:'Chapga',center:'Markazga',right:'O‘ngga',justify:'Eniga',bullet:'Belgilangan ro‘yxat',number:'Raqamlangan ro‘yxat',quote:'Iqtibos',undo:'Bekor qilish',redo:'Takrorlash',size:'Kegl',color:'Matn rangi',highlight:'Marker',insert:'Qo‘shish',table:'Jadval',image:'Rasm',rule:'Chiziq',break:'Sahifa uzilishi',row:'Qator qo‘shish',column:'Ustun qo‘shish',removeRow:'Qatorni o‘chirish',removeColumn:'Ustunni o‘chirish',removeTable:'Jadvalni o‘chirish',variable:'Hujjat maydoni',recipient:'Qabul qiluvchi',company:'Kompaniya',date:'Sana',docNumber:'Raqam',words:'So‘zlar',clear:'Uslubni tiklash'},
};
const icons={bold:'B',italic:'I',underline:'U',strike:'S',left:'☰',center:'≡',right:'☷',justify:'▤',undo:'↶',redo:'↷'};

function legacy(value,formatted) {
  const content=[];
  const paragraph=text=>({type:'paragraph',...(text?{content:[{type:'text',text}]}:{})});
  const appendList=(type,text,start)=>{
    const last=content.at(-1);
    const item={type:'listItem',content:[paragraph(text)]};
    if(last?.type===type) last.content.push(item);
    else content.push({type,content:[item],...(start?{attrs:{start}}:{})});
  };
  for (const line of String(value??'').split('\n')) {
    if (formatted && line==='[[page]]') {content.push({type:'pageBreak'});continue;}
    const heading=formatted&&line.match(/^(#{1,3}) (.*)$/);
    const ordered=formatted&&line.match(/^(\d+)\. (.*)$/);
    if (heading && heading[2]) content.push({type:'heading',attrs:{level:heading[1].length},content:paragraph(heading[2]).content});
    else if (ordered) appendList('orderedList',ordered[2],Number(ordered[1]));
    else if (formatted&&line.startsWith('- ')) appendList('bulletList',line.slice(2));
    else if (formatted&&line.startsWith('> ')) content.push({type:'blockquote',content:[paragraph(line.slice(2))]});
    else content.push(paragraph(line));
  }
  return {type:'doc',content};
}

export function mount(container, doc, lang, locked, onEdit, upload, showError, shared, changeMode) {
  const toolLabels={
    ru:['Строка выше','Столбец слева','Строка заголовков','Объединить по горизонтали','Разделить ячейку','Ширина изображения'],
    en:['Row above','Column left','Header row','Merge across row','Split cell','Image width'],
    uz:['Yuqoriga qator','Chapga ustun','Sarlavha qatori','Qatorda birlashtirish','Katakni bo‘lish','Rasm eni'],
  }[lang]??['Row above','Column left','Header row','Merge across row','Split cell','Image width'];
  const extraKeys=['rowAbove','columnLeft','headerRow','mergeAcross','splitCell','imageWidth'];
  const tr={...(words[lang]??words.ru),...Object.fromEntries(extraKeys.map((key,index)=>[key,toolLabels[index]]))};
  const btn=(key)=>`<button type="button" data-flow="${key}" aria-label="${tr[key]}" title="${tr[key]}" class="flow-tool flow-${key}">${icons[key]??tr[key]}</button>`;
  const select=(key,options)=>`<label><span>${tr[key]}</span><select data-flow-select="${key}" aria-label="${tr[key]}">
    ${options.map(([value,label])=>`<option value="${value}">${label}</option>`).join('')}</select></label>`;
  const pageViewLabel={ru:'Показывать листы',en:'Show pages',uz:'Sahifalarni ko‘rsatish'}[lang]??'Show pages';
  const menus={
    ru:['Вставка','Настройки листа'],en:['Insert','Page settings'],uz:['Kiritish','Sahifa sozlamalari'],
  }[lang]??['Insert','Page settings'];
  container.innerHTML=`
    ${locked?'':`<div class="rich-ribbon">
      <div class="rich-tools">${btn('undo')}${btn('redo')}</div>
      <div class="rich-tools">${select('format',[['p',tr.paragraph],['1',tr.h1],['2',tr.h2],['3',tr.h3]])}
        ${select('size',[['','—'],...[8,9,10,11,12,14,16,18,20,24,28,32,40,48].map(size=>[size,size])])}
        ${['bold','italic','underline','strike'].map(btn).join('')}
        <label>${tr.color}<input type="color" data-flow-color value="#171923"></label>${btn('highlight')}${btn('clear')}
      </div>
      <div class="rich-tools">${['left','center','right','justify','bullet','number','quote'].map(btn).join('')}</div>
      <details class="rich-menu"><summary>${menus[0]}</summary>
      <div class="rich-tools">${['table','rule','break'].map(btn).join('')}
        <label class="rich-upload">${tr.image}<input type="file" data-flow-upload accept="image/png,image/jpeg,image/svg+xml"></label>
        ${select('variable',[['','—'],['person.full_name',tr.recipient],['company.name',tr.company],['company.director','company.director'],['company.address','company.address'],['company.contacts','company.contacts'],['person.group','person.group'],['person.email','person.email'],['document.date',tr.date],['document.number',tr.docNumber]])}
      </div></details>
      <details class="rich-menu"><summary>${menus[1]}</summary>
      <div class="rich-tools">${select('pageSize',[['a4','A4'],['letter','Letter'],['a5','A5']])}
        ${select('orientation',[['portrait',tr.portrait],['landscape',tr.landscape]])}
        ${select('margin',[['narrow',tr.narrow],['normal',tr.normal],['wide',tr.wide]])}
        <label><input type="checkbox" data-flow-page-view checked> ${pageViewLabel}</label></div></details>
      <div class="rich-tools rich-table-tools" hidden>${['rowAbove','row','columnLeft','column','headerRow','mergeAcross','splitCell','removeRow','removeColumn','removeTable'].map(btn).join('')}</div>
      <div class="rich-tools rich-image-tools" hidden>
        <label>${tr.imageWidth}<input type="number" min="24" max="700" step="1" data-flow-image-width> px</label>
      </div>
    </div>`}
    <div class="rich-scroll"><article class="rich-paper"><div class="rich-edit"></div></article></div>
    <output class="rich-status"></output>`;
  let content=doc.rendered_rich??doc.rich;
  try { if (typeof content==='string') content=JSON.parse(content); }
  catch { content=null; }
  const setup={pageSize:'a4',orientation:'portrait',margin:'normal',...content?.attrs};
  const paper = container.querySelector('.rich-paper');
  const pageGap = 24;
  const scope = 'flow-' + (++flowPaperSequence);
  paper.id = scope;
  const stylesheet = [...document.styleSheets].find(sheet =>
    sheet.href === new URL('/style.css', location.href).href);
  let breakRules = [];
  function clearBreaks() {
    if (!stylesheet || !breakRules.length) return;
    for (let index = stylesheet.cssRules.length - 1; index >= 0; index--) {
      if (breakRules.includes(stylesheet.cssRules[index])) stylesheet.deleteRule(index);
    }
    breakRules = [];
  }
  const paginationKey = new PluginKey('flow-pagination');
  const pagination = new Plugin({
    key:paginationKey,
    state:{
      init:()=>DecorationSet.empty,
      apply:(transaction,previous)=>transaction.getMeta(paginationKey) ??
        previous.map(transaction.mapping,transaction.doc),
    },
    props:{decorations:state=>paginationKey.getState(state)},
  });
  function setLineGaps(gaps) {
    const widgets=gaps.map(({position,space})=>Decoration.widget(position,()=>{
      const gap=document.createElement('span');
      gap.className='flow-line-gap';
      gap.style.height=space+'px';
      gap.setAttribute('aria-hidden','true');
      return gap;
    },{side:-1,key:position+':'+space}));
    editor.view.dispatch(editor.state.tr.setMeta(paginationKey,
      DecorationSet.create(editor.state.doc,widgets)).setMeta('addToHistory',false));
  }
  function textLines(block) {
    const walker=document.createTreeWalker(block,NodeFilter.SHOW_TEXT);
    const range=document.createRange();
    const lines=[];
    for (let text=walker.nextNode();text;text=walker.nextNode()) {
      for (let offset=0;offset<text.length;) {
        const length=text.data.codePointAt(offset)>0xffff?2:1;
        range.setStart(text,offset);
        range.setEnd(text,offset+length);
        const rect=range.getBoundingClientRect();
        const previous=lines.at(-1);
        if (rect.width && (!previous || rect.top>=previous.bottom-1)) {
          lines.push({top:rect.top,bottom:rect.bottom,
            position:editor.view.posAtDOM(text,offset)});
        } else if (previous) previous.bottom=Math.max(previous.bottom,rect.bottom);
        offset+=length;
      }
    }
    return lines;
  }
  let frame = 0;
  let editorBody;
  function paginate() {
    frame = 0;
    if (paper.classList.contains('flow-continuous')) return;
    const {height,margin} = richPageSettings(setup);
    const pageHeight = height * 4 / 3;
    const inset = margin * 4 / 3;
    const pitch = pageHeight + pageGap;
    if (paginationKey.getState(editor.state).find().length) setLineGaps([]);
    const blocks = [...editorBody.children];
    clearBreaks();
    const lineGaps=[];
    const rules = [];
    const origin = paper.getBoundingClientRect().top;
    // Measure the unpaginated document once, then accumulate visual gaps.
    const positions = blocks.map(block => ({block, rect:block.getBoundingClientRect()}));
    let offset = 0;
    let page = 0;
    let bottom = inset;
    for (const [index,{block,rect}] of positions.entries()) {
      const manual = block.hasAttribute('data-page-break');
      const top = rect.top - origin + offset;
      const end = page * pitch + pageHeight - inset;
      const nextStart = (page + 1) * pitch + inset;
      const fitsFreshPage = rect.height <= pageHeight - 2 * inset;
      if (manual || (top + rect.height > end + 0.5 && fitsFreshPage)) {
        const space = Math.max(0, nextStart - top - (manual ? rect.height : 0));
        rules.push('#' + scope + ' .tiptap > :nth-child(' + (index + 1) + '){--flow-break-space:' + space + 'px}');
        offset += space;
        page++;
      }
      if (!fitsFreshPage && !manual) {
        const rows=[...block.querySelectorAll('tr')];
        const fragments=rows.length ? rows.map(row=>row.getBoundingClientRect()) : textLines(block);
        for (const [fragmentIndex,fragment] of fragments.entries()) {
          const end=page*pitch+pageHeight-inset;
          const fragmentTop=fragment.top-origin+offset;
          if (fragment.bottom-origin+offset<=end+0.5 || fragmentTop<=page*pitch+inset+1) continue;
          const space=Math.max(0,(page+1)*pitch+inset-fragmentTop);
          if (rows.length) {
            const selector='#'+scope+' .tiptap > :nth-child('+(index+1)+') tr:nth-child('+(fragmentIndex+1)+')';
            rules.push(selector+'> :is(td,th){padding-top:calc(.45rem + '+space+'px)}');
          } else lineGaps.push({position:fragment.position,space});
          offset+=space;
          page++;
        }
      }
      bottom = rect.bottom - origin + offset;
      while (bottom > page * pitch + pageHeight + 0.5) page++;
    }
    if (stylesheet) for (const rule of rules) {
      const index = stylesheet.insertRule(rule, stylesheet.cssRules.length);
      breakRules.push(stylesheet.cssRules[index]);
    }
    if (lineGaps.length) setLineGaps(lineGaps);
    paper.style.minHeight = (page * pitch + pageHeight) + 'px';
    paper.dataset.pages = String(page + 1);
  }
  function schedulePagination() {
    if (editorBody && !frame) frame = requestAnimationFrame(paginate);
  }
  container.querySelector('[data-flow-page-view]')?.addEventListener('change',event=>{
    const showPages=event.target.checked;
    paper.classList.toggle('flow-continuous',!showPages);
    if (showPages) schedulePagination();
    else {
      clearBreaks();
      setLineGaps([]);
      paper.style.removeProperty('min-height');
      delete paper.dataset.pages;
    }
  });
  function updatePage() {
    const {width,height,margin} = richPageSettings(setup);
    paper.style.setProperty('--flow-width', width + 'pt');
    paper.style.setProperty('--flow-height', height + 'pt');
    paper.style.setProperty('--flow-margin', margin + 'pt');
    schedulePagination();
    for (const [name,value] of Object.entries(setup)) {
      if (!['pageSize','orientation','margin'].includes(name)) continue;
      paper.dataset[name]=value;
      const control=container.querySelector('[data-flow-select="'+name+'"]');
      if(control) control.value=value;
    }
  }
  updatePage();
  const model = shared ?? patch.history(patch.canonical('flow',{...(content??legacy(doc.rendered??doc.body,doc.formatted)),attrs:setup}));
  const snapshot = item => ({...item.getJSON(),attrs:{...setup}});
  const commit = item => {
    try {
      if (model.commit(patch.canonical('flow',snapshot(item)))) onEdit();
    } catch (error) {
      const previous=patch.legacy(model.value);
      Object.assign(setup,previous.attrs);
      updatePage();
      item.commands.setContent(previous,{emitUpdate:false});
      showError?.(error);
    }
  };
  const step = direction => {
    if (!model.step(direction)) return;
    const next=model.value;
    if (next.mode!=='flow') {queueMicrotask(()=>changeMode(next));return;}
    const value=patch.legacy(next);
    Object.assign(setup,value.attrs);
    updatePage();
    editor.commands.setContent(value,{emitUpdate:false});
    editor.commands.focus();
    sync(editor);
    onEdit();
  };
  const keys=Node.create({name:'formaHistoryKeys',addKeyboardShortcuts(){
    return {'Mod-z':()=>{step('undo');return true;},'Mod-y':()=>{step('redo');return true;},
      'Mod-Shift-z':()=>{step('redo');return true;}};
  }});
  const editor=new Editor({
    element:container.querySelector('.rich-edit'),
    extensions:[keys,StarterKit.configure({undoRedo:false,link:false,codeBlock:false,heading:{levels:[1,2,3]}}),TableKit.configure({table:{resizable:false}}),
      TextAlign.configure({types:['heading','paragraph']}),TextStyle,Color,FontSize,Highlight.configure({multicolor:true}),localImage,pageBreak,variable],
    content:content??legacy(doc.rendered??doc.body,doc.formatted),
    editable:!locked,injectCSS:false,
    editorProps:{attributes:{'aria-label':tr.text,role:'textbox','aria-multiline':'true'}},
    onUpdate:({editor})=>{commit(editor);sync(editor);schedulePagination();},
    onSelectionUpdate:({editor})=>sync(editor),
  });
  editor.registerPlugin(pagination);
  editorBody = editor.view.dom;
  const observer = new ResizeObserver(schedulePagination);
  observer.observe(editorBody);
  editorBody.addEventListener('load', schedulePagination, true);
  document.fonts?.ready.then(schedulePagination);
  schedulePagination();
  function sync(item) {
    const count=item.getText().trim().split(/\s+/).filter(Boolean).length;
    container.querySelector('.rich-status').textContent=`${tr.words} ${count}`;
    const table=container.querySelector('.rich-table-tools');
    if (!table) return;
    table.hidden=!item.isActive('table');
    const selection=item.state.selection;
    const horizontal=selection instanceof CellSelection &&
      selection.$anchorCell.start()===selection.$headCell.start() && selection.$anchorCell.pos!==selection.$headCell.pos;
    table.querySelector('[data-flow="mergeAcross"]').disabled=!horizontal;
    table.querySelector('[data-flow="splitCell"]').disabled=!item.can().splitCell();
    const imageTools=container.querySelector('.rich-image-tools');
    imageTools.hidden=!item.isActive('image');
    if (!imageTools.hidden) imageTools.querySelector('input').value=item.getAttributes('image').width??480;
    const checks={bold:'bold',italic:'italic',underline:'underline',strike:'strike',bullet:'bulletList',number:'orderedList',quote:'blockquote',highlight:'highlight'};
    for (const [key,mark] of Object.entries(checks)) container.querySelector(`[data-flow="${key}"]`).setAttribute('aria-pressed',String(item.isActive(mark)));
    container.querySelector('[data-flow-select="format"]').value=item.isActive('heading')?String(item.getAttributes('heading').level):'p';
  }
  sync(editor);
  container.addEventListener('pointerdown', event=>{
    if (event.target.closest('[data-flow]')) event.preventDefault();
  });
  container.addEventListener('click', event=>{
    const key=event.target.closest('[data-flow]')?.dataset.flow;
    if (!key||locked) return;
    const run=editor.chain().focus();
    if (key==='undo'||key==='redo') {step(key);return;}
    else if (['left','center','right','justify'].includes(key)) run.setTextAlign(key).run();
    else if (key==='table') run.insertTable({rows:3,cols:3,withHeaderRow:true}).run();
    else if (key==='break') run.insertContent({type:'pageBreak'}).run();
    else if (key==='mergeAcross') run.mergeCells().run();
    else if (key==='clear') run.unsetAllMarks().clearNodes().run();
    else {
      const commands={bold:'toggleBold',italic:'toggleItalic',underline:'toggleUnderline',strike:'toggleStrike',bullet:'toggleBulletList',
        number:'toggleOrderedList',quote:'toggleBlockquote',highlight:'toggleHighlight',rule:'setHorizontalRule',
        row:'addRowAfter',rowAbove:'addRowBefore',column:'addColumnAfter',columnLeft:'addColumnBefore',
        headerRow:'toggleHeaderRow',splitCell:'splitCell',removeRow:'deleteRow',removeColumn:'deleteColumn',removeTable:'deleteTable'};
      if (commands[key]) run[commands[key]]().run();
    }
    sync(editor);
  });
  container.addEventListener('change',async event=>{
    if (locked) return;
    const target=event.target,key=target.dataset.flowSelect, value=target.value;
    if (['pageSize','orientation','margin'].includes(key)) {setup[key]=value;updatePage();commit(editor);return;}
    if (key==='format') {
      if(value==='p') editor.chain().focus().setParagraph().run();
      else editor.chain().focus().setHeading({level:Number(value)}).run();
    }
    if (key==='size') {
      if (value) editor.chain().focus().setFontSize(value+'pt').run();
      else editor.chain().focus().unsetFontSize().run();
    }
    if (key==='variable'&&value) {
      editor.chain().focus().insertContent({type:'variable',attrs:{key:value}}).run();target.value='';
    }
    if (target.matches('[data-flow-image-width]') && target.checkValidity() && target.value && editor.isActive('image')) {
      editor.chain().focus().updateAttributes('image',{width:target.valueAsNumber}).run();
    }
    if (target.matches('[data-flow-color]')) editor.chain().focus().setColor(value).run();
    if (target.matches('[data-flow-upload]')&&target.files[0]) {
      const file=target.files[0];
      target.disabled=true;
      try {
        const uploaded=await upload(file,file.type==='image/svg+xml'||file.name.toLowerCase().endsWith('.svg')?'svg':'image');
        if (editor.isDestroyed) return;
        const image={type:'image',attrs:{src:'/api/v1/assets/'+uploaded.id,width:Math.min(480,uploaded.width),alt:file.name.slice(0,180)}};
        const selection=editor.state.selection;
        const anchor=selection instanceof CellSelection?selection.$anchorCell:selection.$from;
        const run=editor.chain().focus();
        for (let depth=anchor.depth;depth>0;depth--) {
          if (anchor.node(depth).type.name==='table') {
            run.insertContentAt(anchor.after(depth),image).run();
            return;
          }
        }
        run.insertContent(image).run();
      } catch(error) {showError(error);}
      finally {target.disabled=false;target.value='';}
    }
  });
  return {
    history:model,
    json:()=>({...editor.getJSON(),attrs:{...setup}}),
    text:()=>editor.getText({blockSeparator:'\n'}),
    selected:()=>editor.state.doc.textBetween(editor.state.selection.from,editor.state.selection.to,'\n',' ').trim(),
    replace:value=>editor.commands.setContent(value,{emitUpdate:true}),
    destroy:()=>{
      observer.disconnect();
      editorBody.removeEventListener('load', schedulePagination, true);
      cancelAnimationFrame(frame);
      editorBody = null;
      clearBreaks();
      editor.destroy();
    },
  };
}
window.FormaFlow={mount};
window.FormaPatch=patch;
