// Leitura local de faturas. Nenhum arquivo, texto bruto, nome ou identificador é enviado ou persistido.
const el=id=>document.getElementById(id);
const root=new URL('../vendor/',import.meta.url);
const own=path=>new URL(path,root).href;
let preparing=null;
let mode='manual', engine=null, pdfLib=null, busy=false, generation=0, imported=false, photo=null, angle=0;
const candidates=['readKwh','readRate','readOther','readCredit'];
const status=message=>{el('readerStatus').textContent=message};
const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[\u00a0\t]/g,' ').replace(/(\d)\s*([,.])\s*(?=\d)/g,'$1$2');
function number(s){
  if(s.includes(','))return Number(s.replace(/\./g,'').replace(',','.'));
  if(/^[-+]?\d{1,3}(?:\.\d{3})+$/.test(s)&&!/^[-+]?0\./.test(s))return Number(s.replace(/\./g,''));
  return Number(s);
}
const tokenList=s=>[...s.matchAll(/-?\b\d+(?:[.,]\d+)*\b/g)].map(m=>({raw:m[0],value:number(m[0])})).filter(t=>Number.isFinite(t.value));
const tokens=s=>tokenList(s).map(t=>t.value);
function unique(values){const v=[...new Set(values)];return v.length===1?v[0]:null}
const consumeRE=/\b(?:co)?nsum[o0]\s*(?:(?:e[mn]|de|ern)\s*)?(?:energia\s*(?:eletrica)?|k\s*w\s*[hln])\b/i;
const cipRE=/(?:contrib\w*\s*\.?\s*(?:serv\w*\s*\.?\s*)?ilum\w*\s*\.?\s*p[uuv]blic\w*|\biluminacao\s+publica\b|\b(?:cip|cosip)\b)/i;
const gdRE=/energia\s+(?:atv|ativa)\s+injetada|ajuste\s+gd|compensacao\s+de\s+energia|gd\s*ii/i;
function moneyToken(t){return /[,.]\d{2}$/.test(t.raw)}
// Require a coherent line of quantity, rate and amount; never infer values from a payable total.
function triples(text){
  const ts=tokenList(text).slice(0,14),pairs=[];
  for(let j=0;j+2<ts.length;j++){
    const q=ts[j],r=ts[j+1],v=ts[j+2];
    const qty=q.value,rate=r.value,total=Math.abs(v.value);
    if(!/[.,]\d{2,6}$/.test(r.raw)||!moneyToken(v))continue;
    if(qty>0&&qty<=10000000&&rate>=.01&&rate<=10&&total>0&&Math.abs(qty*rate-total)<=Math.max(.12,total*.003))pairs.push({qty,rate});
  }
  return pairs;
}
function windows(lines,i,anchor){
  const row=lines[i],match=row.match(anchor);if(!match)return [];
  const tail=row.slice(match.index+match[0].length);
  const out=[tail];
  // OCR frequently wraps a label, the unit, or the value columns into a following row.
  // Do not take numbers past a new charge, header, total, or tax row.
  let joined=tail;
  for(let j=i+1;j<=Math.min(i+3,lines.length-1);j++){
    const next=lines[j];
    if(consumeRE.test(next)||cipRE.test(next)||gdRE.test(next)||/\b(?:total|icms|pis|cofins|historico|vencimento|lancamentos|bandeira)\b/.test(next))break;
    if(/[a-z]{4,}/.test(next.replace(/kwh|quantidade|valor|unitario|tributos/g,'')))break;
    joined+=' '+next;out.push(joined);
  }
  return out;
}
export function parseInvoice(text){
  const lines=normalize(text).split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  const pairs=[],other=[],credits=[],adjustments=[];
  const hasGD=gdRE.test(lines.join(' '));
  for(let i=0;i<lines.length;i++){
    const line=lines[i];
    if(consumeRE.test(line)&&!/historico|faturado|media|anterior|compensad/.test(line)){
      for(const w of windows(lines,i,consumeRE))pairs.push(...triples(w));
    }
    if(cipRE.test(line)&&!/isencao|informac|municipal|distribuicao|sem cobranca/.test(line)){
      const match=line.match(cipRE), tail=line.slice(match.index+match[0].length);
      // An amount on another OCR row could belong to the total or another charge.
      const amounts=tokenList(tail).filter(moneyToken);
      if(amounts.length&&amounts[0].value>=0&&amounts[0].value<=1000000)other.push(amounts[0].value);
    }
    if(/energia\s+(?:atv|ativa)\s+injetada/.test(line)){
      const tail=line.split(/\bkwh\b/).at(-1);credits.push(...triples(tail));
    }
    if(/ajuste\s+gd(?:\s*ii|ii)/.test(line)){
      const tail=line.split(/\bkwh\b/).at(-1);adjustments.push(...triples(tail));
    }
  }
  const kwh=unique(pairs.map(p=>p.qty)),rate=unique(pairs.map(p=>p.rate)),cip=unique(other);
  let credit=null;
  if(credits.length===1&&adjustments.length===1&&credits[0].qty===adjustments[0].qty&&credits[0].rate>=adjustments[0].rate)credit=Number((credits[0].rate-adjustments[0].rate).toFixed(6));
  return {kwh,rate,cip,credit,hasGD};
}
function mergeResults(results){
  const get=key=>unique(results.map(r=>r[key]).filter(v=>v!==null));
  // Keep conflicting readings blank rather than select the most convenient value.
  const kwh=get('kwh'),rate=get('rate');
  return {kwh,rate,cip:get('cip'),credit:get('credit'),hasGD:results.some(r=>r.hasGD)};
}
function geometryLines(data){
  const rows=[];
  for(const block of data.blocks??[])for(const para of block.paragraphs??[])for(const line of para.lines??[])for(const word of line.words??[]){
    if(!word.text||!word.bbox)continue;
    const {x0,y0,y1}=word.bbox,h=Math.max(1,y1-y0),y=(y0+y1)/2;
    let row=rows.find(r=>Math.abs(r.y-y)<Math.max(4,Math.min(h,r.h)*.55));
    if(!row){row={y,h,words:[]};rows.push(row)}
    row.words.push({x:x0,t:word.text});
  }
  return rows.sort((a,b)=>a.y-b.y).map(r=>r.words.sort((a,b)=>a.x-b.x).map(w=>w.t).join(' ')).join('\n');
}
function clearPhoto(){if(photo){photo.close();photo=null}const c=el('photoPreview');c.width=0;c.height=0;el('photoCrop').hidden=true;angle=0}
function clearReview(){for(const id of candidates)el(id).value='';el('readRemote').checked=false;el('readerReview').hidden=true;el('readCreditField').hidden=true;el('readerGD').textContent='';el('readerFile').value='';el('readerCapture').value=''}
async function dispose(){const e=engine;engine=null;if(!e)return;try{if(e.type==='pdf')e.worker.destroy();else await e.worker.terminate()}catch{}}
function controlReady(enabled){
  const active=mode!=='manual', cam=mode==='photo';
  el('readerFile').disabled=!active||!enabled;
  el('readerFileLabel').hidden=!active;
  el('readerFileLabel').disabled=!enabled;
  el('readerCamera').hidden=!cam;
  el('readerCamera').disabled=!enabled;
  el('readerCapture').disabled=!cam||!enabled;
}
async function setMode(next){
  if(busy)return;generation++;clearPhoto();await dispose();clearReview();mode=next;
  for(const b of document.querySelectorAll('[data-reader-mode]')){const active=b.dataset.readerMode===mode;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))}
  el('readerPanel').hidden=mode==='manual';controlReady(true);el('readerFile').accept=mode==='pdf'?'.pdf,application/pdf':'image/png,image/jpeg,image/webp,image/heic,image/heif';
  el('readerFileText').textContent=mode==='pdf'?'Selecionar PDF da fatura':'Escolher foto da galeria';
  status('');
  if(mode!=='manual')prepare();
}
function prepare(){
  if(preparing)return preparing;
  if(engine)return Promise.resolve(true);
  if(busy||mode==='manual')return Promise.resolve(false);
  busy=true;const activeMode=mode,token=generation;
  status('Preparando o leitor local automaticamente…');
  preparing=(async()=>{
    try{
      if(activeMode==='pdf'){
        pdfLib=await import(own('pdf/pdf.min.mjs'));pdfLib.GlobalWorkerOptions.workerSrc=own('pdf/pdf.worker.min.mjs');
        const worker=pdfLib.PDFWorker.create({verbosity:0});engine={type:'pdf',worker};await worker.promise;
      }else{
        if(!window.Tesseract)await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=own('ocr/tesseract.min.js');s.onload=resolve;s.onerror=reject;document.head.append(s)});
        const worker=await window.Tesseract.createWorker('por',1,{workerPath:own('ocr/worker.min.js'),corePath:own('ocr/tesseract-core-lstm.js'),langPath:own('ocr/'),cacheMethod:'none',workerBlobURL:false,gzip:true,logger:m=>{if(m.status==='recognizing text')status('Reconhecendo a imagem localmente…')}});
        engine={type:'photo',worker};
      }
      if(token!==generation||activeMode!==mode){await dispose();return false}
      status('Leitor pronto. Você pode desconectar a internet se desejar.');
      return true;
    }catch{await dispose();if(token===generation)status('Não foi possível preparar o leitor. Verifique a conexão e selecione o arquivo novamente.');return false}
    finally{busy=false;preparing=null;controlReady(true)}
  })();
  return preparing;
}
function pdfLines(items){
  const rows=[];
  for(const item of items){if(!item.str||!item.transform)continue;const y=item.transform[5],x=item.transform[4];let row=rows.find(r=>Math.abs(r.y-y)<2.5);if(!row){row={y,items:[]};rows.push(row)}row.items.push({x,t:item.str})}
  return rows.sort((a,b)=>b.y-a.y).map(r=>r.items.sort((a,b)=>a.x-b.x).map(v=>v.t).join(' ')).join('\n');
}
async function extractPDF(file,e){
  let bytes=new Uint8Array(await file.arrayBuffer()),task;
  try{
    if(String.fromCharCode(...bytes.slice(0,5))!=='%PDF-')throw Error('format');
    task=pdfLib.getDocument({data:bytes,worker:e.worker,isEvalSupported:false,disableFontFace:true,useSystemFonts:false,useWasm:false,disableAutoFetch:true,disableStream:true,disableRange:true,maxImageSize:16000000,verbosity:0});
    const pdf=await task.promise;if(pdf.numPages>8)throw Error('pages');
    let text='';for(let i=1;i<=pdf.numPages;i++){const page=await pdf.getPage(i),content=await page.getTextContent();text+=pdfLines(content.items)+'\n';page.cleanup();if(text.length>150000)throw Error('length')}
    return parseInvoice(text);
  }finally{try{if(task)await task.destroy()}catch{}try{bytes.fill(0)}catch{}}
}
function photoDimensions(){return angle%180===0?[photo.width,photo.height]:[photo.height,photo.width]}
function drawOriented(ctx,scale,w,h,offsetY=0){
  ctx.save();ctx.translate(w/2,h/2-offsetY);ctx.rotate(angle*Math.PI/180);
  ctx.drawImage(photo,-photo.width*scale/2,-photo.height*scale/2,photo.width*scale,photo.height*scale);ctx.restore();
}
function cropBounds(){let top=Number(el('cropTop').value),bottom=Number(el('cropBottom').value);if(bottom-top<5){if(top>95)top=95;bottom=top+5;el('cropBottom').value=bottom}return [top/100,bottom/100]}
function preview(){
  if(!photo)return;const [w,h]=photoDimensions(),scale=Math.min(1,650/Math.max(w,h)),c=el('photoPreview');
  c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale));const ctx=c.getContext('2d');
  drawOriented(ctx,scale,c.width,c.height);const [top,bottom]=cropBounds();ctx.fillStyle='#102a4388';ctx.fillRect(0,0,c.width,c.height*top);ctx.fillRect(0,c.height*bottom,c.width,c.height*(1-bottom));ctx.strokeStyle='#10b981';ctx.lineWidth=3;ctx.strokeRect(2,c.height*top+1,c.width-4,Math.max(1,c.height*(bottom-top)-3));
}
async function selectPhoto(file){
  if(!file||busy||!engine)return;clearReview();clearPhoto();
  if(file.size>15*1024*1024||file.size<1){status('Selecione uma foto de até 15 MB.');return}
  if(!/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type)&&! /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)){status('Use JPG, PNG ou WebP. Se a câmera produzir HEIC, use o formato JPEG.');return}
  const token=generation;
  try{const bitmap=await createImageBitmap(file);if(token!==generation){bitmap.close();return}photo=bitmap;if(photo.width*photo.height>40000000){clearPhoto();throw Error('pixels')}angle=0;el('cropTop').value=0;el('cropBottom').value=100;el('photoCrop').hidden=false;preview();status('Foto carregada apenas na memória. Enquadre o detalhamento da fatura e toque em Ler região selecionada.')}
  catch{clearPhoto();status('Não foi possível abrir a foto. Se estiver em HEIC, converta para JPEG ou, no iPhone, use Câmera > Formatos > Mais Compatível.')}
  finally{el('readerFile').value='';el('readerCapture').value=''}
}
function contrast(canvas){
  const ctx=canvas.getContext('2d',{willReadFrequently:true}),image=ctx.getImageData(0,0,canvas.width,canvas.height),d=image.data,hist=new Uint32Array(256);
  for(let i=0;i<d.length;i+=4){const gray=(d[i]*77+d[i+1]*150+d[i+2]*29)>>8;hist[gray]++}
  let lo=0,hi=255,n=canvas.width*canvas.height,c=0;for(;lo<255;lo++){c+=hist[lo];if(c>n*.015)break}c=0;for(;hi>lo;hi--){c+=hist[hi];if(c>n*.035)break}
  if(hi-lo<25)return;
  for(let i=0;i<d.length;i+=4){const gray=(d[i]*77+d[i+1]*150+d[i+2]*29)>>8,v=Math.max(0,Math.min(255,Math.round((gray-lo)*255/(hi-lo))));d[i]=d[i+1]=d[i+2]=v}
  ctx.putImageData(image,0,0);
}
async function extractPhoto(e){
  if(!photo)throw Error('photo');
  const [w,h]=photoDimensions(),[top,bottom]=cropBounds(),cropH=h*(bottom-top);
  const scale=Math.min(3,4200/Math.max(w,cropH),Math.sqrt(10000000/(w*cropH)));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(cropH*scale));
  try{
    const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);drawOriented(ctx,scale,w*scale,h*scale,h*top*scale);
    const results=[];
    for(const [psm,enhanced] of [[6,false],[6,true],[3,true],[11,true]]){
      if(enhanced&&psm===6)contrast(canvas);
      await e.worker.setParameters({tessedit_pageseg_mode:String(psm),preserve_interword_spaces:'1'});
      status(enhanced?'Refinando a leitura da região…':'Reconhecendo a região localmente…');
      const {data}=await e.worker.recognize(canvas,{}, {text:true,blocks:true});
      const direct=parseInvoice(data.text), geometric=parseInvoice(geometryLines(data));
      // Prefer intact OCR rows; geometric regrouping is only a fallback.
      results.push({...geometric,...Object.fromEntries(Object.entries(direct).filter(([k,v])=>v!==null&&k!=='hasGD')),hasGD:direct.hasGD||geometric.hasGD});
      const merged=mergeResults(results);
      if(merged.kwh!==null&&merged.rate!==null&&merged.cip!==null)return merged;
    }
    return mergeResults(results);
  }finally{canvas.width=0;canvas.height=0}
}
async function scanPhoto(){
  if(busy||!engine||!photo)return;
  busy=true;const token=++generation,e=engine;controlReady(false);el('scanPhoto').disabled=true;el('rotatePhoto').disabled=true;el('cropTop').disabled=true;el('cropBottom').disabled=true;
  try{const data=await extractPhoto(e);if(token!==generation)return;showResult(data,true)}
  catch{if(token===generation)status('Não foi possível processar a foto. Tente outra imagem ou informe os dados manualmente.')}
  finally{clearPhoto();await dispose();busy=false;el('scanPhoto').disabled=false;el('rotatePhoto').disabled=false;el('cropTop').disabled=false;el('cropBottom').disabled=false;controlReady(true)}
}
function showResult(data,isPhoto){
  el('readKwh').value=data.kwh??'';el('readRate').value=data.rate??'';el('readOther').value=data.cip??'';el('readCredit').value=data.credit??'';
  el('readCreditField').hidden=!data.hasGD;el('readerGD').textContent=data.hasGD?'A conta contém compensação solar. Confirme o crédito e a origem antes de aplicar; outros encargos e a modalidade precisam ser conferidos.':'Confirme a tarifa, o consumo e todas as cobranças que permanecerão após a instalação.';
  el('readerReview').hidden=false;
  const missing=[data.kwh===null?'consumo':null,data.rate===null?'tarifa':null,data.cip===null?'iluminação pública':null].filter(Boolean);
  status(!missing.length?'Valores encontrados. Confira antes de aplicar.':(missing.length===3?'Nenhum campo reconhecido com segurança. ':'Não foi possível reconhecer: '+missing.join(', ')+'. ')+(isPhoto?'Tente uma nova foto de perto, bem iluminada e sem inclinação, enquadrando os itens da fatura. Você também pode preencher os campos vazios.':'Complete os campos vazios. Se for PDF escaneado, use a opção Foto da conta.'));
}
async function read(file){
  if(!file||mode==='manual'||(busy&&!preparing))return;
  const tokenAtSelection=generation, selectedMode=mode;
  if(!await prepare()||tokenAtSelection!==generation||selectedMode!==mode){el('readerFile').value='';el('readerCapture').value='';return}
  if(mode==='photo')return selectPhoto(file);
  if(busy||!engine)return;
  clearReview();if(file.size>15*1024*1024||file.size<1){status('Selecione um arquivo de até 15 MB.');return}
  if(mode==='pdf'&&!/\.pdf$/i.test(file.name)&&file.type!=='application/pdf'){status('Selecione um PDF.');return}
  if(mode==='photo'&&!/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type)&&! /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)){status('Use JPG, PNG ou WebP. Imagens HEIC precisam ser convertidas.');return}
  busy=true;const token=++generation,e=engine;controlReady(false);
  status('Lendo apenas neste dispositivo…');
  try{
    const data=await extractPDF(file,e);
    if(token!==generation)return;
    showResult(data,false);
  }catch{if(token===generation)status('Não foi possível ler com segurança. Use a opção manual ou uma imagem legível.')}
  finally{await dispose();busy=false;el('readerFile').value='';el('readerCapture').value='';controlReady(true)}
}
function resetAll(){
  generation++;clearPhoto();clearReview();el('reset').click();el('message').value='';el('contactCity').value='';el('summary').value='';el('summary').classList.remove('show');el('copy').style.display='none';el('feedback').textContent='';imported=false;
  dispose();controlReady(true);status('Fatura e campos importados limpos da aplicação. O arquivo original permanece no seu dispositivo.');
}
function apply(){
  const needed=['readKwh','readRate','readOther'];
  if(needed.some(id=>el(id).value===''||!el(id).checkValidity())){status('Confira e complete os três campos antes de aplicar.');return}
  if(el('readCredit').value&&!el('readCredit').checkValidity()){status('Confira o crédito líquido.');return}
  el('billMode').value='kwh';el('billKwh').value=el('readKwh').value;el('tariff').value=el('readRate').value;el('fixed').value=el('readOther').value;
  el('netCredit').value=el('readCreditField').hidden?'0':el('readCredit').value||'0';el('direct').value=el('readRemote').checked?'0':el('direct').defaultValue;
  el('billMode').dispatchEvent(new Event('change',{bubbles:true}));imported=true;clearReview();status('Valores aplicados. O documento e o texto bruto não foram armazenados. Use Limpar para zerar a sessão.');
}
for(const button of document.querySelectorAll('[data-reader-mode]'))button.onclick=()=>setMode(button.dataset.readerMode);
el('readerFileLabel').onclick=()=>el('readerFile').click();
el('readerCamera').onclick=()=>el('readerCapture').click();
for(const id of ['readerFile','readerCapture'])el(id).onchange=e=>read(e.target.files?.[0]);
el('cropTop').oninput=preview;el('cropBottom').oninput=preview;
el('rotatePhoto').onclick=()=>{if(!photo||busy)return;angle=(angle+90)%360;el('cropTop').value=0;el('cropBottom').value=100;preview()};
el('scanPhoto').onclick=scanPhoto;el('discardPhoto').onclick=()=>{if(busy)return;clearPhoto();status('Foto descartada. Selecione outra foto quando desejar.')};
el('readerApply').onclick=apply;el('readerClear').onclick=resetAll;
window.addEventListener('pagehide',()=>{generation++;clearPhoto();clearReview();if(imported){el('reset').click();el('summary').value='';el('message').value='';el('contactCity').value='';}dispose()});
window.addEventListener('pageshow',e=>{if(e.persisted){clearReview();controlReady(true);status('Sessão limpa. Selecione uma nova fatura.')}});
