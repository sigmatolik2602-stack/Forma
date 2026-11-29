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
    measure.font = `${bold ? 'bold ' : ''}${size * .3528 * 10}px Arial`;
    return text.split('\n').flatMap(line => {
      const result = [];
      let row = '';
      for (const word of line.split(/ +/)) {
        if (row && measure.measureText(row + ' ' + word).width > width*10) { result.push(row); row = word; }
        else row = row ? row + ' ' + word : word;
      }
      return [...result,row];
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
  const nodeText = node => node.text ?? (node.type === 'hardBreak' ? '\n' : (node.content ?? [])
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
        if (!['text','signature'].includes(item.kind)) return [];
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

  function mount(container, doc, lang, locked, markDirty, upload, showError) {
    const [canvasLabel,...names] = labels[lang] ?? labels.ru;
    let value = doc.rendered_layout ?? doc.layout;
    let layout = typeof value === 'string' ? JSON.parse(value) : structuredClone(value ?? initial(doc));
    layout.pages ??= [];
    let pageIndex = Math.min(layout.pages.length,Math.max(0,doc.preview_page ?? 0));
    let canvas = layout;
    let selected = null;
    let zoom = 'fit';
    container.tabIndex = locked ? -1 : 0;
    const past = [], future = [];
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
      canvas.elements.map(item=>drawElement(item,item.id===selected)).join('');
    function redrawBoard() { container.querySelector('[data-board]').innerHTML=boardMarkup(); }
    function duplicate(item) {
      if (!item || item.locked || canvas.elements.length>=60) return;
      const {id:old,...fields}=structuredClone(item);
      const copied=element(item.kind,{...fields,slot:['logo','background'].includes(item.slot)?null:item.slot,
        x:Math.min(canvas.width-item.width,item.x+4),y:Math.min(canvas.height-item.height,item.y+4)});
      canvas.elements.push(copied); selected=copied.id;
    }
    function commit(before) {
      past.push(before);
      if (past.length > 100) past.shift();
      future.length = 0;
      markDirty();
    }
    function draw() {
      pageIndex = Math.min(pageIndex,layout.pages.length);
      canvas = pageIndex === 0 ? layout : layout.pages[pageIndex-1];
      const e = current();
      const pageOptions = Object.entries(sizes).map(([key, [w,h]]) =>
        `<option ${canvas.width === w && canvas.height === h ? 'selected' : ''}>${key}</option>`).join('');
      const isPreset = Object.values(sizes).some(([w,h]) => w === canvas.width && h === canvas.height);
      const files = (label,slot) => `<label class="studio-upload">${esc(label)}<input type="file"
        accept="image/png,image/jpeg,.svg,.pdf" data-studio-file="${slot}"></label>`;
      const properties = e ? `
        <div class="studio-property-actions">
          ${action('lock',e.locked ? tools.unlocked : tools.locked)}
          ${action('visibility',e.hidden ? tools.visible : tools.hidden)}
        </div>
        <fieldset ${e.locked?'disabled':''} class="studio-fields">
        ${unit('x','X · mm',e.x,0,600)}${unit('y','Y · mm',e.y,0,600)}
        ${unit('width',label(9)+' · mm',e.width,1,600)}${unit('height',label(10)+' · mm',e.height,1,600)}
        ${e.kind === 'table' ? `${unit('rows',tableLabels[1],e.cells.length,1,15)}
          ${unit('columns',tableLabels[2],e.cells[0].length,1,8)}
          <label><input type="checkbox" data-studio-field="header" ${e.header ? 'checked' : ''}>${esc(tableLabels[3])}</label>
          ${unit('size',label(11),e.size,6,96)}
          <div class="table-wrap studio-text"><table class="studio-cells"><tbody>${e.cells.map((row,r) => `<tr>${row.map((text,c) =>
            `<td><textarea data-studio-cell="${r}:${c}" aria-label="${esc(tableLabels[4])} ${r+1} · ${c+1}" maxlength="800">${esc(text)}</textarea></td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}
        ${['text','signature'].includes(e.kind) ? `<label class="studio-text">${label(0)}<textarea data-studio-field="text" maxlength="4000">${esc(e.text)}</textarea></label>
          ${unit('size',label(11),e.size,6,96)}<label><input type="checkbox" data-studio-field="bold" ${e.bold ? 'checked' : ''}>${controls[6]}</label><label>${label(13)}<select data-studio-field="align">
          ${['L','C','R'].map((align) => `<option ${align === e.align ? 'selected' : ''}>${align}</option>`).join('')}</select></label>` : ''}
        <label>${label(12)}<input type="color" data-studio-field="color" value="${e.color}"></label>
        ${['frame','rectangle','ellipse'].includes(e.kind) ? `<label>${tools.fill}<input type="color" data-studio-field="fill" value="${e.fill ?? '#e2e8f0'}"></label>
          ${e.fill ? action('no-fill',tools.noFill) : ''}` : ''}
        <label>${tools.opacity}<input type="range" min=".05" max="1" step=".05" data-studio-field="opacity" value="${e.opacity ?? 1}"></label>
        ${action('duplicate',tools.duplicate,canvas.elements.length>=60)}${action('center',tools.center)}
        ${action('raise',controls[4],canvas.elements.at(-1) === e)}${action('lower',controls[5],canvas.elements[0] === e)}${action('remove',label(7))}
        </fieldset>` : `<p class="muted">${tools.empty}</p>`;
      container.innerHTML = `<div class="studio-toolbar actions"><label>${label(8)}<select data-studio-page>${[layout,...layout.pages].map((_,index) =>
          `<option value="${index}" ${pageIndex === index ? 'selected' : ''}>${index+1}</option>`).join('')}</select></label>
        <label>${tools.zoom}<select data-studio-zoom>${['fit','50','75','100','125','150','200'].map(level=>
          `<option value="${level}" ${zoom===level?'selected':''}>${level==='fit'?tools.fit:level+'%'}</option>`).join('')}</select></label>
        ${locked ? '' :
        kinds.map((kind,index) => action('add:'+kind,label(index),canvas.elements.length >= 60)).join('') + action('add:table',tableLabels[0],canvas.elements.length >= 60) + action('add:rectangle',tools.rectangle,canvas.elements.length >= 60) + action('add:ellipse',tools.ellipse,canvas.elements.length >= 60) +
        action('add-page',tableLabels[5],layout.pages.length >= 11) + action('remove-page',tableLabels[6],pageIndex === 0) +
        action('undo',label(5),!past.length) + action('redo',label(6),!future.length) +
        (canvas.elements.length < 60 ? files(imageLabel,'image')+files(tools.icon,'icon')+files(controls[0],'logo')+files(controls[1],'background') : '') +
        `<label>${controls[2]}<input type="color" data-studio-field="background" value="${esc(canvas.background ?? '#ffffff')}"></label>` +
        `<label>${label(8)}<select data-studio-field="page">${isPreset ? '' : '<option selected>mm</option>'}${pageOptions}</select></label>`}</div>
        <div class="studio-workspace"><div class="studio-viewport"><div class="studio-board" data-zoom="${zoom}"><svg data-board role="img" aria-label="${canvasLabel}" viewBox="0 0 ${canvas.width} ${canvas.height}">
          ${boardMarkup()}
        </svg></div></div>${locked ? '' : `<div class="studio-inspector"><label>${controls[3]}<select data-studio-select>
          <option value="">—</option>${canvas.elements.slice().reverse().map(item => `<option value="${item.id}" ${item.id === selected ? 'selected' : ''}>
          ${esc(item.slot === 'logo' ? controls[0] : item.slot === 'background' ? controls[1] : (item.text.split('\n')[0].slice(0,55) || item.kind))}</option>`).join('')}
          </select></label><div class="studio-properties">${properties}</div></div>`}</div>`;
    }
    function drawElement(e, active) {
      if (e.hidden) return '';
      const {x,y,width:w,height:h,color:c} = e;
      const angle = e.align === 'C' ? ['middle',x+w/2] : e.align === 'R' ? ['end',x+w-2] : ['start',x+2];
      const lines = wrap(e.text,w-4,e.size,e.bold);
      const text = `<clipPath id="clip-${e.id}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath>
        <text fill="${c}" font-weight="${e.bold ? 700 : 400}" font-size="${e.size * .3528}" text-anchor="${angle[0]}" clip-path="url(#clip-${e.id})" pointer-events="none">
        ${lines.map((line,index) => `<tspan x="${angle[1]}" y="${y + e.size * .45 * (index+1)}">${esc(line)}</tspan>`).join('')}</text>`;
      const frame = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${e.fill ?? 'none'}" stroke="${c}" stroke-width=".35"/>`;
      const line = `<line x1="${x}" x2="${x+w}" y1="${y+h}" y2="${y+h}" stroke="${c}" stroke-width=".35"/>`;
      const qr = frame + `<text x="${x+w/2}" y="${y+h/2}" dominant-baseline="middle" text-anchor="middle" font-size="5" fill="${c}">QR</text>`;
      const image = e.asset_id ? `<image href="/api/v1/assets/${esc(e.asset_id)}" x="${x}" y="${y}" width="${w}" height="${h}"/>` : '';
      const table = e.kind === 'table' ? e.cells.map((row,r) => row.map((cell,n) => {
        const cw = w / row.length, ch = h / e.cells.length;
        const cx = x + n*cw, cy = y + r*ch;
        const id = `table-${e.id}-${r}-${n}`;
        return `<clipPath id="${id}"><rect x="${cx+1}" y="${cy}" width="${Math.max(0,cw-2)}" height="${ch}"/></clipPath>
          <rect x="${cx}" y="${cy}" width="${cw}" height="${ch}" fill="${e.header && r === 0 ? '#ebebeb' : 'none'}" stroke="${c}" stroke-width=".3"/>
          <text fill="${c}" font-size="${e.size*.3528}" clip-path="url(#${id})">${cell.split('\n').map((part,index) =>
            `<tspan x="${cx+1}" y="${cy+1+e.size*.45*(index+1)}">${esc(part)}</tspan>`).join('')}</text>`;
      }).join('')).join('') : '';
      const logo = `<text x="${x}" y="${y+e.size*.36}" fill="${c}" font-weight="700" font-size="${e.size*.3528}">Atlas</text>`;
      const ellipse=`<ellipse cx="${x+w/2}" cy="${y+h/2}" rx="${w/2}" ry="${h/2}" fill="${e.fill ?? 'none'}" stroke="${c}" stroke-width=".35"/>`;
      const shape = {text,frame,line,signature:text+line,qr,image,table,logo,rectangle:frame,ellipse}[e.kind];
      const hit = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="transparent" stroke="${active ? '#2563eb' : 'transparent'}"
        stroke-width=".6" pointer-events="${(e.kind === 'frame' || e.slot === 'background') ? 'stroke' : 'all'}"/>`;
      const grip = active && !e.locked && !locked
        ? `<circle data-resize cx="${x+w}" cy="${y+h}" r="2" fill="#2563eb" stroke="white" stroke-width=".4"/>` : '';
      return `<g data-element="${e.id}"><g opacity="${e.opacity ?? 1}">${shape}</g>${hit}${grip}</g>`;
    }
    container.addEventListener('click', (event) => {
      const key = event.target.closest('[data-studio]')?.dataset.studio;
      if (!key || locked) return;
      if (key === 'undo' || key === 'redo') {
        const source = key === 'undo' ? past : future;
        const target = key === 'undo' ? future : past;
        if (!source.length) return;
        target.push(layout);
        layout = source.pop();
        markDirty();
      } else {
        const before = structuredClone(layout);
        if (key === 'add-page') {
          layout.pages.push({width:canvas.width,height:canvas.height,elements:[]});
          pageIndex = layout.pages.length;
          selected = null;
        } else if (key === 'remove-page' && pageIndex > 0) {
          layout.pages.splice(pageIndex-1,1);
          pageIndex--;
          selected = null;
        } else if (key === 'lock' || key === 'visibility') {
          const item=current();
          if (key==='lock') item.locked=!item.locked;
          else item.hidden=!item.hidden;
        } else if (key === 'duplicate') {
          duplicate(current());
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
          canvas.elements = canvas.elements.filter((item) => item.id !== selected);
          selected = null;
        } else if (key.startsWith('add:')) {
          const kind = key.split(':')[1];
          const item = element(kind,{width:Math.min(canvas.width-20,kind==='qr' ? 25 : 70),height:kind === 'table' ? 36 : 20});
          if (kind === 'rectangle' || kind === 'ellipse') item.fill='#e2e8f0';
          if (kind === 'table') Object.assign(item,{cells:[['',''],['','']],header:true,size:11});
          if (kind === 'text' || kind === 'signature') item.text = label(kinds.indexOf(kind));
          canvas.elements.push(item);
          selected = item.id;
        }
        commit(before);
      }
      draw();
    });
    container.addEventListener('change', async (event) => {
      if (event.target.matches('[data-studio-zoom]')) {
        zoom=event.target.value;
        container.querySelector('.studio-board').dataset.zoom=zoom;
        return;
      }
      if (event.target.matches('[data-studio-select]')) {
        selected = event.target.value;
        draw();
        return;
      }
      if (event.target.matches('[data-studio-page]')) {
        pageIndex = Number(event.target.value);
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
    container.addEventListener('pointerdown',(event) => {
      if (locked || event.button !== 0) return;
      const hit = event.target.closest('[data-element]');
      if (!hit) return;
      const rect = hit.closest('svg').getBoundingClientRect();
      selected = hit.dataset.element;
      const item=current();
      container.focus({preventScroll:true});
      if (item.locked) {draw();return;}
      drag = {id:event.pointerId,originX:event.clientX,originY:event.clientY,scale:canvas.width/rect.width,
              x:item.x,y:item.y,width:item.width,height:item.height,resize:event.target.hasAttribute('data-resize'),before:structuredClone(layout)};
      container.setPointerCapture(event.pointerId);
      draw();
    });
    container.addEventListener('pointermove',(event) => {
      if (drag?.id !== event.pointerId) return;
      const item = current();
      const dx=(event.clientX-drag.originX)*drag.scale,dy=(event.clientY-drag.originY)*drag.scale;
      if (drag.resize) {
        item.width = Math.min(canvas.width-item.x,Math.max(2,Math.round(drag.width+dx)));
        item.height = Math.min(canvas.height-item.y,Math.max(2,Math.round(drag.height+dy)));
      } else {
        item.x = Math.min(canvas.width-item.width,Math.max(0,Math.round(drag.x+dx)));
        item.y = Math.min(canvas.height-item.height,Math.max(0,Math.round(drag.y+dy)));
      }
      redrawBoard();
    });
    function endDrag(event) {
      if (drag?.id !== event.pointerId) return;
      const item=current();
      if (event.type==='pointercancel') layout=drag.before;
      else if (['x','y','width','height'].some(key=>drag[key]!==item[key])) commit(drag.before);
      drag = null;
      draw();
    }
    container.addEventListener('keydown',event=>{
      if (locked || event.target.closest('input, textarea, select, button')) return;
      const modifier=event.metaKey||event.ctrlKey, key=event.key.toLowerCase();
      if (modifier&&(key==='z'||key==='y')) {
        event.preventDefault();
        const button=key==='y'||event.shiftKey?'redo':'undo';
        container.querySelector('[data-studio="'+button+'"]')?.click();
        return;
      }
      const item=current();
      if (!item||item.locked) return;
      if (modifier&&key==='d') {
        event.preventDefault();
        container.querySelector('[data-studio="duplicate"]')?.click();
      } else if (key==='delete'||key==='backspace') {
        event.preventDefault();
        container.querySelector('[data-studio="remove"]')?.click();
      } else if (key.startsWith('arrow')) {
        event.preventDefault();
        const before=structuredClone(layout),step=event.shiftKey?5:1;
        const x=key==='arrowleft'?-step:key==='arrowright'?step:0;
        const y=key==='arrowup'?-step:key==='arrowdown'?step:0;
        item.x=Math.min(canvas.width-item.width,Math.max(0,item.x+x));
        item.y=Math.min(canvas.height-item.height,Math.max(0,item.y+y));
        commit(before);
        draw();
      }
    });
    container.addEventListener('pointerup',endDrag);
    container.addEventListener('pointercancel',endDrag);
    draw();
    const snapshot = () => structuredClone(layout);
    snapshot.page = () => pageIndex;
    snapshot.selected = () => selected;
    snapshot.replace = (after) => {
      const before = snapshot();
      layout = structuredClone(after);
      layout.pages ??= [];
      selected = null;
      commit(before);
      draw();
    };
    return snapshot;
  }
  return {mount,initial,fromFlow,toFlow};
})();
