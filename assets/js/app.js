
const $=id=>document.getElementById(id), num=id=>Number($(id).value), brl=v=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'}), dec=(v,n=1)=>v.toLocaleString('pt-BR',{minimumFractionDigits:n,maximumFractionDigits:n});const ids=['bill','tariff','fixed','yield','panel','area','price','direct','credit','years','maintenance','quoted','billKwh','netCredit','minimumKwh'];let last;
function calc(){let valid=true;for(const id of ids){if(id==='bill'&&$('billMode').value==='kwh'||id==='billKwh'&&$('billMode').value!=='kwh')continue;const e=$(id);if(e.value===''||!e.checkValidity()||!Number.isFinite(num(id)))valid=false}if(!valid){$('invalid').textContent='Revise os campos numéricos para obter uma estimativa válida.';return null}$('invalid').textContent='';const tariff=num('tariff'), byKwh=$('billMode').value==='kwh', bill=byKwh?num('billKwh')*tariff+num('fixed'):num('bill'), fixed=Math.min(bill,num('fixed')), yieldv=num('yield'), panel=num('panel'), area=num('area'), price=num('price'), direct=num('direct')/100, credit=num('credit')/100, years=num('years');const consumption=byKwh?num('billKwh'):(bill-fixed)/tariff, panels=Math.ceil(consumption/yieldv/(panel/1000)-1e-10), power=panels*panel/1000, generation=power*yieldv, usable=Math.min(generation,consumption), netCredit=num('netCredit')>0?Math.min(num('netCredit'),tariff):tariff*credit, floor=Math.min(bill-fixed,num('minimumKwh')*tariff), saving=Math.max(0,Math.min(bill-fixed-floor,usable*(direct*tariff+(1-direct)*netCredit))), remaining=bill-saving, investment=num('quoted')>0?num('quoted'):Math.max(power*price,panels>0&&configuredPrice()!==null?partnerMinimum():0), annual=saving*12, maintenance=num('maintenance'), netAnnual=annual-maintenance, payback=investment===0&&netAnnual>=0?0:netAnnual>0?investment/netAnnual:null, net=netAnnual*years-investment;return {bill,tariff,fixed,netCredit,floor,byKwh,yieldv,panel,area,price,direct,credit,years,consumption,panels,power,generation,saving,remaining,investment,annual,maintenance,netAnnual,payback,net,percent:bill?saving/bill*100:0}}
function render(){const x=calc();if(!x){last=null;for(const id of ['monthly','percent','annual','payback','investment','remaining','before','after','consumption','panels','power','areaResult','generation','annualGeneration','dailyGeneration','net','returnPeriod','returnDetail','netAnnual','selectedBalance'])$(id).textContent='—';$('beforeBar').style.width='0';$('afterBar').style.width='0';$('milestones').replaceChildren();draw(null);renderComparison();return}last=x;const show=(id,val)=>$(id).textContent=val;show('monthly',brl(x.saving));show('percent',dec(x.percent,0)+'%');show('annual',brl(x.annual));show('payback',period(x.payback));show('investment',brl(x.investment));show('priceOrigin',num('quoted')>0?'Orçamento informado':configuredPrice()!==null&&num('price')===configuredPrice()?'Referência da parceira':'Estimativa preliminar');show('remaining',brl(x.remaining));show('before',brl(x.bill));show('after',brl(x.remaining));$('beforeBar').style.width=x.bill?'100%':'0%';$('afterBar').style.width=(x.bill?100*x.remaining/x.bill:0)+'%';show('consumption',dec(x.consumption,0));show('panels',dec(x.panels,0));show('power',dec(x.power,2));show('areaResult',dec(x.panels*x.area));show('panelLabel',x.panel+' W cada');show('generation',dec(x.generation,0)+' kWh/mês');show('annualGeneration',dec(x.generation*12,0));show('dailyGeneration',dec(x.generation*12/365,1));show('horizonLabel',x.years+' anos');show('net',brl(x.net));$('net').style.color=x.net<0?'#995c22':'var(--green)';renderFinance(x);renderComparison()}
function period(years){if(years===null)return 'Não estimado';if(years===0)return 'Imediato';const m=Math.max(1,Math.ceil(years*12-1e-9)),y=Math.floor(m/12),r=m%12;return [y?y+' '+(y===1?'ano':'anos'):'',r?r+' '+(r===1?'mês':'meses'):''].filter(Boolean).join(' e ')}
let previousHorizon=25;
function renderFinance(x){$('returnPeriod').textContent=period(x.payback);$('returnDetail').textContent=x.payback===null?'Sem retorno nas premissas atuais':x.payback>x.years?'Após o horizonte de '+x.years+' anos':'Ponto de equilíbrio estimado';$('netAnnual').textContent=brl(x.netAnnual);$('netLabel').textContent='Saldo acumulado em '+x.years+' anos';const slider=$('projectionYear');slider.max=x.years;if(previousHorizon!==x.years){slider.value=x.years;previousHorizon=x.years}let rows=[1,5,10,15,20,25].filter(n=>n<=x.years);$('milestones').replaceChildren();for(const n of rows){const tr=document.createElement('tr'),values=[n+' '+(n===1?'ano':'anos'),brl(n*x.netAnnual),brl(n*x.netAnnual-x.investment)];values.forEach((v,i)=>{const td=document.createElement('td');td.textContent=v;if(i===2)td.className=n*x.netAnnual-x.investment<0?'neg':'pos';tr.append(td)});$('milestones').append(tr)}updateYear()}
function updateYear(){if(!last)return;const n=Number($('projectionYear').value),v=n*last.netAnnual-last.investment;$('yearLabel').textContent='Ano '+n;$('selectedBalance').textContent=brl(v);$('selectedBalance').style.color=v<0?'#995c22':'var(--green)';draw(last)}
function draw(x){const c=$('chart'),r=c.getBoundingClientRect(),d=window.devicePixelRatio||1,w=r.width,h=r.height;if(!w||!h)return;c.width=w*d;c.height=h*d;const ctx=c.getContext('2d');ctx.scale(d,d);ctx.clearRect(0,0,w,h);if(!x)return;const l=w<420?64:82,t=30,rr=20,b=h-36;let min=Math.min(-x.investment,x.net,0),max=Math.max(x.net,0);if(min===max){max=1;min=-1}const pad=(max-min)*.09;min-=pad;max+=pad;const y=v=>t+(max-v)/(max-min)*(b-t),px=n=>l+n/x.years*(w-l-rr),bal=n=>n*x.netAnnual-x.investment;ctx.font='11px Arial';ctx.textAlign='right';ctx.textBaseline='middle';for(let i=0;i<=4;i++){const v=min+(max-min)*i/4,z=y(v);ctx.strokeStyle='#e0e8ee';ctx.beginPath();ctx.moveTo(l,z);ctx.lineTo(w-rr,z);ctx.stroke();ctx.fillStyle='#5e7180';ctx.fillText((v<0?'-':'')+'R$ '+(Math.abs(v)>=1000000?dec(Math.abs(v)/1000000,1)+' mi':Math.abs(v)>=1000?dec(Math.abs(v)/1000,0)+' mil':dec(Math.abs(v),0)),l-7,z)}ctx.strokeStyle='#8fa1ad';ctx.setLineDash([5,4]);ctx.beginPath();ctx.moveTo(l,y(0));ctx.lineTo(w-rr,y(0));ctx.stroke();ctx.setLineDash([]);const crossing=x.payback!==null&&x.payback>=0&&x.payback<=x.years;function segment(start,end,color,fill){if(end<=start)return;ctx.fillStyle=fill;ctx.beginPath();ctx.moveTo(px(start),y(0));ctx.lineTo(px(start),y(bal(start)));ctx.lineTo(px(end),y(bal(end)));ctx.lineTo(px(end),y(0));ctx.closePath();ctx.fill();ctx.strokeStyle=color;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(px(start),y(bal(start)));ctx.lineTo(px(end),y(bal(end)));ctx.stroke()}if(crossing){segment(0,x.payback,'#b77b36','#f4e5d2');segment(x.payback,x.years,'#087c5c','#d7eee4')}else segment(0,x.years,x.net<0?'#b77b36':'#087c5c',x.net<0?'#f4e5d2':'#d7eee4');ctx.fillStyle='#5e7180';ctx.textAlign='center';ctx.textBaseline='top';ctx.font='11px Arial';for(let n=0;n<=x.years;n+=5)ctx.fillText(n+'a',px(n),b+9);if(crossing&&x.payback>0){let xx=px(x.payback),yy=y(0);ctx.strokeStyle='#087c5c';ctx.lineWidth=1.2;ctx.setLineDash([3,4]);ctx.beginPath();ctx.moveTo(xx,t);ctx.lineTo(xx,b);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='#087c5c';ctx.beginPath();ctx.arc(xx,yy,6,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke();let label='Payback';ctx.font='bold 12px Arial';let tw=ctx.measureText(label).width+18,lx=Math.min(w-rr-tw,Math.max(l,xx-tw/2));ctx.fillStyle='#087c5c';ctx.fillRect(lx,5,tw,21);ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,lx+tw/2,15)}const selected=Number($('projectionYear').value);ctx.beginPath();ctx.arc(px(selected),y(bal(selected)),4,0,2*Math.PI);ctx.fillStyle='#102a43';ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=1.5;ctx.stroke();c.setAttribute('aria-label','Projeção de '+x.years+' anos: investimento inicial '+brl(x.investment)+', retorno '+period(x.payback)+', saldo final '+brl(x.net));}
$('projectionYear').addEventListener('input',updateYear);$('years').addEventListener('change',render);

const partnerData=window.SOLAR_PARTNERS||[];
let partnerId='';
const partnerSelectors=['simPartner','partnerChoice','contactPartner'];
function selectedPartners(){return partnerData.filter(p=>p.id===partnerId)}
function configuredPrice(){const p=selectedPartners()[0];return p&&typeof p.custoInstaladoPorKwp==='number'&&Number.isFinite(p.custoInstaladoPorKwp)&&p.custoInstaladoPorKwp>0?p.custoInstaladoPorKwp:null}
function partnerMinimum(){const p=selectedPartners()[0];return p&&Number.isFinite(p.valorMinimo)&&p.valorMinimo>0?p.valorMinimo:0}
function choosePartner(id){
  partnerId=partnerData.some(p=>p.id===id)?id:'';
  for(const field of partnerSelectors) $(field).value=partnerId;
  $('price').value=configuredPrice()??$('price').defaultValue; $('quoted').value=0;
  renderPartners();render();
  $('summary').classList.remove('show');
  $('copy').style.display='none';
  $('feedback').textContent='';
}
function setPartnerService(value){
  $('partnerService').value=value;
  $('serviceChoice').value=value;
  renderPartners();
}
function renderPartners(){
  const grid=$('partnerGrid');grid.replaceChildren();
  for(const p of partnerData){
    const card=document.createElement('article');
    card.className='partner-card'+(p.id===partnerId?' chosen':'');
    const name=document.createElement('h3');name.textContent=p.name;
    const note=document.createElement('p');const service=p.servicos?.[$('partnerService').value];note.textContent=$('partnerService').value==='Projeto e instalação'&&typeof p.custoInstaladoPorKwp==='number'&&p.custoInstaladoPorKwp>0?'Referência: '+brl(p.custoInstaladoPorKwp)+'/kWp':service&&typeof service.valor==='number'&&service.valor>0?'Referência: '+brl(service.valor)+' '+service.unidade:'Serviços e condições sob consulta.';
    const link=document.createElement('a');link.className='partner-social';link.href=p.instagram;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Conhecer no Instagram ↗';
    const select=document.createElement('button');select.type='button';select.className='btn outline';select.textContent=p.id===partnerId?'Empresa selecionada':'Selecionar empresa';select.setAttribute('aria-pressed',String(p.id===partnerId));select.onclick=()=>choosePartner(p.id);
    card.append(name,note,link,select);grid.append(card);
  }
  updatePartnerSelection();
}
function updatePartnerSelection(){
  const p=selectedPartners()[0];
  $('selectedCount').textContent=p?p.name+' selecionada':'Nenhuma empresa selecionada';
  $('requestQuotes').disabled=!p;
  $('contactPartners').textContent=p?'Empresa escolhida: '+p.name:'Nenhuma empresa selecionada.';
  $('simPartnerNote').textContent=p?(configuredPrice()!==null?'Referência comercial: '+brl(configuredPrice())+'/kWp'+(p.atualizadoEm?' · '+p.atualizadoEm:''):'Cotação com '+p.name):'';
  renderComparison();
}
function renderComparison(){
  const p=selectedPartners()[0],panel=$('proposalPanel'),table=$('comparison');
  panel.hidden=!p||$('partnerService').value!=='Projeto e instalação'||!last||last.panels<=0;
  table.replaceChildren();if(panel.hidden)return;
  const head=document.createElement('thead'),tr=document.createElement('tr');
  for(const v of ['Característica',p.name]){const th=document.createElement('th');th.scope='col';th.textContent=v;tr.append(th)}head.append(tr);table.append(head);
  const body=document.createElement('tbody'),x=last;
  const cells=[['Referência de investimento',configuredPrice()!==null?brl(Math.max(x.power*configuredPrice(),partnerMinimum())):'A consultar'],['Potência estimada',dec(x.power,2)+' kWp'],['Quantidade de módulos',x.panels+' × '+x.panel+' W'],['Economia mensal estimada',brl(x.saving)],['Prazo, garantias, marcas e modelos','A confirmar com a empresa']];
  for(const row of cells){const tr=document.createElement('tr');for(const v of row){const td=document.createElement('td');td.textContent=v;tr.append(td)}body.append(tr)}table.append(body);
}
function initPartners(){
  for(const field of partnerSelectors){
    const select=$(field);select.add(new Option('Selecione uma empresa parceira',''));
    for(const p of partnerData)select.add(new Option(p.name,p.id));
    select.onchange=()=>choosePartner(select.value);
  }
  $('partnerService').onchange=()=>setPartnerService($('partnerService').value);
  $('serviceChoice').onchange=()=>setPartnerService($('serviceChoice').value);
  $('requestQuotes').onclick=()=>{$('serviceChoice').value=$('partnerService').value;$('contactCity').value=$('city').value;location.hash='contato';$('message').focus()};
  renderPartners();
}

let appliedTariff=null;
const ufNames={AC:'Acre',AL:'Alagoas',AP:'Amapá',AM:'Amazonas',BA:'Bahia',CE:'Ceará',DF:'Distrito Federal',ES:'Espírito Santo',GO:'Goiás',MA:'Maranhão',MT:'Mato Grosso',MS:'Mato Grosso do Sul',MG:'Minas Gerais',PA:'Pará',PB:'Paraíba',PR:'Paraná',PE:'Pernambuco',PI:'Piauí',RJ:'Rio de Janeiro',RN:'Rio Grande do Norte',RS:'Rio Grande do Sul',RO:'Rondônia',RR:'Roraima',SC:'Santa Catarina',SP:'São Paulo',SE:'Sergipe',TO:'Tocantins'};
const tariffData=window.SOLAR_TARIFFS||{ufs:{},tarifas:{}};
const isoToday=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'});
function isCurrent(r){const now=isoToday();return r&&r.inicio<=now&&now<=r.fim}
function initTariffSelections(){
  const uf=$('tariffUF');uf.replaceChildren();
  for(const [id,name] of Object.entries(ufNames).sort((a,b)=>a[1].localeCompare(b[1],'pt-BR')))uf.add(new Option(name+' — '+id,id));
  uf.add(new Option('Todas as distribuidoras (sem filtro de UF)','ALL'));uf.value='PB';
  uf.onchange=()=>{populateDistributors();applyTariff()};
  $('tariffDistributor').onchange=applyTariff;
  $('profile').onchange=applyTariff;
  $('tariff').oninput=()=>{if(appliedTariff!==null&&Math.abs(num('tariff')-appliedTariff)>1e-8){appliedTariff=null;$('tariffStatus').textContent='Tarifa efetiva ajustada manualmente; referência ANEEL abaixo.'}};
  populateDistributors();applyTariff();
}
function populateDistributors(){
  const sel=$('tariffDistributor'),state=$('tariffUF').value;
  sel.replaceChildren(new Option('Selecione a distribuidora',''));
  const list=state==='ALL'?Object.keys(tariffData.tarifas).map(id=>[id,id]):Object.entries(tariffData.ufs[state]||{});
  for(const [id,name] of list.sort((a,b)=>a[1].localeCompare(b[1],'pt-BR')))sel.add(new Option(name+(isCurrent(tariffData.tarifas[id])?'':' — sem tarifa vigente na base'),id));
}
function renderFlag(){
  const flag=tariffData.bandeira, month=isoToday().slice(0,7);
  if(flag&&flag.competencia.slice(0,7)===month&&Number.isFinite(flag.adicional)){
    $('flagStatus').textContent='Bandeira '+flag.nome+' · R$ '+dec(flag.adicional,5)+'/kWh · '+flag.competencia.slice(5,7)+'/'+flag.competencia.slice(0,4)+' (SIN).';
    $('taxFlag').value=String(flag.adicional);
  }else{
    $('flagStatus').textContent='Bandeira do mês indisponível na base; confirme na fatura.';
    $('taxFlag').value='';
  }
}
function applyTariff(){
  const r=tariffData.tarifas[$('tariffDistributor').value],status=$('tariffStatus');
  if(appliedTariff!==null){$('tariff').value=$('tariff').defaultValue;appliedTariff=null}
  $('tariffInfo').hidden=true;$('taxBase').value='';$('flagStatus').textContent='';$('taxFlag').value='';
  if($('profile').value!=='Residencial'){status.textContent='Para este perfil, informe a tarifa efetiva da fatura manualmente.';render();return}
  if(!isCurrent(r)){status.textContent=$('tariffDistributor').value?'Tarifa vigente indisponível. Informe a tarifa efetiva da fatura.':'Selecione a distribuidora. Se não estiver na lista, consulte Todas as distribuidoras.';render();return}
  $('taxBase').value=String(r.total);
  for(const [id,value] of [['teValue',r.te],['tusdValue',r.tusd],['baseValue',r.total]])$(id).textContent='R$ '+dec(value,5)+'/kWh';
  $('tariffInfo').hidden=false;renderFlag();
  status.textContent='ANEEL · Vigência '+r.inicio.split('-').reverse().join('/')+' a '+r.fim.split('-').reverse().join('/')+' · Base '+(tariffData.dataBase||'')+'. Base e bandeira do mês disponíveis para estimativa tributária; confirme o preço unitário na fatura.';
  render();
}
function updateBillMode(){
  const byKwh=$('billMode').value==='kwh';
  $('billAmountField').hidden=byKwh;$('billKwhField').hidden=!byKwh;render();
}
$('billMode').onchange=updateBillMode;
$('calculateTax').onclick=()=>{
  const fields=['taxBase','taxFlag','taxICMS','taxPIS','taxCOFINS'];
  if(fields.some(id=>$(id).value===''||!$(id).checkValidity())){$('taxFeedback').textContent='Preencha a base, a bandeira e as três alíquotas (use 0 quando não aplicável).';return}
  const den=(1-num('taxICMS')/100)*(1-(num('taxPIS')+num('taxCOFINS'))/100);
  const result=(num('taxBase')+num('taxFlag'))/den;
  if(!Number.isFinite(result)||result<=0||result>10){$('taxFeedback').textContent='Revise as alíquotas informadas.';return}
  appliedTariff=null;$('tariff').value=result.toFixed(6);$('taxFeedback').textContent='Tarifa estimada com tributos: R$ '+dec(result,6)+'/kWh. Confira com a fatura.';render();
};
$('simform').addEventListener('input',e=>{if(e.target.id==='bill')$('billRange').value=Math.min(10000,Math.max(0,num('bill')));if(e.target.id==='billRange')$('bill').value=e.target.value;render()});$('simform').addEventListener('change',render);$('simform').addEventListener('submit',e=>e.preventDefault());$('reset').onclick=()=>{HTMLFormElement.prototype.reset.call($('simform'));$('price').value=configuredPrice()??$('price').defaultValue;initTariffSelections();updateBillMode();$('taxFeedback').textContent='';$('years').value='25';$('projectionYear').value='25';render()};$('print').onclick=()=>{if(last)window.print();else $('invalid').textContent='Corrija os dados antes de imprimir.'};$('useSim').onclick=()=>{if(last){$('serviceChoice').value='Projeto e instalação';$('contactCity').value=$('city').value;setPartnerService($('serviceChoice').value);if(partnerId){location.hash='contato';$('contactPartner').focus()}else{location.hash='parceiros';$('partnerChoice').focus()}}};document.querySelectorAll('[data-service]').forEach(b=>b.onclick=()=>{$('serviceChoice').value=b.dataset.service;$('contactCity').value=$('city').value;setPartnerService($('serviceChoice').value);location.hash='parceiros';$('partnerChoice').focus()});$('menu').onclick=()=>{const opened=$('links').classList.toggle('open');$('menu').setAttribute('aria-expanded',opened)};document.querySelectorAll('.links a').forEach(a=>a.onclick=()=>{$('links').classList.remove('open');$('menu').setAttribute('aria-expanded','false')});$('contactForm').onsubmit=e=>{e.preventDefault();if(!partnerId){$('feedback').textContent='Selecione a empresa parceira para gerar o resumo.';$('contactPartner').focus();return}let s='SOLAR 360° — SOLICITAÇÃO DEMONSTRATIVA\nServiço: '+$('serviceChoice').value+'\nEmpresa escolhida: '+(selectedPartners().map(p=>p.name).join(', ')||'Nenhuma selecionada')+'\nDistribuidora: '+($('tariffDistributor').selectedOptions[0]?.textContent||'Não informada')+'\nCidade: '+($('contactCity').value||'Não informada')+'\nDetalhes: '+($('message').value||'Não informado');const svc=selectedPartners()[0]?.servicos?.[$('serviceChoice').value];if(svc&&typeof svc.valor==='number'&&svc.valor>0)s+='\nReferência de serviço: '+brl(svc.valor)+' '+svc.unidade;if(last&&$('serviceChoice').value==='Projeto e instalação'){s+='\n\nEstimativa ilustrativa\nPerfil: '+$('profile').value+'\nConta sem compensação: '+brl(last.bill)+'\nEconomia mensal: '+brl(last.saving)+'\nPotência: '+dec(last.power,2)+' kWp\nMódulos: '+last.panels+'\nInvestimento estimado: '+brl(last.investment)+'\nRetorno simples: '+(last.payback===null?'Não estimado':period(last.payback))+'\nPremissas: tarifa '+'R$ '+dec(last.tariff,5)+'/kWh; encargos '+brl(last.fixed)+'; produtividade '+last.yieldv+' kWh/kWp/mês; autoconsumo '+last.direct*100+'%; crédito líquido '+dec(last.netCredit,5)+' R$/kWh; piso de energia '+brl(last.floor)+'; manutenção anual '+brl(last.maintenance)+'.\nSaldo projetado em '+last.years+' anos: '+brl(last.net)+'.';}s+='\n\nSujeito a avaliação técnica e comercial. Nenhuma solicitação foi enviada.';$('summary').value=s;$('summary').classList.add('show');$('copy').style.display='inline-flex';$('feedback').textContent='Resumo gerado. Nenhum dado foi enviado.'};$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('summary').value);$('feedback').textContent='Resumo copiado.'}catch{$('summary').focus();$('summary').select();$('feedback').textContent='Selecione e copie manualmente o resumo.'}};window.addEventListener('resize',()=>draw(last));initPartners();initTariffSelections();updateBillMode();render();
