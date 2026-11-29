window.FormaStudio = (() => {
  const labels = {
    ru: ['Холст', 'Текст', 'Рамка', 'Линия', 'Подпись', 'QR', 'Отменить', 'Повторить', 'Удалить', 'Страница', 'Ширина', 'Высота', 'Кегль', 'Цвет', 'Выравнивание', 'Выберите элемент'],
    en: ['Canvas', 'Text', 'Frame', 'Line', 'Signature', 'QR', 'Undo', 'Redo', 'Remove', 'Page', 'Width', 'Height', 'Font size', 'Color', 'Alignment', 'Select an element'],
    uz: ['Kanvas', 'Matn', 'Ramka', 'Chiziq', 'Imzo', 'QR', 'Bekor qilish', 'Takrorlash', 'O‘chirish', 'Sahifa', 'Eni', 'Bo‘yi', 'Kegl', 'Rang', 'Tekislash', 'Elementni tanlang']
  };
  const kinds = ['text', 'frame', 'line', 'signature', 'qr'];
  const sizes = {'A4 ↔':[297,210], A4:[210,297], A5:[148,210], A3:[297,420], Letter:[215.9,279.4]};
  const esc = (text) => String(text ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  function element(kind, values = {}) {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    const id = [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
    return {id,kind,text:'',x:20,y:20,width:70,height:20,size:14,align:'L',color:'#111111',...values};
  }
  const measure = document.createElement('canvas').getContext('2d');
  function wrap(text,width,size,bold) {
    measure.font = `${bold?'bold ':''}${size*25.4/72*10}px FormaSans, Arial`;
    const fits = value => measure.measureText(value).width<=Math.max(1,width)*10;
    return String(text??'').replace(/\r/g,'').split('\n').flatMap(paragraph=>{
      const rows=[];
      let row='';
      for (const word of paragraph.split(/ +/)) {
        const candidate=row?row+' '+word:word;
        if (row && !fits(candidate)) {rows.push(row);row=word;}
        else row=candidate;
        while (row.length>1 && !fits(row)) {
          const letters=Array.from(row);
          let count=1;
          while (count<letters.length&&fits(letters.slice(0,count+1).join(''))) count++;
          rows.push(letters.slice(0,count).join(''));
          row=letters.slice(count).join('');
        }
      }
      return [...rows,row];
    }).slice(0,100);
  }
  function initial(doc) {
    return {width:297,height:210,elements:[
      element('frame',{x:9,y:9,width:279,height:192}),
      element('frame',{x:12,y:12,width:273,height:186}),
      element('text',{x:25,y:31,width:247,height:28,text:doc.title,size:27,align:'C'}),
      element('text',{x:33,y:72,width:231,height:82,text:doc.body,align:'C'}),
      element('qr',{x:235,y:153,width:29,height:29})
    ]};
  }
  const paperSizes = {a4:[210,297],a5:[148,210],letter:[215.9,279.4]};
  const nodeText = node => node.type==='variable' ? '{{'+node.attrs.key+'}}' : node.text ?? (node.type === 'hardBreak' ? '\n' : (node.content ?? [])
    .map(nodeText).join(['listItem','orderedList','bulletList','blockquote','tableCell','tableHeader'].includes(node.type) ? '\n' : ''));

  function fromFlow(document) {
    let [width,height] = paperSizes[document.attrs?.pageSize] ?? paperSizes.a4;
    if (document.attrs?.orientation === 'landscape') [width,height] = [height,width];
    const margin = {narrow:12.7,normal:19.4,wide:25.4}[document.attrs?.margin] ?? 19.4;
    const usable = width - 2*margin;
    const sheet = () => ({width,height,background:'#ffffff',elements:[]});
    const pages = [sheet()];
    let y = margin;
    const nextPage = () => {
      if (pages.length === 12) throw Error('conversionLimit');
      pages.push(sheet());
      y = margin;
    };
    for (const block of document.content ?? []) {
      if (block.type === 'pageBreak') {nextPage();continue;}
      const size = block.type === 'heading' ? [24,20,16][(block.attrs?.level ?? 1)-1] : 12;
      const bold = block.type === 'heading' || Boolean(block.content?.[0]?.marks?.some(mark=>mark.type==='bold'));
      const text = nodeText(block);
      const align = {left:'L',center:'C',right:'R'}[block.attrs?.textAlign] ?? 'L';
      const asset_id = block.type === 'image' ? block.attrs?.src?.split('/').at(-1) : null;
      const cells = block.type === 'table' ? block.content.map(row=>row.content.flatMap(cell=>
        [nodeText(cell),...Array((cell.attrs?.colspan ?? 1)-1).fill('')])) : null;
      const header = Boolean(block.content?.[0]?.content?.every(cell=>cell.type==='tableHeader'));
      const kind = cells ? 'table' : asset_id ? 'image' : block.type === 'horizontalRule' ? 'line' : 'text';
      const columns = cells ? Math.max(...cells.map(row=>row.length)) : 0;
      if (cells && (cells.length>15 || columns>8 || cells.some(row=>row.some(cell=>cell.length>800)))) throw Error('conversionLimit');
      if (kind==='text' && text.length>4000) throw Error('conversionLimit');
      if (kind==='text' && !text && document.content.length===1) continue;
      const blockWidth = asset_id ? Math.min(usable, (block.attrs.width ?? 480)*25.4/96) : usable;
      const blockHeight = cells ? Math.max(...cells.flatMap(row=>row.map(cell=>wrap(cell,usable/columns-4,size,header).length)))*size*.48*cells.length+3*cells.length
        : asset_id ? blockWidth*.6 : kind==='line' ? 1 : Math.max(8,wrap(text,usable-6,size,bold).length*size*.48+4);
      if (blockHeight > height-2*margin) throw Error('conversionLimit');
      if (y+blockHeight > height-margin || pages.at(-1).elements.length===60) nextPage();
      pages.at(-1).elements.push(element(kind,{x:margin,y,width:blockWidth,height:blockHeight,size,bold,align,
        text:kind==='text' ? text : '',...(asset_id?{asset_id}:{}),
        ...(cells?{cells:cells.map(row=>[...row,...Array(columns-row.length).fill('')]),header}:{})}));
      y += blockHeight+3;
    }
    const [first,...rest] = pages;
    return {...first,pages:rest};
  }

  function toFlow(layout) {
    const paragraph = (text, attrs, marks) => ({type:'paragraph',attrs,content:String(text??'').split('\n')
      .flatMap((line,index)=>[...(index?[{type:'hardBreak'}]:[]),...(line?[{type:'text',text:line,marks}]:[])])});
    const content = [layout,...layout.pages].flatMap((sheet,index) => [
      ...(index ? [{type:'pageBreak'}] : []),
      ...[...sheet.elements].filter(item=>!item.hidden).sort((a,b)=>a.y-b.y||a.x-b.x).flatMap(item=>{
        if (item.kind === 'table') return [{type:'table',content:item.cells.map((row,i)=>({type:'tableRow',
          content:row.map(cell=>({type:item.header&&i===0?'tableHeader':'tableCell',content:[paragraph(cell)]}))}))}];
        if (item.kind === 'image' && item.slot !== 'background') return [{type:'image',attrs:{
          src:'/api/v1/assets/'+item.asset_id,width:Math.round(item.width*96/25.4)}}];
        if (!['text','heading','variable_text','signature'].includes(item.kind)) return [];
        const fontSize = Math.min(48,Math.max(8,item.size??14))+'pt';
        return [paragraph(item.text,{textAlign:{L:'left',C:'center',R:'right'}[item.align]??'left'},
          [{type:'textStyle',attrs:{fontSize,color:item.color}},...(item.bold?[{type:'bold'}]:[])])];
      })
    ]);
    const orientation = layout.width>layout.height ? 'landscape' : 'portrait';
    const dimensions = [layout.width,layout.height].sort((a,b)=>a-b);
    const pageSize = Object.keys(paperSizes).find(key=>paperSizes[key].every((size,i)=>Math.abs(size-dimensions[i])<=1)) ?? 'a4';
    return {type:'doc',attrs:{pageSize,orientation},content:content.length?content:[paragraph('')]};
  }

  function mount(container, doc, lang, locked, markDirty, upload, showError, shared, changeMode) {
    const [canvasLabel,...names] = labels[lang] ?? labels.ru;
    let value = doc.rendered_layout ?? doc.layout;
    let layout = typeof value === 'string' ? JSON.parse(value) : structuredClone(value ?? initial(doc));
    layout.pages ??= [];
    let pageIndex = Math.min(layout.pages.length,Math.max(0,doc.preview_page ?? 0));
    let canvas = layout;
    let selected = null;
    let group = new Set();
    let grid = 0;
    let guides = {};
    let marquee = null;
    const selection = () => canvas.elements.filter(item=>!item.hidden && (item.id===selected || group.has(item.id)));
    const movable = () => selection().filter(item=>!item.locked);
    const bounds = list => ({
      x:Math.min(...list.map(item=>item.x)),y:Math.min(...list.map(item=>item.y)),
      right:Math.max(...list.map(item=>item.x+item.width)),bottom:Math.max(...list.map(item=>item.y+item.height))
    });
    const clamp = (value,min,max) => Math.max(min,Math.min(max,value));
    const geometryWords = ({
      ru:['Сетка','Направляющие','Выбрано','Слева','По центру','Справа','Сверху','По середине','Снизу','Распределить ↔','Распределить ↕','Угол · °','Заголовок','Переменная','Место печати'],
      en:['Grid','Guides','Selected','Left','Center','Right','Top','Middle','Bottom','Distribute ↔','Distribute ↕','Angle · °','Heading','Variable','Stamp'],
      uz:['To‘r','Yo‘naltirgichlar','Tanlandi','Chap','Markaz','O‘ng','Tepa','O‘rta','Past','Taqsimlash ↔','Taqsimlash ↕','Burchak · °','Sarlavha','O‘zgaruvchi','Muhr']
    })[lang]??[];
    const pageWords = ({
      ru:['Дублировать лист','Лист раньше','Лист позже','Название слоя','Безопасная зона'],
      en:['Duplicate page','Move page up','Move page down','Layer name','Print safe area'],
      uz:['Sahifani nusxalash','Sahifani oldinga','Sahifani orqaga','Qatlam nomi','Bosma xavfsiz hududi']
    })[lang]??[];
    const assetWords=({
      ru:['Изображение подписи / печати','Убрать изображение','Стиль рамки','Одинарная','Двойная'],
      en:['Signature / stamp image','Remove image','Frame style','Single','Double'],
      uz:['Imzo / muhr tasviri','Tasvirni olib tashlash','Ramka uslubi','Bitta','Ikki qavat']
    })[lang]??[];
    let smart = true;
    let safeArea = false;
    const chartId=element('line').id;
    let zoom=1, panX=0, panY=0, panDrag=null, spaceHeld=false, hand=false;
    const fitLabel={ru:'Весь лист',en:'Fit page',uz:'Butun sahifa'}[lang]??'Fit page';
    const handLabel={ru:'Рука',en:'Hand tool',uz:'Qo‘l asbobi'}[lang]??'Hand tool';
    function updateView() {
      const board=container.querySelector('.studio-board');
      board.style.setProperty('--canvas-zoom',zoom);
      board.style.setProperty('--canvas-pan-x',panX+'px');
      board.style.setProperty('--canvas-pan-y',panY+'px');
      container.querySelector('[data-studio-zoom-value]').textContent=Math.round(zoom*100)+'%';
      container.querySelector('.studio-viewport').classList.toggle('studio-hand',hand||spaceHeld||Boolean(panDrag));
      container.querySelector('[data-studio="hand"]').setAttribute('aria-pressed',String(hand));
    }
    function changeZoom(next,x,y) {
      const viewport=container.querySelector('.studio-viewport').getBoundingClientRect();
      const focalX=(x??viewport.left+viewport.width/2)-viewport.left-viewport.width/2;
      const focalY=(y??viewport.top+viewport.height/2)-viewport.top-viewport.height/2;
      const previous=zoom;
      zoom=clamp(next,.25,8);
      panX=focalX-(focalX-panX)*zoom/previous;
      panY=focalY-(focalY-panY)*zoom/previous;
      updateView();
    }
    container.tabIndex = locked ? -1 : 0;
    const patch = window.FormaPatch;
    const model = shared ?? patch.history(patch.canonical('canvas',layout));
    const label = (key) => names[key];
    const tableLabels = {
      ru:['Таблица','Строки','Столбцы','Строка заголовка','Ячейка','Добавить страницу','Удалить страницу'],
      en:['Table','Rows','Columns','Header row','Cell','Add page','Remove page'],
      uz:['Jadval','Qatorlar','Ustunlar','Sarlavha qatori','Katak','Sahifa qo‘shish','Sahifani o‘chirish']
    }[lang] ?? [];
    const controls = {
      ru:['Логотип','Фон страницы','Цвет фона','Элементы страницы','Выше','Ниже','Жирный'],
      en:['Logo','Page background','Background color','Page elements','Raise','Lower','Bold'],
      uz:['Logotip','Sahifa foni','Fon rangi','Sahifa elementlari','Yuqoriga','Pastga','Qalin']
    }[lang] ?? [];
    const tools = {
      ru:{icon:'Загрузить иконку',rectangle:'Прямоугольник',ellipse:'Овал',duplicate:'Копировать элемент',locked:'Закрепить',unlocked:'Разблокировать',hidden:'Скрыть',visible:'Показать',fill:'Заливка',noFill:'Убрать заливку',opacity:'Непрозрачность',zoom:'Масштаб',fit:'По ширине',center:'По центру страницы',empty:'Нажмите на элемент или выберите слой'},
      en:{icon:'Upload icon',rectangle:'Rectangle',ellipse:'Ellipse',duplicate:'Duplicate element',locked:'Lock',unlocked:'Unlock',hidden:'Hide',visible:'Show',fill:'Fill',noFill:'Remove fill',opacity:'Opacity',zoom:'Zoom',fit:'Fit width',center:'Center on page',empty:'Select an element on the page or from the layer list'},
      uz:{icon:'Belgi yuklash',rectangle:'To‘rtburchak',ellipse:'Oval',duplicate:'Elementdan nusxa olish',locked:'Qulflash',unlocked:'Qulfni ochish',hidden:'Yashirish',visible:'Ko‘rsatish',fill:'To‘ldirish',noFill:'To‘ldirishni olib tashlash',opacity:'Shaffoflik',zoom:'Masshtab',fit:'Eniga mos',center:'Sahifa o‘rtasiga',empty:'Sahifa yoki ro‘yxatdan element tanlang'}
    }[lang] ?? {};
    const imageLabel = {ru:'Изображение',en:'Image',uz:'Rasm'}[lang] ?? 'Изображение';
    const action = (key, name, disabled = false) =>
      `<button type="button" data-studio="${key}" ${disabled ? 'disabled' : ''}>${esc(name)}</button>`;
    const unit = (name, title, value, min, max) =>
      `<label>${esc(title)}<input data-studio-field="${name}" type="number" min="${min}" max="${max}" step="${['rows','columns'].includes(name) ? 1 : 'any'}" value="${value}"></label>`;
    function current() { return canvas.elements.find((item) => item.id === selected); }
    const boardMarkup = () => `<rect width="${canvas.width}" height="${canvas.height}" fill="${esc(canvas.background ?? '#ffffff')}"/>` +
      (!locked && grid ? `<defs><pattern id="grid-${chartId}" width="${grid}" height="${grid}" patternUnits="userSpaceOnUse">
        <path d="M ${grid} 0 H 0 V ${grid}" fill="none" stroke="#b9c6d5" stroke-width=".2"/></pattern></defs>
        <rect width="${canvas.width}" height="${canvas.height}" fill="url(#grid-${chartId})"/>` : '') +
      (!locked && safeArea ? `<rect class="studio-guide" x="10" y="10" width="${canvas.width-20}" height="${canvas.height-20}" fill="none"/>` : '') +
      canvas.elements.map(item=>drawElement(item,item.id===selected||group.has(item.id))).join('') +
      (!locked && smart ? `${guides.x!=null?`<path class="studio-guide" d="M${guides.x} 0 V${canvas.height}"/>`:''}
        ${guides.y!=null?`<path class="studio-guide" d="M0 ${guides.y} H${canvas.width}"/>`:''}` : '') +
      (marquee ? `<rect class="studio-marquee" x="${marquee.x}" y="${marquee.y}" width="${marquee.right-marquee.x}" height="${marquee.bottom-marquee.y}"/>` : '');
    function ruler(horizontal) {
      const length=horizontal?canvas.width:canvas.height;
      return `<svg class="studio-ruler ${horizontal?'horizontal':'vertical'}" viewBox="0 0 ${horizontal?length+' 8':'8 '+length}" aria-hidden="true">
        ${Array.from({length:Math.floor(length/5)+1},(_,i)=>{
          const n=i*5, major=i%2===0, tick=major?4:2;
          return horizontal ? `<path d="M${n} 8 v-${tick}"/>${major?`<text x="${n+.7}" y="3.5">${n}</text>`:''}`
            : `<path d="M8 ${n} h-${tick}"/>${major?`<text transform="translate(3.5 ${n+.7}) rotate(90)">${n}</text>`:''}`;
        }).join('')}</svg>`;
    }
    function redrawBoard() { container.querySelector('[data-board]').innerHTML=boardMarkup(); }
    function duplicateSelection() {
      const items=movable();
      if (!items.length || canvas.elements.length+items.length>60) return;
      const box=bounds(items);
      const dx=Math.min(5,canvas.width-box.right),dy=Math.min(5,canvas.height-box.bottom);
      const copies=items.map(item=>{
        const {id,...fields}=structuredClone(item);
        return element(item.kind,{...fields,slot:['logo','background'].includes(item.slot)?null:item.slot,
          x:item.x+dx,y:item.y+dy});
      });
      canvas.elements.push(...copies);
      group=new Set(copies.slice(1).map(item=>item.id));
      selected=copies[0].id;
    }
    function commit(before) {
      try {
        if (model.commit(patch.canonical('canvas',layout))) markDirty();
      } catch (error) {
        layout=before;
        showError?.(error);
      }
    }
    function draw() {
      pageIndex = Math.min(pageIndex,layout.pages.length);
      canvas = pageIndex === 0 ? layout : layout.pages[pageIndex-1];
      group = new Set([...group].filter(id=>canvas.elements.some(item=>item.id===id)));
      const e = current();
      const pageOptions = Object.entries(sizes).map(([key, [w,h]]) =>
        `<option ${canvas.width === w && canvas.height === h ? 'selected' : ''}>${key}</option>`).join('');
      const isPreset = Object.values(sizes).some(([w,h]) => w === canvas.width && h === canvas.height);
      const files = (label,slot) => `<label class="studio-upload">${esc(label)}<input type="file"
        accept="image/png,image/jpeg,.svg,.pdf" data-studio-file="${slot}"></label>`;
      const active = selection();
      const transferLabel={ru:'На следующий лист',en:'Move to next page',uz:'Keyingi sahifaga'}[lang];
      const layerLabels={ru:['На передний план','На задний план'],en:['Bring to front','Send to back'],uz:['Oldinga','Orqaga']}[lang];
      const layerActions=action('front',layerLabels[0],!movable().length)+action('back',layerLabels[1],!movable().length);
      const groupActions=['left','center','right','top','middle','bottom','distribute-x','distribute-y'];
      const properties = active.length>1 ? `<p>${geometryWords[2]}: ${active.length}</p><div class="actions">
        ${groupActions.map((key,index)=>action('group:'+key,geometryWords[index+3],movable().length<(index>=6?3:2))).join('')}
        ${action('duplicate',tools.duplicate,canvas.elements.length+movable().length>60||!movable().length)}${layerActions}
        ${action('move-next-page',transferLabel,movable().length!==active.length)}
        </div>` : e ? `
        <div class="studio-property-actions">
          ${action('lock',e.locked ? tools.unlocked : tools.locked)}
          ${action('visibility',e.hidden ? tools.visible : tools.hidden)}
          ${action('move-next-page',transferLabel,e.locked||e.hidden)}
        </div>
        <fieldset ${e.locked?'disabled':''} class="studio-fields">
        <label class="studio-text">${pageWords[3]}<input maxlength="100" data-studio-field="name" value="${esc(e.name??'')}"></label>
        ${unit('x','X · mm',e.x,0,600)}${unit('y','Y · mm',e.y,0,600)}
        ${unit('rotation',geometryWords[11],e.rotation??0,0,360)}${unit('width',label(9)+' · mm',e.width,1,600)}${unit('height',label(10)+' · mm',e.height,1,600)}
        ${e.kind === 'table' ? `${unit('rows',tableLabels[1],e.cells.length,1,15)}
          ${unit('columns',tableLabels[2],e.cells[0].length,1,8)}
          <label><input type="checkbox" data-studio-field="header" ${e.header ? 'checked' : ''}>${esc(tableLabels[3])}</label>
          ${unit('size',label(11),e.size,6,96)}
          <div class="table-wrap studio-text"><table class="studio-cells"><tbody>${e.cells.map((row,r) => `<tr>${row.map((text,c) =>
            `<td><textarea data-studio-cell="${r}:${c}" aria-label="${esc(tableLabels[4])} ${r+1} · ${c+1}" maxlength="800">${esc(text)}</textarea></td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}
        ${['signature','stamp'].includes(e.kind)?`<label class="studio-text">${assetWords[0]}<input type="file" accept="image/png,image/jpeg,.svg" data-studio-mark></label>
          ${e.mark_asset_id?action('remove-mark',assetWords[1]):''}`:''}
        ${e.kind==='frame'?`<label>${assetWords[2]}<select data-studio-field="frame_style">
          <option value="single" ${e.frame_style!=='double'?'selected':''}>${assetWords[3]}</option>
          <option value="double" ${e.frame_style==='double'?'selected':''}>${assetWords[4]}</option></select></label>`:''}
        ${['text','heading','variable_text','signature'].includes(e.kind) ? `<label class="studio-text">${label(0)}<textarea data-studio-field="text" maxlength="4000">${esc(e.text)}</textarea></label>
          ${unit('size',label(11),e.size,6,96)}<label><input type="checkbox" data-studio-field="bold" ${e.bold ? 'checked' : ''}>${controls[6]}</label><label>${label(13)}<select data-studio-field="align">
          ${['L','C','R'].map((align) => `<option ${align === e.align ? 'selected' : ''}>${align}</option>`).join('')}</select></label>` : ''}
        <label>${label(12)}<input type="color" data-studio-field="color" value="${e.color}"></label>
        ${['frame','rectangle','ellipse'].includes(e.kind) ? `<label>${tools.fill}<input type="color" data-studio-field="fill" value="${e.fill ?? '#e2e8f0'}"></label>
          ${e.fill ? action('no-fill',tools.noFill) : ''}` : ''}
        <label>${tools.opacity}<input type="range" min="0" max="1" step=".01" data-studio-field="opacity" value="${e.opacity ?? 1}"></label>
        ${action('duplicate',tools.duplicate,canvas.elements.length>=60)}${action('center',tools.center)}
        ${layerActions}${action('raise',controls[4],canvas.elements.at(-1) === e)}${action('lower',controls[5],canvas.elements[0] === e)}${action('remove',label(7))}
        </fieldset>` : `<p class="muted">${tools.empty}</p>`;
      const libraryTools = kinds.map((kind,index) => action('add:'+kind,label(index),canvas.elements.length >= 60)).join('') + action('add:logo',controls[0],canvas.elements.length>=60) + action('add:heading',geometryWords[12],canvas.elements.length>=60) + action('add:variable_text',geometryWords[13],canvas.elements.length>=60) + action('add:stamp',geometryWords[14],canvas.elements.length>=60) + action('add:table',tableLabels[0],canvas.elements.length >= 60) + action('add:rectangle',tools.rectangle,canvas.elements.length >= 60) + action('add:ellipse',tools.ellipse,canvas.elements.length >= 60) +
        action('add-page',tableLabels[5],layout.pages.length >= 11) + action('remove-page',tableLabels[6],layout.pages.length===0) +
        action('duplicate-page',pageWords[0],layout.pages.length>=11) + action('page-up',pageWords[1],pageIndex===0) +
        action('page-down',pageWords[2],pageIndex===layout.pages.length) +
        (canvas.elements.length < 60 ? files(imageLabel,'image')+files(tools.icon,'icon')+files(controls[0],'logo')+files(controls[1],'background') : '') +
        `<label>${geometryWords[0]}<select data-canvas-grid>${[0,5,10].map(n=>`<option value="${n}" ${n===grid?'selected':''}>${n?n+' mm':'—'}</option>`).join('')}</select></label>
        <label><input type="checkbox" data-canvas-guides ${smart?'checked':''}>${geometryWords[1]}</label>
        <label><input type="checkbox" data-canvas-safe ${safeArea?'checked':''}>${pageWords[4]}</label>
        <label>${controls[2]}<input type="color" data-studio-field="background" value="${esc(canvas.background ?? '#ffffff')}"></label>` +
        `<label>${label(8)}<select data-studio-field="page">${isPreset ? '' : '<option selected>mm</option>'}${pageOptions}</select></label>`;
      container.innerHTML = `<div class="studio-toolbar actions"><label>${label(8)}<select data-studio-page>${[layout,...layout.pages].map((_,index) =>
          `<option value="${index}" ${pageIndex === index ? 'selected' : ''}>${index+1}</option>`).join('')}</select></label>
        <div class="studio-view-tools" role="group" aria-label="${tools.zoom}">
          <button type="button" data-studio="zoom-out" aria-label="${tools.zoom} −">−</button>
          <output data-studio-zoom-value>100%</output>
          <button type="button" data-studio="zoom-in" aria-label="${tools.zoom} +">+</button>
          ${action('fit-view',fitLabel)}${action('hand',handLabel)}
        </div>
        ${locked?'':action('undo',label(5),!model.canUndo)+action('redo',label(6),!model.canRedo)}</div>
        <div class="studio-workspace ${locked?'':'studio-design-layout'}">
          ${locked?'':`<aside class="studio-library">
            <label>${controls[3]}<select data-studio-select size="${Math.min(6,Math.max(2,canvas.elements.length+1))}">
              <option value="">—</option>${canvas.elements.slice().reverse().map(item=>`<option value="${item.id}" ${item.id===selected?'selected':''}>
                ${esc(item.name || (item.slot==='logo'?controls[0]:item.slot==='background'?controls[1]:
                  (item.text.split('\n')[0].slice(0,55)||item.kind)))}</option>`).join('')}
            </select></label>
            <div class="studio-library-tools actions">${libraryTools}</div>
          </aside>`}
        <div class="studio-viewport"><div class="studio-board" style="--canvas-ratio:${canvas.width/canvas.height}">${locked?'':ruler(true)+ruler(false)}<svg data-board role="img" aria-label="${canvasLabel}" viewBox="0 0 ${canvas.width} ${canvas.height}">
          ${boardMarkup()}
        </svg></div></div>${locked?'':`<aside class="studio-inspector">
          <div class="studio-properties">${properties}</div></aside>`}</div>`;
      const viewport=container.querySelector('.studio-viewport');
      const top=viewport.getBoundingClientRect().top+window.scrollY;
      viewport.style.setProperty('--studio-stage-top',Math.ceil(top)+'px');
      updateView();
    }
    function drawElement(e, active) {
      if (e.hidden) return '';
      const {x,y,width:w,height:h,color:c} = e;
      const angle = e.align === 'C' ? ['middle',x+w/2] : e.align === 'R' ? ['end',x+w-2] : ['start',x+2];
      const lines = wrap(e.text,w-4,e.size,e.bold);
      const text = `<clipPath id="clip-${e.id}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath>
        <text fill="${c}" font-weight="${e.bold ? 700 : 400}" font-size="${e.size * .3528}" text-anchor="${angle[0]}" clip-path="url(#clip-${e.id})" pointer-events="none">
        ${lines.map((line,index) => `<tspan x="${angle[1]}" y="${y + e.size * 25.4/72 * (1+index*1.27)}">${esc(line)}</tspan>`).join('')}</text>`;
      const frame = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${e.fill ?? 'none'}" stroke="${c}" stroke-width=".35"/>`;
      const line = `<line x1="${x}" x2="${x+w}" y1="${y+h}" y2="${y+h}" stroke="${c}" stroke-width=".35"/>`;
      const qr = doc.id && doc.token
        ? `<image href="/api/v1/documents/${esc(doc.id)}/qr" x="${x}" y="${y}" width="${w}" height="${h}"/>`
        : frame + `<text x="${x+w/2}" y="${y+h/2}" dominant-baseline="middle" text-anchor="middle" font-size="5" fill="${c}">QR</text>`;
      const image = e.asset_id ? `<image href="/api/v1/assets/${esc(e.asset_id)}" x="${x}" y="${y}" width="${w}" height="${h}"/>` : '';
      const table = e.kind === 'table' ? e.cells.map((row,r) => row.map((cell,n) => {
        const cw = w / row.length, ch = h / e.cells.length;
        const cx = x + n*cw, cy = y + r*ch;
        const id = `table-${e.id}-${r}-${n}`;
        return `<clipPath id="${id}"><rect x="${cx+1}" y="${cy}" width="${Math.max(0,cw-2)}" height="${ch}"/></clipPath>
          <rect x="${cx}" y="${cy}" width="${cw}" height="${ch}" fill="${e.header && r === 0 ? '#ebebeb' : 'none'}" stroke="${c}" stroke-width=".3"/>
          <text fill="${c}" font-size="${e.size*.3528}" font-weight="${e.bold?700:400}" clip-path="url(#${id})">${wrap(cell,cw-2,e.size,e.bold).map((part,index) =>
            `<tspan x="${cx+1}" y="${cy+1+e.size*25.4/72*(1+index*1.27)}">${esc(part)}</tspan>`).join('')}</text>`;
      }).join('')).join('') : '';
      const logo = `<text x="${x}" y="${y+e.size*.36}" fill="${c}" font-weight="700" font-size="${e.size*.3528}">Atlas</text>`;
      const ellipse=`<ellipse cx="${x+w/2}" cy="${y+h/2}" rx="${w/2}" ry="${h/2}" fill="${e.fill ?? 'none'}" stroke="${c}" stroke-width=".35"/>`;
      const stamp = `<ellipse cx="${x+w/2}" cy="${y+h/2}" rx="${w/2}" ry="${h/2}" fill="none" stroke="${c}" stroke-width=".45" stroke-dasharray="2 1"/>`;
      const mark=e.mark_asset_id?`<image href="/api/v1/assets/${esc(e.mark_asset_id)}" x="${e.kind==='signature'?x+w*.4:x}" y="${y}"
        width="${e.kind==='signature'?w*.3:w}" height="${h}"/>`:'';
      const inner=e.kind==='frame'&&e.frame_style==='double'&&w>4&&h>4
        ? `<rect x="${x+2}" y="${y+2}" width="${w-4}" height="${h-4}" fill="none" stroke="${c}" stroke-width=".35"/>`:'';
      const shape = {text,heading:text,variable_text:text,stamp:mark||stamp,frame:frame+inner,line,signature:text+line+mark,qr,image,table,logo,rectangle:frame,ellipse}[e.kind];
      const hit = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="transparent" stroke="${active ? '#2563eb' : 'transparent'}"
        stroke-width=".6" pointer-events="${(e.kind === 'frame' || e.slot === 'background') ? 'stroke' : 'all'}"/>`;
      const grip = active && selection().length===1 && !e.locked && !locked
        ? [[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]].map(([dx,dy])=>
            `<circle data-resize="${dx},${dy}" cx="${x+(dx+1)*w/2}" cy="${y+(dy+1)*h/2}" r="1.7" fill="#2563eb" stroke="white" stroke-width=".4"/>`).join('') : '';
      return `<g data-element="${e.id}" transform="rotate(${Number(e.rotation)||0} ${x+w/2} ${y+h/2})"><g opacity="${e.opacity ?? 1}">${shape}</g>${hit}${grip}</g>`;
    }
    container.addEventListener('click', (event) => {
      const key = event.target.closest('[data-studio]')?.dataset.studio;
      if (!key) return;
      if (key==='zoom-in'||key==='zoom-out') {
        changeZoom(zoom*(key==='zoom-in'?1.25:.8));
        return;
      }
      if (key==='fit-view') {zoom=1;panX=panY=0;updateView();return;}
      if (key==='hand') {hand=!hand;updateView();return;}
      if (locked) return;
      if (key === 'undo' || key === 'redo') {
        if (!model.step(key)) return;
        const next=model.value;
        if (next.mode!=='canvas') {changeMode(next);return;}
        layout=patch.legacy(next);
        markDirty();
      } else {
        const before = structuredClone(layout);
        if (key==='move-next-page') {
          const items=movable();
          const next=layout.pages[pageIndex];
          if (!items.length || (!next && layout.pages.length>=11)) return;
          const target=next??{width:canvas.width,height:canvas.height,background:'#ffffff',elements:[]};
          const box=bounds(items);
          if (target.elements.length+items.length>60 ||
              box.right-box.x>target.width || box.bottom-box.y>target.height) return;
          const occupied=target.elements.filter(item=>!item.hidden && item.slot!=='background');
          const start=occupied.length?Math.max(...occupied.map(item=>item.y+item.height))+5:10;
          if (start+box.bottom-box.y>target.height) return;
          const dx=Math.min(box.x,target.width-(box.right-box.x))-box.x;
          canvas.elements=canvas.elements.filter(item=>!items.includes(item));
          for (const item of items) { item.x+=dx; item.y+=start-box.y; }
          target.elements.push(...items);
          if (!next) layout.pages.push(target);
          pageIndex++;
        } else if (key.startsWith('group:')) {
          const items=movable(), edge=key.split(':')[1], box=bounds(items);
          if (edge.startsWith('distribute-')) {
            const horizontal=edge.endsWith('x'), pos=horizontal?'x':'y', dim=horizontal?'width':'height';
            const sorted=[...items].sort((a,b)=>a[pos]-b[pos]);
            const total=sorted.reduce((sum,item)=>sum+item[dim],0);
            const gap=((horizontal?box.right:box.bottom)-box[pos]-total)/(sorted.length-1);
            let offset=box[pos];
            for (const item of sorted) {item[pos]=clamp(offset,0,canvas[dim]-item[dim]);offset+=item[dim]+gap;}
          } else for (const item of items) {
            if (edge==='left') item.x=box.x;
            if (edge==='center') item.x=(box.x+box.right-item.width)/2;
            if (edge==='right') item.x=box.right-item.width;
            if (edge==='top') item.y=box.y;
            if (edge==='middle') item.y=(box.y+box.bottom-item.height)/2;
            if (edge==='bottom') item.y=box.bottom-item.height;
          }
        } else if (['add-page','remove-page','duplicate-page','page-up','page-down'].includes(key)) {
          const {pages,...first}=layout;
          const sheets=[first,...pages];
          if (key==='add-page') {
            sheets.push({width:canvas.width,height:canvas.height,elements:[]});
            pageIndex=sheets.length-1;
          } else if (key==='remove-page') {
            sheets.splice(pageIndex,1);
            pageIndex=Math.min(pageIndex,sheets.length-1);
          } else if (key==='duplicate-page') {
            const copy=structuredClone(sheets[pageIndex]);
            copy.elements=copy.elements.map(({id,...item})=>element(item.kind,item));
            sheets.splice(++pageIndex,0,copy);
          } else {
            const next=pageIndex+(key==='page-up'?-1:1);
            [sheets[next],sheets[pageIndex]]=[sheets[pageIndex],sheets[next]];
            pageIndex=next;
          }
          const [head,...rest]=sheets;
          layout={...head,pages:rest};
          selected=null;
          group.clear();
        } else if (key === 'lock' || key === 'visibility') {
          const item=current();
          if (key==='lock') item.locked=!item.locked;
          else item.hidden=!item.hidden;
        } else if (key === 'duplicate') {
          duplicateSelection();
        } else if (key === 'front' || key === 'back') {
          const ids=new Set(movable().map(item=>item.id));
          const moved=canvas.elements.filter(item=>ids.has(item.id));
          const remaining=canvas.elements.filter(item=>!ids.has(item.id));
          canvas.elements=key==='front'?[...remaining,...moved]:[...moved,...remaining];
        } else if (key === 'remove-mark') {
          current().mark_asset_id=null;
        } else if (key === 'no-fill') {
          current().fill=null;
        } else if (key === 'center') {
          const item=current();
          item.x=(canvas.width-item.width)/2;
          item.y=(canvas.height-item.height)/2;
        } else if (key === 'raise' || key === 'lower') {
          const index = canvas.elements.indexOf(current());
          const other = index + (key === 'raise' ? 1 : -1);
          if (index >= 0 && other >= 0 && other < canvas.elements.length) {
            [canvas.elements[index],canvas.elements[other]] = [canvas.elements[other],canvas.elements[index]];
          }
        } else if (key === 'remove') {
          const ids=new Set(movable().map(item=>item.id));
          canvas.elements = canvas.elements.filter(item=>!ids.has(item.id));
          group.clear();
          selected = null;
        } else if (key.startsWith('add:')) {
          const kind = key.split(':')[1];
          group.clear();
          const item = element(kind,{width:Math.min(canvas.width-20,kind==='qr' ? 25 : 70),height:kind === 'table' ? 36 : 20});
          if (kind === 'rectangle' || kind === 'ellipse') item.fill='#e2e8f0';
          if (kind === 'table') Object.assign(item,{cells:[['',''],['','']],header:true,size:11});
          if (kind === 'text' || kind === 'signature') item.text = label(kinds.indexOf(kind));
          if (kind==='logo') Object.assign(item,doc.orgLogo?{kind:'image',asset_id:doc.orgLogo,slot:'logo'}:{slot:'logo',bold:true,size:24});
          if (kind==='heading') Object.assign(item,{text:geometryWords[12],bold:true,size:24});
          if (kind==='variable_text') item.text='{{person.full_name}}';
          canvas.elements.push(item);
          selected = item.id;
        }
        commit(before);
      }
      draw();
    });
    container.addEventListener('change', async (event) => {
      if (event.target.matches('[data-canvas-safe]')) { safeArea=event.target.checked; redrawBoard(); return; }
      if (event.target.matches('[data-canvas-grid]')) { grid=Number(event.target.value); redrawBoard(); return; }
      if (event.target.matches('[data-canvas-guides]')) { smart=event.target.checked; redrawBoard(); return; }

      if (event.target.matches('[data-studio-select]')) {
        group.clear();
        selected = event.target.value;
        draw();
        return;
      }
      if (event.target.matches('[data-studio-page]')) {
        pageIndex = Number(event.target.value);
        zoom=1;panX=panY=0;
        group.clear();
        selected = null;
        draw();
        return;
      }
      if (event.target.dataset.studioCell && current()?.kind === 'table' && !locked) {
        const [row,col] = event.target.dataset.studioCell.split(':').map(Number);
        const before = structuredClone(layout);
        current().cells[row][col] = event.target.value;
        commit(before);
        redrawBoard();
        return;
      }
      if (event.target.matches('[data-studio-mark]')) {
        const input=event.target,item=current(),file=input.files[0];
        if (locked || !item || item.locked || !file) return;
        input.disabled=true;
        try {
          const asset=await upload(file,file.name.toLowerCase().endsWith('.svg')?'svg':'image');
          if (!container.isConnected || current()!==item || item.locked) return;
          const before=structuredClone(layout);
          item.mark_asset_id=asset.id;
          commit(before);draw();
        } catch (error) {showError(error);}
        finally {input.disabled=false;input.value='';}
        return;
      }
      if (event.target.matches('[data-studio-file]')) {
        const input = event.target;
        if (locked || !input.files[0] || canvas.elements.length >= 60) return;
        const page = canvas;
        input.disabled = true;
        try {
          const file = input.files[0];
          const suffix = file.name.toLowerCase().split('.').pop();
          const format = ['pdf','svg'].includes(suffix) ? suffix : 'image';
          const asset = await upload(file,format);
          if (!container.isConnected || canvas !== page || canvas.elements.length >= 60) return;
          const before = structuredClone(layout);
          const slot = input.dataset.studioFile;
          const previous = canvas.elements.find(item => item.slot === slot);
          const scale = Math.min(Math.min(90,canvas.width-20) / asset.width, Math.min(65,canvas.height-20) / asset.height);
          const geometry = slot === 'icon' ? {width:14,height:14,slot} : slot === 'background'
            ? {x:0,y:0,width:canvas.width,height:canvas.height,slot}
            : slot === 'logo'
              ? {x:15,y:14,width:Math.min(68,canvas.width-15),height:17,slot}
              : {width:Math.max(1,asset.width*scale),height:Math.max(1,asset.height*scale)};
          const item = element('image',{...geometry,asset_id:asset.id});
          if (previous && slot === 'logo') {
            for (const key of ['x','y','width','height']) item[key] = previous[key];
          }
          if (previous && slot !== 'icon') canvas.elements.splice(canvas.elements.indexOf(previous),1,item);
          else if (slot === 'background') canvas.elements.unshift(item);
          else canvas.elements.push(item);
          selected = item.id;
          commit(before);
          draw();
        } catch (error) { showError(error); }
        finally { input.disabled = false; input.value = ''; }
        return;
      }
      const field = event.target.dataset.studioField;
      if (!field || locked || (current()?.locked && !['background','page'].includes(field))) return;
      const before = structuredClone(layout);
      if (field === 'background') canvas.background = event.target.value;
      else if (field === 'page' && sizes[event.target.value]) {
        const [width,height] = sizes[event.target.value];
        for (const item of canvas.elements) {
          item.width = Math.min(item.width,width);
          item.height = Math.min(item.height,height);
          item.x = Math.min(item.x,width-item.width);
          item.y = Math.min(item.y,height-item.height);
        }
        Object.assign(canvas,{width,height});
      } else if (current() && field !== 'page') {
        const item = current();
        const numeric = ['number','range'].includes(event.target.type);
        if (!event.target.checkValidity()) {
          draw();
          return;
        }
        if (field === 'rows' || field === 'columns') {
          const rows = field === 'rows' ? Number(event.target.value) : item.cells.length;
          const cols = field === 'columns' ? Number(event.target.value) : item.cells[0].length;
          if (!Number.isInteger(rows) || !Number.isInteger(cols) || rows < 1 || cols < 1) { draw(); return; }
          item.cells = Array.from({length:rows},(_,r) => Array.from({length:cols},(_,c) => item.cells[r]?.[c] ?? ''));
        } else item[field] = event.target.type === 'checkbox' ? event.target.checked : numeric ? Number(event.target.value) : event.target.value;
        item.x = Math.min(item.x,canvas.width-item.width);
        item.y = Math.min(item.y,canvas.height-item.height);
        item.x = Math.max(0,item.x);
        item.y = Math.max(0,item.y);
        item.width = Math.min(item.width,canvas.width-item.x);
        item.height = Math.min(item.height,canvas.height-item.y);
      }
      commit(before);
      draw();
    });
    let drag = null;
    function nearest(values, targets, tolerance) {
      let best = null;
      for (const value of values) for (const target of targets) {
        const delta=target-value;
        if (Math.abs(delta)<=tolerance && (!best || Math.abs(delta)<Math.abs(best.delta))) best={delta,target};
      }
      return best;
    }
    container.addEventListener('wheel',event=>{
      if (!event.target.closest('.studio-viewport') || !(event.ctrlKey||event.metaKey)) return;
      event.preventDefault();
      changeZoom(zoom*Math.exp(-event.deltaY*.003),event.clientX,event.clientY);
    },{passive:false});
    container.addEventListener('pointerdown',event=>{
      if (event.target.closest('.studio-viewport') &&
          (event.button===1 || (event.button===0 && (spaceHeld||hand)))) {
        event.preventDefault();
        container.focus({preventScroll:true});
        panDrag={id:event.pointerId,x:event.clientX-panX,y:event.clientY-panY};
        container.setPointerCapture(event.pointerId);
        updateView();
        return;
      }
      const svg=event.target.closest('[data-board]');
      if (locked || event.button!==0 || !svg) return;
      const hit=event.target.closest('[data-element]');
      const rect=svg.getBoundingClientRect();
      const scale=canvas.width/rect.width;
      const x=(event.clientX-rect.left)*scale,y=(event.clientY-rect.top)*scale;
      container.focus({preventScroll:true});
      if (!hit) {
        if (!event.shiftKey) { selected=null;group.clear(); }
        drag={id:event.pointerId,rect,scale,x,y,marquee:true,additive:event.shiftKey};
      } else {
        const id=hit.dataset.element;
        const active=new Set(selection().map(item=>item.id));
        const resize=event.target.dataset.resize;
        if (event.shiftKey && !resize) {
          active.has(id)?active.delete(id):active.add(id);
          selected=active.has(id)?id:[...active].at(-1)??null;
          group=active;
          draw();
          return;
        }
        if (!active.has(id)) group.clear();
        selected=id;
        const item=current();
        const items=movable().map(node=>({node,...node}));
        if (item.locked || !items.length) { draw();return; }
        const box=bounds(items);
        const others=canvas.elements.filter(node=>!node.hidden && node.slot!=='background' && !items.some(item=>item.id===node.id));
        drag={id:event.pointerId,rect,scale,x,y,items,box,before:structuredClone(layout),
          resize:resize?.split(',').map(Number),
          xs:[0,canvas.width/2,canvas.width,...others.flatMap(o=>[o.x,o.x+o.width/2,o.x+o.width])],
          ys:[0,canvas.height/2,canvas.height,...others.flatMap(o=>[o.y,o.y+o.height/2,o.y+o.height])]};
      }
      container.setPointerCapture(event.pointerId);
      draw();
    });
    container.addEventListener('pointermove',event=>{
      if (panDrag?.id===event.pointerId) {
        panX=event.clientX-panDrag.x;panY=event.clientY-panDrag.y;
        updateView();return;
      }
      if (drag?.id!==event.pointerId) return;
      const x=(event.clientX-drag.rect.left)*drag.scale,y=(event.clientY-drag.rect.top)*drag.scale;
      if (drag.marquee) {
        marquee={x:Math.min(x,drag.x),y:Math.min(y,drag.y),right:Math.max(x,drag.x),bottom:Math.max(y,drag.y)};
        redrawBoard();
        return;
      }
      let dx=x-drag.x,dy=y-drag.y;
      const {box,xs,ys}=drag,tolerance=5*drag.scale;
      guides={};
      if (drag.resize) {
        const {node,width,height,x:initialX,y:initialY}=drag.items[0];
        const [horizontal,vertical]=drag.resize;
        function sizeAxis(delta,direction,origin,size,limit,targets,axis) {
          if (!direction) return [origin,size];
          const center=origin+size/2;
          const fixed=direction===1?origin:origin+size;
          const start=direction===1?origin+size:origin;
          const minimum=event.altKey?center:fixed;
          const low=direction===1?minimum+1:event.altKey?Math.max(0,center*2-limit):0;
          const high=direction===1?(event.altKey?Math.min(limit,center*2):limit):minimum-1;
          let edge=clamp(start+delta,low,high);
          const snap=smart&&nearest([edge],targets,tolerance);
          if (snap && snap.target>=low && snap.target<=high) {edge=snap.target;guides[axis]=edge;}
          const opposite=event.altKey?2*center-edge:fixed;
          return [Math.min(edge,opposite),Math.abs(edge-opposite)];
        }
        [node.x,node.width]=sizeAxis(dx,horizontal,initialX,width,canvas.width,xs,'x');
        [node.y,node.height]=sizeAxis(dy,vertical,initialY,height,canvas.height,ys,'y');
        if (event.shiftKey && horizontal && vertical) {
          const factor=Math.min(node.width/width,node.height/height);
          const fitWidth=width*factor,fitHeight=height*factor;
          node.x+=(node.width-fitWidth)*(event.altKey?.5:horizontal<0?1:0);
          node.y+=(node.height-fitHeight)*(event.altKey?.5:vertical<0?1:0);
          node.width=fitWidth;node.height=fitHeight;
          guides={};
        }
      } else {
        dx=clamp(dx,-box.x,canvas.width-box.right);
        dy=clamp(dy,-box.y,canvas.height-box.bottom);
        const sx=smart&&nearest([box.x+dx,(box.x+box.right)/2+dx,box.right+dx],xs,tolerance);
        const sy=smart&&nearest([box.y+dy,(box.y+box.bottom)/2+dy,box.bottom+dy],ys,tolerance);
        if (sx && dx+sx.delta>=-box.x && dx+sx.delta<=canvas.width-box.right) {dx+=sx.delta;guides.x=sx.target;}
        if (sy && dy+sy.delta>=-box.y && dy+sy.delta<=canvas.height-box.bottom) {dy+=sy.delta;guides.y=sy.target;}
        for (const item of drag.items) {item.node.x=item.x+dx;item.node.y=item.y+dy;}
      }
      redrawBoard();
    });
    function endDrag(event) {
      if (panDrag?.id===event.pointerId) {panDrag=null;updateView();return;}
      if (drag?.id!==event.pointerId) return;
      if (drag.marquee) {
        if (marquee && event.type!=='pointercancel') {
          for (const item of canvas.elements) {
            if (!item.hidden && item.slot!=='background' && item.x>=marquee.x && item.y>=marquee.y &&
                item.x+item.width<=marquee.right && item.y+item.height<=marquee.bottom) group.add(item.id);
          }
          selected=[...group].at(-1)??selected;
        }
      } else if (event.type==='pointercancel') layout=drag.before;
      else commit(drag.before);
      drag=null;guides={};marquee=null;draw();
    }
    container.addEventListener('dblclick',event=>{
      if (locked || !event.target.closest('[data-element]') || current()?.locked) return;
      container.querySelector('textarea[data-studio-field="text"]')?.focus();
    });
    container.addEventListener('keydown',event=>{
      if (event.target.closest('input, textarea, select, button')) return;
      if (event.code==='Space') {event.preventDefault();spaceHeld=true;updateView();return;}
      if (locked) return;
      const modifier=event.metaKey||event.ctrlKey, key=event.key.toLowerCase();
      if (modifier&&(key==='z'||key==='y')) {
        event.preventDefault();
        const button=key==='y'||event.shiftKey?'redo':'undo';
        container.querySelector('[data-studio="'+button+'"]')?.click();
        return;
      }
      if (key==='escape') { selected=null;group.clear();draw();return; }
      const items=movable();
      if (!items.length) return;
      if (modifier&&key==='d') {
        event.preventDefault();
        container.querySelector('[data-studio="duplicate"]')?.click();
      } else if (key==='delete'||key==='backspace') {
        event.preventDefault();
        const before=structuredClone(layout);
        canvas.elements=canvas.elements.filter(item=>!items.includes(item));
        selected=null;group.clear();commit(before);draw();
      } else if (key.startsWith('arrow')) {
        event.preventDefault();
        const before=structuredClone(layout),step=event.shiftKey?5:1;
        const x=key==='arrowleft'?-step:key==='arrowright'?step:0;
        const y=key==='arrowup'?-step:key==='arrowdown'?step:0;
        const box=bounds(items);
        const dx=clamp(x,-box.x,canvas.width-box.right),dy=clamp(y,-box.y,canvas.height-box.bottom);
        for (const item of items) {item.x+=dx;item.y+=dy;}
        commit(before);
        draw();
      }
    });
    container.addEventListener('keyup',event=>{
      if (event.code==='Space' && spaceHeld) {spaceHeld=false;updateView();}
    });
    container.addEventListener('focusout',event=>{
      if (spaceHeld && !container.contains(event.relatedTarget)) {spaceHeld=false;updateView();}
    });
    container.addEventListener('pointerup',endDrag);
    container.addEventListener('pointercancel',endDrag);
    draw();
    document.fonts?.ready.then(()=>{if(container.isConnected && container.querySelector('[data-board]')) redrawBoard();});
    const snapshot = () => structuredClone(layout);
    snapshot.history = model;
    snapshot.page = () => pageIndex;
    snapshot.selected = () => selected;
    snapshot.replace = (after) => {
      const before = snapshot();
      layout = structuredClone(after);
      layout.pages ??= [];
      selected = null;
      group.clear();
      commit(before);
      draw();
    };
    return snapshot;
  }
  return {mount,initial,fromFlow,toFlow};
})();
