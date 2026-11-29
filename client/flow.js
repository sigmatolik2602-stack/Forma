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
  const tr=words[lang]??words.ru;
  const btn=(key)=>`<button type="button" data-flow="${key}" aria-label="${tr[key]}" title="${tr[key]}" class="flow-tool flow-${key}">${icons[key]??tr[key]}</button>`;
  const select=(key,options)=>`<label><span>${tr[key]}</span><select data-flow-select="${key}" aria-label="${tr[key]}">
    ${options.map(([value,label])=>`<option value="${value}">${label}</option>`).join('')}</select></label>`;
  container.innerHTML=`
    ${locked?'':`<div class="rich-ribbon">
      <div class="rich-tools">${btn('undo')}${btn('redo')}</div>
      <div class="rich-tools">${select('format',[['p',tr.paragraph],['1',tr.h1],['2',tr.h2],['3',tr.h3]])}
        ${select('size',[['','—'],...[8,9,10,11,12,14,16,18,20,24,28,32,40,48].map(size=>[size,size])])}
        ${['bold','italic','underline','strike'].map(btn).join('')}
        <label>${tr.color}<input type="color" data-flow-color value="#171923"></label>${btn('highlight')}${btn('clear')}
      </div>
      <div class="rich-tools">${['left','center','right','justify','bullet','number','quote'].map(btn).join('')}</div>
      <div class="rich-tools">${['table','rule','break'].map(btn).join('')}
        <label class="rich-upload">${tr.image}<input type="file" data-flow-upload accept="image/png,image/jpeg,image/svg+xml"></label>
        ${select('variable',[['','—'],['person.full_name',tr.recipient],['company.name',tr.company],['company.director','company.director'],['company.address','company.address'],['company.contacts','company.contacts'],['person.group','person.group'],['person.email','person.email'],['document.date',tr.date],['document.number',tr.docNumber]])}
      </div>
      <div class="rich-tools">${select('pageSize',[['a4','A4'],['letter','Letter'],['a5','A5']])}
        ${select('orientation',[['portrait',tr.portrait],['landscape',tr.landscape]])}
        ${select('margin',[['narrow',tr.narrow],['normal',tr.normal],['wide',tr.wide]])}</div>
      <div class="rich-tools rich-table-tools" hidden>${['row','column','removeRow','removeColumn','removeTable'].map(btn).join('')}</div>
    </div>`}
    <div class="rich-scroll"><article class="rich-paper"><div class="rich-edit"></div></article></div>
    <output class="rich-status"></output>`;
  let content=doc.rendered_rich??doc.rich;
  try { if (typeof content==='string') content=JSON.parse(content); }
  catch { content=null; }
  const setup={pageSize:'a4',orientation:'portrait',margin:'normal',...content?.attrs};
  function updatePage() {
    const paper=container.querySelector('.rich-paper');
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
    onUpdate:({editor})=>{commit(editor);sync(editor);},
    onSelectionUpdate:({editor})=>sync(editor),
  });
  function sync(item) {
    const count=item.getText().trim().split(/\s+/).filter(Boolean).length;
    container.querySelector('.rich-status').textContent=`${tr.words} ${count}`;
    const table=container.querySelector('.rich-table-tools');
    if (!table) return;
    table.hidden=!item.isActive('table');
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
    else if (key==='clear') run.unsetAllMarks().clearNodes().run();
    else {
      const commands={bold:'toggleBold',italic:'toggleItalic',underline:'toggleUnderline',strike:'toggleStrike',bullet:'toggleBulletList',
        number:'toggleOrderedList',quote:'toggleBlockquote',highlight:'toggleHighlight',rule:'setHorizontalRule',
        row:'addRowAfter',column:'addColumnAfter',removeRow:'deleteRow',removeColumn:'deleteColumn',removeTable:'deleteTable'};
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
    if (target.matches('[data-flow-color]')) editor.chain().focus().setColor(value).run();
    if (target.matches('[data-flow-upload]')&&target.files[0]) {
      const file=target.files[0];
      target.disabled=true;
      try {
        const uploaded=await upload(file,file.type==='image/svg+xml'||file.name.toLowerCase().endsWith('.svg')?'svg':'image');
        if (!editor.isDestroyed) editor.chain().focus().setImage({src:'/api/v1/assets/'+uploaded.id,width:Math.min(480,uploaded.width),alt:file.name.slice(0,180)}).run();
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
    destroy:()=>editor.destroy(),
  };
}
window.FormaFlow={mount};
window.FormaPatch=patch;
