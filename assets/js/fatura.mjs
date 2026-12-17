// Leitura local de faturas. Nenhum arquivo, texto bruto, nome ou identificador é enviado ou persistido.
const el=id=>document.getElementById(id);
const root=new URL('../vendor/',import.meta.url);
const own=path=>new URL(path,root).href;
let mode='manual', engine=null, pdfLib=null, busy=false, generation=0, imported=false;
const candidates=['readKwh','readRate','readOther','readCredit'];
const status=message=>{el('readerStatus').textContent=message};
const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[\u00a0\t]/g,' ');
const number=s=>Number(s.replace(/\./g,'').replace(',','.'));
const tokens=s=>[...s.matchAll(/-?\b(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?\b/g)].map(m=>number(m[0]));
function unique(values){const v=[...new Set(values)];return v.length===1?v[0]:null}
// Identify only the explicit consumption line, and validate quantity × price against the line total.
// If different lines disagree or OCR is uncertain, leave blank for human review.
export function parseInvoice(text){
  const lines=normalize(text).split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  const consumption=[],rates=[],other=[],credits=[],adjustments=[];
  let hasGD=false;
  for(let i=0;i<lines.length;i++){
    const line=lines[i];
    if(/energia\s+(?:atv|ativa)\s+injetada|ajuste\s+gd|compensacao\s+de\s+energia|gd\s*ii/i.test(line))hasGD=true;
    if(/(?:consumo\s+em\s+kwh|consumo\s+de\s+energia|consumo\s+kwh)\b/.test(line)&&!/historico|faturado|media/.test(line)){
      const data=line.replace(/^.*?(?:consumo\s+em\s+kwh|consumo\s+de\s+energia|consumo\s+kwh)/,'');
      let nums=tokens(data);
      if(nums.length<3&&i+1<lines.length&&!/[a-z]{3,}/.test(lines[i+1].replace(/kwh/g,'')))nums=tokens(data+' '+lines[i+1]);
      const [qty,rate,total]=nums;
      if(qty>0&&qty<=10000000&&rate>=.01&&rate<=10&&total>=0&&Math.abs(qty*rate-total)<=Math.max(.12,total*.003)){consumption.push(qty);rates.push(rate)}
    }
    if(/(?:contrib\w*\s*(?:serv\w*\s*)?\.?\s*ilum\w*\.?\s*publica|\b(?:cip|cosip)\b)/.test(line)&&!/isencao|informac|municipal|distribuicao/.test(line)){
      const tail=line.replace(/^.*?(?:contrib\w*\s*(?:serv\w*\s*)?\.?\s*ilum\w*\.?\s*publica|\b(?:cip|cosip)\b)/,'');const n=tokens(tail)[0];
      if(Number.isFinite(n)&&n>=0)other.push(n)
    }
    if(/energia\s+(?:atv|ativa)\s+injetada/.test(line)){
      const tail=line.split(/\bkwh\b/).at(-1),[qty,rate,total]=tokens(tail);
      if(qty>0&&rate>0&&rate<=10&&Math.abs(qty*rate-Math.abs(total))<=Math.max(.12,Math.abs(total)*.003))credits.push({qty,rate});
    }
    if(/ajuste\s+gd(?:\s*ii|ii)/.test(line)){
      const tail=line.split(/\bkwh\b/).at(-1),[qty,rate,total]=tokens(tail);
      if(qty>0&&rate>=0&&rate<=10&&Math.abs(qty*rate-Math.abs(total))<=Math.max(.12,Math.abs(total)*.003))adjustments.push({qty,rate});
    }
  }
  const kwh=unique(consumption),rate=unique(rates),cip=unique(other);
  let credit=null;
  if(credits.length===1&&adjustments.length===1&&credits[0].qty===adjustments[0].qty&&credits[0].rate>=adjustments[0].rate)credit=Number((credits[0].rate-adjustments[0].rate).toFixed(6));
  return {kwh,rate,cip,credit,hasGD};
}
function clearReview(){for(const id of candidates)el(id).value='';el('readRemote').checked=false;el('readerReview').hidden=true;el('readCreditField').hidden=true;el('readerGD').textContent='';el('readerFile').value='';el('readerCapture').value=''}
async function dispose(){const e=engine;engine=null;if(!e)return;try{if(e.type==='pdf')e.worker.destroy();else await e.worker.terminate()}catch{}}
function controlReady(ready){el('readerFile').disabled=!ready;el('readerFile').hidden=!ready;el('readerFileLabel').hidden=!ready;el('readerCamera').hidden=!ready||mode!=='photo';el('readerCapture').disabled=!ready||mode!=='photo';el('readerPrepare').hidden=ready}
async function setMode(next){
  if(busy)return;generation++;await dispose();clearReview();mode=next;
  for(const b of document.querySelectorAll('[data-reader-mode]')){const active=b.dataset.readerMode===mode;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))}
  el('readerPanel').hidden=mode==='manual';controlReady(false);el('readerFile').accept=mode==='pdf'?'.pdf,application/pdf':'image/png,image/jpeg,image/webp';
  el('readerFileLabel').textContent=mode==='pdf'?'Selecione o PDF da fatura':'Selecione uma imagem (JPG, PNG ou WebP)';
  status('');
}
async function prepare(){
  if(busy||mode==='manual')return;busy=true;el('readerPrepare').disabled=true;status('Preparando bibliotecas do próprio site. Nenhum documento foi selecionado.');
  const activeMode=mode;
  try{
    if(activeMode==='pdf'){
      pdfLib=await import(own('pdf/pdf.min.mjs'));pdfLib.GlobalWorkerOptions.workerSrc=own('pdf/pdf.worker.min.mjs');
      const worker=pdfLib.PDFWorker.create({verbosity:0});engine={type:'pdf',worker};await worker.promise;
    }else{
      if(!window.Tesseract)await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=own('ocr/tesseract.min.js');s.onload=resolve;s.onerror=reject;document.head.append(s)});
      const worker=await window.Tesseract.createWorker('por',1,{workerPath:own('ocr/worker.min.js'),corePath:own('ocr/tesseract-core-lstm.js'),langPath:own('ocr/'),cacheMethod:'none',workerBlobURL:false,gzip:true,logger:m=>{if(m.status==='recognizing text')status('Reconhecendo a imagem localmente…')}});
      engine={type:'photo',worker};
    }
    controlReady(true);status('Leitor pronto. Você pode desconectar a internet agora e selecionar a fatura.');
  }catch{await dispose();controlReady(false);status('Não foi possível preparar o leitor. Tente novamente ou informe os dados manualmente.')}
  finally{busy=false;el('readerPrepare').disabled=false}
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
async function extractPhoto(file,e){
  const b=await createImageBitmap(file);let canvas;
  try{
    if(b.width*b.height>40000000)throw Error('pixels');
    const scale=Math.min(1,3000/Math.max(b.width,b.height));canvas=document.createElement('canvas');canvas.width=Math.round(b.width*scale);canvas.height=Math.round(b.height*scale);canvas.getContext('2d').drawImage(b,0,0,canvas.width,canvas.height);
    const result=await e.worker.recognize(canvas);
    return parseInvoice(result.data.text);
  }finally{b.close();if(canvas){canvas.width=0;canvas.height=0}}
}
async function read(file){
  if(!file||busy||!engine)return;
  clearReview();if(file.size>15*1024*1024||file.size<1){status('Selecione um arquivo de até 15 MB.');return}
  if(mode==='pdf'&&!/\.pdf$/i.test(file.name)&&file.type!=='application/pdf'){status('Selecione um PDF.');return}
  if(mode==='photo'&&!/^image\/(jpeg|png|webp)$/i.test(file.type)&&! /\.(jpe?g|png|webp)$/i.test(file.name)){status('Use JPG, PNG ou WebP. Imagens HEIC precisam ser convertidas.');return}
  busy=true;const token=++generation,e=engine;controlReady(false);el('readerPrepare').disabled=true;
  status('Lendo apenas neste dispositivo…');
  try{
    const data=e.type==='pdf'?await extractPDF(file,e):await extractPhoto(file,e);
    if(token!==generation)return;
    el('readKwh').value=data.kwh??'';el('readRate').value=data.rate??'';el('readOther').value=data.cip??'';el('readCredit').value=data.credit??'';
    el('readCreditField').hidden=!data.hasGD;el('readerGD').textContent=data.hasGD?'A conta contém compensação solar. Confirme o crédito e a origem antes de aplicar; outros encargos e a modalidade precisam ser conferidos.':'Confirme a tarifa, o consumo e todas as cobranças que permanecerão após a instalação.';
    el('readerReview').hidden=false;status(data.kwh!==null&&data.rate!==null&&data.cip!==null?'Valores encontrados. Confira antes de aplicar.':'Leitura parcial. Complete os campos vazios pela fatura. PDF escaneado: use uma foto nítida.');
  }catch{if(token===generation)status('Não foi possível ler com segurança. Use a opção manual ou uma imagem legível.')}
  finally{await dispose();busy=false;el('readerPrepare').disabled=false;el('readerFile').value='';el('readerCapture').value='';controlReady(false)}
}
function resetAll(){
  generation++;clearReview();el('reset').click();el('message').value='';el('contactCity').value='';el('summary').value='';el('summary').classList.remove('show');el('copy').style.display='none';el('feedback').textContent='';imported=false;
  dispose();controlReady(false);status('Fatura e campos importados limpos da aplicação. O arquivo original permanece no seu dispositivo.');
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
el('readerPrepare').onclick=prepare;
el('readerCamera').onclick=()=>el('readerCapture').click();
for(const id of ['readerFile','readerCapture'])el(id).onchange=e=>read(e.target.files?.[0]);
el('readerApply').onclick=apply;el('readerClear').onclick=resetAll;
window.addEventListener('pagehide',()=>{generation++;clearReview();if(imported){el('reset').click();el('summary').value='';el('message').value='';el('contactCity').value='';}dispose()});
window.addEventListener('pageshow',e=>{if(e.persisted){clearReview();controlReady(false);status('Sessão limpa. Prepare o leitor novamente.')}});
