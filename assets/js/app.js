import {db,result,all} from './data.js';
import {login,passwordSetup,expired,failure} from './auth.js?v=20261130-2';
import {node,title,card,button,link,empty,show,date,badge,details,table,field,logo,estats,normal,toast,errorText,localGet,localSet} from './ui.js?v=20261130-2';
import {devicePage,editEquip,recordsPage,auditTable} from './equip.js?v=20261130-2';
import {labels} from './labels.js?v=20261130-2';
import {reportsPage} from './reports.js?v=20261130-2';

const app=document.querySelector('#app');
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const sections=[
  ['tauler','Tauler de control','⌂'],['dispositius','Dispositius','▤'],['incidencies','Incidències','!'],['millores','Millores','↗'],
  ['revisions','Revisions','✓'],['etiquetes','Etiquetes QR','▦'],['informes','Informes','▥'],['historial','Historial de canvis','◷'],
  ['usuaris','Usuaris','♙'],['configuracio','Configuració','⚙']
];
const state={};
const params=new URLSearchParams(location.search);
const qrToken=params.get('q');
const initialHash=new URLSearchParams(location.hash.slice(1));
const passwordRoute=params.get('mode')==='restableix'||['recovery','invite'].includes(initialHash.get('type'));
let session=null;
let renderIndex=0;
const mapBy=items=>new Map(items.map(item=>[item.id,item]));
const by=(list,key='nom')=>list.map(row=>[row.id,row[key]]);
const activeOnly=d=>!d.arxivat_el;
const equipLink=d=>'#equip/'+d.id+'/general';

function themeControl(){
  const selected=localGet('tema','sistema');
  const fieldNode=field({name:'tema',label:'Tema visual',required:true,options:[['sistema','Automàtic'],['clar','Clar'],['fosc','Fosc']]},selected);
  const control=fieldNode.querySelector('select');
  control.setAttribute('aria-label','Tema visual');
  control.addEventListener('change',()=>{localSet('tema',control.value);applyTheme();});
  return control;
}
function applyTheme(){
  const theme=localGet('tema','sistema');
  if(theme==='sistema')delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme=theme==='fosc'?'dark':'light';
  for(const menu of document.querySelectorAll('select[name=tema]'))menu.value=theme;
}
async function publicCard(){
  let data=null;
  if(uuid.test(qrToken)) [data]=await result(db.rpc('fitxa_qr',{p_token:qrToken}));
  return node('main',{id:'contingut',class:'entrada'},node('section',{class:'targeta publica pila'},
    node('header',{},node('img',{src:logo,alt:'YQEA Support'}),node('h1',{},data?'Fitxa pública':'Fitxa no disponible')),
    data?details([['Identificador YQEA',data.codi],['Tipus',data.tipus],['Marca',data.marca],['Model',data.model],['Estat',badge(data.estat)]]):
      empty('No s’ha trobat cap dispositiu per a aquest codi.'),
    data?link(session?'Obre la fitxa completa':'Inicia la sessió','./?equip='+encodeURIComponent(qrToken),'boto principal'):link('Inici','./','boto')));
}
async function model(){
  const [grups,membres,perfils,tipus,ubicacions,categories,devices,incidencies,millores,revisions,components,auditoria]=await Promise.all([
    all('grups','nom'),all('membres_grup'),all('perfils','nom'),all('tipus_dispositiu','nom'),all('ubicacions','nom'),all('categories_component','nom'),
    all('dispositius','codi'),all('incidencies','data',false),all('millores','modificat',false),all('revisions','data',false),all('components'),
    all('auditoria','data',false)
  ]);
  const userId=session.user.id;
  const maps={grups:mapBy(grups),perfils:mapBy(perfils),tipus:mapBy(tipus),ubicacions:mapBy(ubicacions),categories:mapBy(categories)};
  return {
    userId,grups,membres,perfils,tipus,ubicacions,categories,devices,auditoria,
    records:{incidencies,millores,revisions,components},
    canWrite:group=>membres.some(m=>m.user_id===userId&&m.grup_id===group&&m.rol==='administrador'),
    person:id=>id?maps.perfils.get(id)?.nom??'Compte no disponible':'Sistema',
    groupName:id=>maps.grups.get(id)?.nom,
    typeName:id=>maps.tipus.get(id)?.nom,
    placeName:id=>maps.ubicacions.get(id)?.nom,
    categoryName:id=>maps.categories.get(id)?.nom,
    reload:async hash=>{
      state.model=null;
      if(hash&&location.hash!==hash)location.hash=hash;
      else await render();
    }
  };
}
function layout(s,page){
  const displayName=s.person(s.userId);
  const logout=button('Tanca la sessió',async()=>{
    try{await result(db.auth.signOut());}
    catch(error){toast(errorText(error));}
  });
  const header=node('header',{class:'barra'},node('b',{},s.grups.map(g=>g.nom).join(' · ')),node('div',{class:'files'},themeControl(),node('span',{class:'boto-sortir'},logout)));
  const nav=node('nav',{'aria-label':'Navegació principal'},sections.map(([id,text,icon])=>{
    const a=link([node('span',{class:'icona','aria-hidden':'true'},icon),text],'#'+id);
    if(id===page||(id==='dispositius'&&page==='equip'))a.setAttribute('aria-current','page');
    return a;
  }));
  const main=node('main',{id:'contingut',tabindex:'-1'},node('p',{role:'status'},'Carregant…'));
  const sidebar=node('aside',{class:'lateral'},link(node('img',{src:logo,alt:'YQEA Support'}),'#tauler','marca'),nav,node('footer',{},node('small',{},displayName)));
  app.replaceChildren(node('div',{class:'marc'},sidebar,node('div',{class:'cos'},header,main)));
  return main;
}
function countBy(devices,key){
  const counts=new Map();
  for(const d of devices){const name=key(d)??'Pendent de completar';counts.set(name,(counts.get(name)??0)+1);}
  return [...counts.entries()].sort((a,b)=>b[1]-a[1]);
}
function dashboard(s){
  const active=s.devices.filter(activeOnly);
  const activeIds=new Set(active.map(d=>d.id));
  const visited=new Set(s.records.revisions.map(r=>r.dispositiu_id));
  const reviewed=active.filter(d=>visited.has(d.id)).length;
  const incidents=s.records.incidencies.filter(r=>activeIds.has(r.dispositiu_id));
  const metrics=[['Dispositius actius',active.length],...estats.map(x=>[x,active.filter(d=>d.estat===x).length]),
    ['Incidències obertes',incidents.filter(x=>x.estat!=='Resolta').length],['Incidències resoltes',incidents.filter(x=>x.estat==='Resolta').length],['Arxivats',s.devices.length-active.length]];
  const cards=node('div',{class:'estadistiques'},metrics.map(([label,count])=>node('article',{class:'targeta'},node('strong',{},count),node('small',{},label))));
  const countLabel=reviewed+' de '+active.length+' dispositius amb alguna revisió registrada';
  const distribution=node('div',{class:'dues'},card('Per tipus',table(['Tipus','Total'],countBy(active,d=>s.typeName(d.tipus_id)))),
    card('Per ubicació',table(['Ubicació','Total'],countBy(active,d=>s.placeName(d.ubicacio_id)))));
  return [title('Tauler de control','Estat de l’inventari i de les revisions.',link('Consulta els dispositius','#dispositius','boto principal')),cards,
    card('Progrés de revisió',node('p',{},countLabel),node('progress',{class:'progres',max:Math.max(1,active.length),value:reviewed,'aria-label':countLabel})),
    distribution,card('Últimes modificacions',auditTable(s,s.auditoria.slice(0,6)))];
}
function filters(s){
  const defs=[
    {name:'cerca',label:'Cerca',kind:'search',placeholder:'Codi, SACE, marca…'},
    {name:'tipus_id',label:'Tipus',options:by(s.tipus),placeholder:'Tots'},
    {name:'estat',label:'Estat',options:estats,placeholder:'Tots'},
    {name:'ubicacio_id',label:'Ubicació',options:by(s.ubicacions),placeholder:'Totes'},
    {name:'grup_id',label:'Grup',options:by(s.grups),placeholder:'Tots'},
    {name:'arxiu',label:'Arxiu',options:[['actius','Actius'],['arxivats','Arxivats'],['tots','Tots']],required:true},
    {name:'ordre',label:'Ordena per',options:[['codi','Codi YQEA'],['estat','Estat'],['modificat','Darrera modificació']],required:true}
  ];
  const controls=node('form',{class:'filtres',onsubmit:e=>e.preventDefault()},defs.map(def=>field(def,{arxiu:'actius',ordre:'codi'}[def.name])));
  function results(){
    const search=normal(controls.elements.cerca.value.trim());
    const archive=controls.elements.arxiu.value;
    const order=controls.elements.ordre.value;
    const keys=['tipus_id','estat','ubicacio_id','grup_id'];
    return s.devices.filter(d=>{
      if(archive==='actius'&&d.arxivat_el||archive==='arxivats'&&!d.arxivat_el)return false;
      if(keys.some(key=>controls.elements[key].value&&controls.elements[key].value!==d[key]))return false;
      return !search||[d.codi,d.sace,d.marca,d.model,d.serie].some(value=>normal(value).includes(search));
    }).sort((a,b)=>order==='modificat'?b.modificat.localeCompare(a.modificat):a[order].localeCompare(b[order],'ca')||a.codi.localeCompare(b.codi));
  }
  function summary(){
    return defs.filter(def=>controls.elements[def.name].value).map(def=>{
      const el=controls.elements[def.name];return def.label+': '+(el.selectedOptions?.[0]?.textContent??el.value);
    }).join(' · ');
  }
  return {controls,results,summary};
}
function devicesPage(s){
  const f=filters(s), body=node('div',{});
  let page=0;
  const perPage=15;
  function update(){
    const rows=f.results(),pages=Math.max(1,Math.ceil(rows.length/perPage));
    page=Math.min(page,pages-1);
    const pagination=node('div',{class:'files entre'},node('p',{class:'muted','aria-live':'polite'},rows.length+' dispositius · Pàgina '+(page+1)+' de '+pages),
      node('div',{class:'files'},page>0?button('Anterior',()=>{page--;update();}):null,page+1<pages?button('Següent',()=>{page++;update();}):null));
    body.replaceChildren(table(['Codi YQEA','Tipus','Marca i model','Estat','Ubicació','Grup'],rows.slice(page*perPage,(page+1)*perPage).map(d=>[
      link(d.codi,equipLink(d),'mono'),s.typeName(d.tipus_id),[d.marca,d.model].filter(Boolean).join(' / ')||show(null),
      node('div',{class:'files'},badge(d.estat),d.arxivat_el?node('small',{},'Arxivat'):null),show(s.placeName(d.ubicacio_id)),s.groupName(d.grup_id)
    ])),pagination);
  }
  f.controls.addEventListener('input',()=>{page=0;update();});update();
  return [title('Dispositius','Fitxes tècniques i estat del material.',s.grups.some(g=>s.canWrite(g.id))?button('Dispositiu nou',()=>editEquip(s),'principal'):null),card(null,f.controls),card(null,body)];
}
function historyPage(s){
  const filters=[
    {name:'usuari',label:'Usuari',options:[['sistema','Sistema'],...by(s.perfils)],placeholder:'Tots'},
    {name:'equip',label:'Dispositiu',options:by(s.devices,'codi'),placeholder:'Tots'},
    {name:'accio',label:'Operació',options:[['INSERT','Alta'],['UPDATE','Modificació'],['DELETE','Eliminació']],placeholder:'Totes'},
    {name:'inici',label:'Des del dia',kind:'date'},{name:'fi',label:'Fins al dia',kind:'date'}
  ];
  const inputs=node('form',{class:'filtres',onsubmit:e=>e.preventDefault()},filters.map(f=>field(f)));
  const body=node('div',{}), status=node('p',{class:'muted','aria-live':'polite'});
  let limit=50;
  const update=()=>{
    const {usuari,equip,accio,inici,fi}=Object.fromEntries(new FormData(inputs));
    const filtered=s.auditoria.filter(r=>{
      const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid'}).format(new Date(r.data));
      return (!usuari||usuari===(r.actor??'sistema'))&&(!equip||equip===r.dispositiu_id)&&(!accio||accio===r.operacio)&&(!inici||day>=inici)&&(!fi||day<=fi);
    });
    status.textContent=filtered.length+' canvis';
    body.replaceChildren(auditTable(s,filtered.slice(0,limit)),filtered.length>limit?button('Mostra més',()=>{limit+=50;update();}):null);
  };
  inputs.addEventListener('input',()=>{limit=50;update();});update();
  return [title('Historial de canvis','Altes, modificacions i eliminacions registrades a PostgreSQL.'),card(null,inputs),card(null,status,body)];
}
function usersPage(s){
  return [title('Usuaris','Membres i rols dels grups on tens accés.'),card('Membres del grup',table(['Nom','Grup','Rol'],s.membres.map(row=>[s.person(row.user_id),s.groupName(row.grup_id),row.rol==='administrador'?'Administrador':'Lector']))),
    card('Gestió d’accés',node('p',{},'Les altes i els canvis de rol es gestionen al tauler d’administració de Supabase.'),link('Recupera la contrasenya','./?mode=recupera','boto'))];
}
function configPage(){
  return [title('Configuració'),card('Aparença',node('label',{},'Tema visual',themeControl())),
    card('Impressió',node('p',{},'Les preferències d’impressió es desen en aquest navegador.'),link('Preferències d’etiquetes','#etiquetes','boto')),
    card('Compte',link('Recupera la contrasenya','./?mode=recupera','boto'))];
}
async function render(){
  const revision=++renderIndex;
  const current=()=>revision===renderIndex;
  try{
    if(qrToken){const output=await publicCard();if(current())app.replaceChildren(output);return;}
    if(passwordRoute){app.replaceChildren(session?passwordSetup():expired());return;}
    const token=params.get('equip');
    if(!session||params.get('mode')==='recupera'){app.replaceChildren(login(token&&uuid.test(token)?token:''));return;}
    const [page='tauler',id,tab]=(location.hash.slice(1)||'tauler').split('/');
    const s=await (state.model??=model());
    if(!current())return;
    if(!s.grups.length){app.replaceChildren(node('main',{class:'entrada',id:'contingut'},card('Accés pendent',node('p',{},'El teu compte encara no té accés a cap grup.'),button('Tanca la sessió',()=>db.auth.signOut()))));return;}
    if(token&&uuid.test(token)){
      const d=s.devices.find(x=>x.qr_token===token);
      history.replaceState(null,'','./'+(d?equipLink(d):'#equip/no-disponible'));
      params.delete('equip');
      return render();
    }
    const main=layout(s,page);
    const routes={tauler:()=>dashboard(s),dispositius:()=>devicesPage(s),equip:()=>devicePage(s,s.devices.find(d=>d.id===id),tab),
      incidencies:()=>recordsPage('incidencies',s),millores:()=>recordsPage('millores',s),revisions:()=>recordsPage('revisions',s),
      etiquetes:async()=>[title('Etiquetes QR','Genera i prepara les etiquetes dels dispositius.'),await labels(s)],
      informes:()=>reportsPage(s,filters(s)),historial:()=>historyPage(s),usuaris:()=>usersPage(s),configuracio:configPage};
    const children=await (Object.hasOwn(routes,page)?routes[page]():dashboard(s));
    if(current())main.replaceChildren(...children.flat().filter(Boolean));
  }catch(error){
    state.model=null;
    if(current())app.replaceChildren(failure(error));
  }
}

applyTheme();
document.querySelector('.skip')?.addEventListener('click',event=>{
  const main=document.querySelector('#contingut');
  if(!main)return;
  event.preventDefault();
  main.tabIndex=-1;
  main.focus();
});
window.addEventListener('hashchange',render);
db.auth.onAuthStateChange((event,next)=>{
  const previous=session?.user?.id;
  session=next;
  if(previous!==next?.user?.id || event==='INITIAL_SESSION') {
    state.model=null;
    setTimeout(render,0);
  } else if(event==='PASSWORD_RECOVERY')setTimeout(render,0);
});
