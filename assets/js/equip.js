import {all,save,bucket,result,db} from './data.js';
import {node,title,card,button,link,empty,show,date,badge,table,details,field,form,modal,closeDialog,toast,confirmAction,estats,usos,prioritats,estatsIncidencia,estatsMillora,resultats,categoriesFoto,falta,today} from './ui.js?v=20261130-2';
import {labels} from './labels.js?v=20261130-2';

const text=(name,label,max=200)=>({name,label,max});
const long=(name,label,required=false,max=4000)=>({name,label,kind:'textarea',max,required});
const pick=(name,label,options,required=false)=>({name,label,options,required});
const number=(name,label,max=32767,step=1)=>({name,label,kind:'number',min:0,max,step});
const equipLink=(id,tab='general')=>'#equip/'+id+'/'+tab;
const family=(d,s)=>s.tipus.find(x=>x.id===d.tipus_id)?.familia;
const entry=(rows,key,text)=>rows.map(row=>[row[key],row[text]]);
const active=(s,d)=>Boolean(d&&s.canWrite(d.grup_id)&&!d.arxivat_el);
const operatiu='Operatiu';
const revisioNecessaria='Per marcar el dispositiu com a Operatiu, registra una revisió amb el resultat «Correcte» després de comprovar que funciona.';
export const tableNames={dispositius:'Dispositiu',components:'Component',caracteristiques_xarxa:'Característiques de xarxa',incidencies:'Incidència',millores:'Millora',revisions:'Revisió',fotografies:'Fotografia'};
const general=[
  text('sace','Identificador SACE',64),text('marca','Marca',100),text('model','Model',120),text('serie','Número de sèrie',120),
  pick('estat','Estat general',estats,true),pick('us_recomanat','Ús recomanat',usos),
  long('justificacio','Justificació'),long('estat_fisic','Estat físic',false,1500),long('observacions','Observacions')
];
const network=[
  number('ports','Nombre de ports'),number('ports_wan','Ports WAN'),number('ports_lan','Ports LAN'),
  text('tipus_ports','Tipus de ports'),text('velocitat','Velocitat'),pick('poe','Compatible amb PoE',[['true','Sí'],['false','No']]),
  text('wifi','Estàndards Wi-Fi'),text('bandes','Bandes sense fil'),text('firmware','Versió del microprogramari')
];

export function editEquip(s,d,draft=d,hasCorrectReview=d&&s.records.revisions.some(r=>r.dispositiu_id===d.id&&r.resultat==='Correcte')) {
  const groups=s.grups.filter(g=>s.canWrite(g.id));
  if(!groups.length) return;
  const values=draft??{grup_id:groups[0].id,tipus_id:s.tipus[0]?.id,estat:estats[0]};
  const canSelectOperatiu=hasCorrectReview||d?.estat===operatiu;
  function render(v,preserveFocus) {
    const fields=[
      ...(!d?[pick('grup_id','Grup',entry(groups,'id','nom'),true),pick('tipus_id','Tipus',entry(s.tipus,'id','nom'),true)]:[]),
      pick('ubicacio_id','Ubicació',entry(s.ubicacions.filter(u=>u.grup_id===v.grup_id),'id','nom')),
      ...general.map(f=>f.name==='estat'&&!canSelectOperatiu
        ? {...f,disabledOptions:[operatiu],describedBy:'ajuda-estat'} : f),
      ...(family(v,s)==='ordinador'?[text('sistema_operatiu','Sistema operatiu')]:[])
    ];
    const help=canSelectOperatiu?null:node('div',{class:'pila'},
      node('p',{id:'ajuda-estat',class:'muted'},!d?'Crea el dispositiu i registra una revisió correcta per poder marcar-lo com a Operatiu.'
        : d.arxivat_el?'Restaura el dispositiu abans de registrar-hi una revisió. '+revisioNecessaria:revisioNecessaria),
      active(s,d)?button('Registra una revisió',()=>{
        const pending=Object.fromEntries(new FormData(element));
        const resume=correct=>editEquip(s,d,pending,correct||hasCorrectReview);
        editRecord('revisions',s,d,null,{back:()=>resume(false),saved:resume});
      }):null);
    const element=form(fields,v,async values=>{
      const saved=await save('dispositius',values,d?.id);
      closeDialog();toast('Dispositiu desat.');
      await s.reload(equipLink(saved.id));
    },d?'Desa els canvis':'Crea el dispositiu',help);
    if(!d)element.addEventListener('change',event=>{
      if(!['grup_id','tipus_id'].includes(event.target.name))return;
      const draft=Object.fromEntries(new FormData(element));
      if(event.target.name==='grup_id')draft.ubicacio_id='';
      render(draft,event.target.name);
    });
    modal(d?'Edita '+d.codi:'Dispositiu nou',element);
    if(preserveFocus)element.elements[preserveFocus]?.focus();
  }
  render(values);
}

function archive(s,d) {
  confirmAction(d.arxivat_el?'Restaura el dispositiu':'Arxiva el dispositiu',
    d.arxivat_el?'El dispositiu tornarà al llistat actiu.':'El dispositiu quedarà a l’arxiu i conservarà el seu identificador, historial i QR.',
    async()=>{await save('dispositius',{arxivat_el:d.arxivat_el?null:new Date().toISOString()},d.id);await s.reload();toast('Inventari actualitzat.');});
}

function changeNetwork(s,d,record) {
  const none=record?.no_aplica??[];
  const flags=network.map(f=>node('label',{class:'casella'},node('input',{type:'checkbox',name:'no_'+f.name,checked:none.includes(f.name)}),f.label));
  const formElement=form(network,{...record,poe:record?.poe==null?null:String(record.poe)},async values=>{
    values.no_aplica=network.filter(f=>formElement.elements['no_'+f.name].checked).map(f=>f.name);
    values.poe=values.poe===null?null:values.poe==='true';
    for(const name of values.no_aplica) values[name]=null;
    if(!record)values.dispositiu_id=d.id;
    await save('caracteristiques_xarxa',values,record?.id);closeDialog();await s.reload();toast('Característiques desades.');
  },'Desa les característiques',node('fieldset',{},node('legend',{},'Camps no aplicables'),node('div',{class:'camps'},flags)));
  modal('Característiques de xarxa',formElement);
}

const configurations={
  components:{label:'Components',one:'Component',heads:['Component','Marca i model','Especificació','Capacitat'],
    fields:s=>[pick('categoria_id','Categoria',entry(s.categories,'id','nom'),true),text('marca','Marca',100),text('model','Model',120),
      long('especificacio','Especificació',false,1500),{...number('capacitat_gb','Capacitat en GB',9999999999.99,.01),min:.01},long('observacions','Observacions')],
    cells:(r,s)=>[s.categoryName(r.categoria_id),[r.marca,r.model].filter(Boolean).join(' / ')||falta,r.especificacio??falta,r.capacitat_gb==null?'—':r.capacitat_gb+' GB']},
  incidencies:{label:'Incidències',one:'Incidència',heads:['Títol','Prioritat','Estat','Responsable','Data'],
    fields:(s,d)=>[text('titol','Títol',160),long('descripcio','Descripció',true),pick('prioritat','Prioritat',prioritats,true),pick('estat','Estat',estatsIncidencia,true),
      pick('responsable','Responsable',s.membres.filter(m=>m.grup_id===d.grup_id).map(m=>[m.user_id,s.person(m.user_id)])),
      {name:'data',label:'Data',kind:'date',required:true},long('resolucio','Resolució')],
    cells:(r,s)=>[r.titol,r.prioritat,badge(r.estat),r.responsable?s.person(r.responsable):'Sense assignar',date(r.data)],
    defaults:{estat:'Oberta',prioritat:'Mitjana'}},
  millores:{label:'Millores',one:'Millora',heads:['Títol','Prioritat','Estat','Resultat'],
    fields:()=>[text('titol','Títol',160),long('justificacio','Justificació',true),pick('prioritat','Prioritat',prioritats,true),
      pick('estat','Estat',estatsMillora,true),long('resultat','Resultat')],
    cells:r=>[r.titol,r.prioritat,badge(r.estat),r.resultat??falta],defaults:{estat:'Proposada',prioritat:'Mitjana'}},
  revisions:{label:'Revisions',one:'Revisió',heads:['Data','Comprovació','Resultat','Responsable'],
    fields:(s,d)=>[{name:'data',label:'Data',kind:'date',required:true},long('comprovacio','Comprovació i diagnosi',true),
      pick('resultat','Resultat',resultats,true),...(family(d,s)==='xarxa'?[long('connectivitat','Prova de connectivitat',false,1500),
      long('funcionament','Prova de funcionament',false,1500),pick('restabliment','Restabliment de fàbrica',['Fet','Pendent','No aplicable'])]:[])],
    cells:(r,s)=>[date(r.data),r.comprovacio,badge(r.resultat),s.person(r.responsable)],appendOnly:true}
};
function editRecord(section,s,d,row,returnToEdit=null) {
  const config=configurations[section];
  const fields=config.fields(s,d).map(f=>f.name==='titol'?{...f,required:true}:f);
  const isRevision=section==='revisions';
  const extra=isRevision?node('div',{class:'pila'},
    node('p',{class:'muted'},'Registra el resultat de les proves fetes al dispositiu.'),
    returnToEdit?button('Torna a l’edició del dispositiu',returnToEdit.back):null):null;
  const edit=form(fields,row??{data:today(),...config.defaults},async values=>{
    if(section==='incidencies'&&values.estat==='Resolta'&&!values.resolucio){
      throw {publicMessage:'Descriu la resolució abans de marcar la incidència com a Resolta.'};
    }
    if(!row) {
      values.dispositiu_id=d.id;
      if(section==='incidencies')values.grup_id=d.grup_id;
    }
    const saved=await save(section,values,row?.id);
    if(returnToEdit){
      s.records.revisions.unshift({...values,id:saved.id,responsable:s.userId});
      await s.reload();
      toast('Revisió desada. Desa els canvis del dispositiu quan acabis.');
      returnToEdit.saved(values.resultat==='Correcte');
      return;
    }
    closeDialog();await s.reload();
    toast(isRevision?'Revisió desada.':config.one+(section==='components'?' desat.':' desada.'));
  },row?'Desa els canvis':isRevision?'Desa la revisió':'Afegeix el registre',extra);
  modal(row?'Edita el registre':isRevision?'Registra una revisió · '+d.codi:config.one,edit);
}
function recordTable(section,s,rows,d) {
  const config=configurations[section];
  const heads=[...(d?[]:['Dispositiu']),...config.heads,'Accions'];
  return table(heads,rows.map(row=>{
    const equip=d??s.devices.find(x=>x.id===row.dispositiu_id);
    const cells=config.cells(row,s);
    const view=button('Mostra',()=>modal(config.one,details(config.fields(s,equip).map(f=>[f.label,row[f.name]?(f.name==='responsable'?s.person(row[f.name]):row[f.name]):null]))));
    return [...(d?[]:[link(equip?.codi??'Fitxa',equipLink(row.dispositiu_id,section))]),...cells,
      node('div',{class:'files'},view,active(s,equip)&&!config.appendOnly?button('Edita',()=>editRecord(section,s,equip,row)):null)];
  }));
}
export function recordsPage(section,s) {
  const config=configurations[section];
  const activeDevices=s.devices.filter(d=>active(s,d));
  const picker=field(pick('equip','Dispositiu per al registre nou',entry(activeDevices,'id','codi'),true));
  const add=button('Afegeix el registre',()=>{
    const id=picker.querySelector('select').value;
    const d=activeDevices.find(x=>x.id===id);
    if(d)editRecord(section,s,d);else toast('Selecciona un dispositiu.');
  },'principal');
  return [title(config.label,'Registres dels dispositius accessibles al teu compte.'),
    activeDevices.length?card(null,node('div',{class:'files'},picker,add)):null,card(null,recordTable(section,s,s.records[section],null))];
}

async function compress(file){
  if(!file || file.size>24000000 || !['image/jpeg','image/png','image/webp'].includes(file.type))throw {publicMessage:'Selecciona una imatge JPEG, PNG o WebP de fins a 24 MB.'};
  let image;
  try {image=await createImageBitmap(file);} catch {throw {publicMessage:'El fitxer no es pot llegir com a imatge.'};}
  try {
    const ratio=Math.min(1,1600/Math.max(image.width,image.height));
    const canvas=node('canvas',{width:Math.max(1,Math.round(image.width*ratio)),height:Math.max(1,Math.round(image.height*ratio))});
    const context=canvas.getContext('2d');
    context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);
    context.drawImage(image,0,0,canvas.width,canvas.height);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.82));
    if(!blob||blob.size>2097152)throw {publicMessage:'La imatge comprimida supera els 2 MB.'};
    return blob;
  } finally { image.close(); }
}
const fotoFields=[pick('categoria','Categoria',categoriesFoto,true),long('descripcio','Descripció',false,1000)];
function uploadPhoto(s,d,row=null){
  const fields=row?fotoFields:[...fotoFields,{name:'fitxer',label:'Imatge',kind:'file',accept:'image/jpeg,image/png,image/webp',required:true}];
  modal(row?'Edita l’evidència':'Adjunta una evidència',form(fields,row??{},async values=>{
    if(row) await save('fotografies',values,row.id);
    else {
      const jpg=await compress(values.fitxer);
      const id=crypto.randomUUID();
      const ruta=d.id+'/'+id+'.jpg';
      await save('fotografies',{id,dispositiu_id:d.id,ruta,descripcio:values.descripcio,categoria:values.categoria});
      try { await result(bucket.upload(ruta,jpg,{contentType:'image/jpeg',upsert:false,cacheControl:'60'})); }
      catch(error) {
        const cleanup=await bucket.remove([ruta]);
        if(!cleanup.error)await db.from('fotografies').delete().eq('id',id);
        throw error;
      }
    }
    closeDialog();await s.reload();toast('Evidència desada.');
  },row?'Desa el registre':'Puja la imatge'));
}
function photoList(s,d,photos) {
  return [node('div',{class:'files entre'},node('h2',{},'Fotografies i evidències'),active(s,d)?button('Adjunta una evidència',()=>uploadPhoto(s,d),'principal'):null),
    photos.length?node('div',{class:'dues'},photos.map(photo=>{
      const preview=node('img',{class:'foto',alt:photo.descripcio??photo.categoria,hidden:true});
      const open=button('Previsualitza',async()=>{
        try {
          const data=await result(bucket.createSignedUrl(photo.ruta,60));
          preview.src=data.signedUrl;preview.hidden=false;
        } catch(error){toast('No s’ha pogut carregar la imatge.');}
      });
      const saveFile=button('Descarrega',async()=>{
        try{
          const data=await result(bucket.createSignedUrl(photo.ruta,60,{download:d.codi+'.jpg'}));
          const a=node('a',{href:data.signedUrl,rel:'noreferrer'});a.click();
        } catch(error){toast('No s’ha pogut descarregar la imatge.');}
      });
      const remove=button('Elimina',()=>confirmAction('Elimina l’evidència','La imatge s’eliminarà del magatzem privat. El canvi quedarà a l’historial.',async()=>{
        await result(bucket.remove([photo.ruta]));
        await result(db.from('fotografies').delete().eq('id',photo.id).select('id').single());
        await s.reload();toast('Evidència eliminada.');
      }),'perill');
      return card(photo.categoria,node('p',{},photo.descripcio??falta),node('p',{class:'muted'},date(photo.creat)+' · '+s.person(photo.responsable)),
        preview,node('div',{class:'files'},open,saveFile,active(s,d)?[button('Edita',()=>uploadPhoto(s,d,photo)),remove]:null));
    })):empty()];
}

export function auditTable(s,rows){
  const translate={INSERT:'Alta',UPDATE:'Modificació',DELETE:'Eliminació'};
  return table(['Data','Dispositiu','Canvi','Registre','Usuari','Detall'],rows.map(row=>[
    date(row.data),link(s.devices.find(d=>d.id===row.dispositiu_id)?.codi??'Fitxa',equipLink(row.dispositiu_id,'historial')),
    translate[row.operacio],tableNames[row.taula]??row.taula,s.person(row.actor),button('Mostra',()=>{
      const before=row.abans??{}, after=row.despres??{};
      const keys=[...new Set([...Object.keys(before),...Object.keys(after)])].filter(key=>JSON.stringify(before[key])!==JSON.stringify(after[key]));
      const display = val=>val==null?'—':typeof val==='object'?JSON.stringify(val):show(val);
      modal('Detall del canvi',table(['Camp','Valor anterior','Valor nou'],keys.map(key=>[key.replaceAll('_',' '),display(before[key]),display(after[key])])));
    })]));
}
export async function devicePage(s,d,tab='general'){
  if(!d)return [title('Dispositiu no disponible'),card(null,empty('No hi ha cap fitxa accessible amb aquest identificador.'))];
  const names={general:'Informació general',components:'Components',xarxa:'Característiques tècniques',incidencies:'Incidències',millores:'Millores',revisions:'Revisions',fotografies:'Fotografies',historial:'Historial',qr:'Codi QR'};
  const group=s.grups.find(g=>g.id===d.grup_id);
  const editButtons=s.canWrite(d.grup_id)?node('div',{class:'files'},button('Edita',()=>editEquip(s,d),'principal'),button(d.arxivat_el?'Restaura':'Arxiva',()=>archive(s,d))):null;
  const tabs=node('nav',{class:'pestanyes','aria-label':'Seccions de la fitxa'},Object.entries(names).map(([id,text])=>{
    const a=link(text,equipLink(d.id,id),'boto');if(tab===id)a.setAttribute('aria-current','page');return a;
  }));
  let section;
  if(configurations[tab]){
    const config=configurations[tab];
    const rows=s.records[tab].filter(r=>r.dispositiu_id===d.id);
    section=card(null,node('div',{class:'files entre'},node('h2',{},config.label),active(s,d)?button('Afegeix el registre',()=>editRecord(tab,s,d),'principal'):null),recordTable(tab,s,rows,d));
  } else if(tab==='xarxa'){
    if(family(d,s)!=='xarxa')section=card(names[tab],details([['Xarxa','No aplicable'],['Sistema operatiu',family(d,s)==='ordinador'?d.sistema_operatiu:'No aplicable'],['Estat físic',d.estat_fisic]]));
    else{
      const [record]=await all('caracteristiques_xarxa','id',true,{dispositiu_id:d.id});
      section=card(null,node('div',{class:'files entre'},node('h2',{},'Característiques de xarxa'),active(s,d)?button('Edita',()=>changeNetwork(s,d,record),'principal'):null),
       details(network.map(f=>[f.label,record?.no_aplica.includes(f.name)?'No aplicable':record?.[f.name]])));
    }
  } else if(tab==='fotografies') section=card(null,photoList(s,d,await all('fotografies','creat',false,{dispositiu_id:d.id})));
  else if(tab==='historial') section=card('Historial del dispositiu',auditTable(s,s.auditoria.filter(r=>r.dispositiu_id===d.id)));
  else if(tab==='qr') section=await labels(s,[d]);
  else {
    const last=s.records.revisions.find(r=>r.dispositiu_id===d.id);
    section=card('Informació general',active(s,d)&&!s.records.revisions.some(r=>r.dispositiu_id===d.id&&r.resultat==='Correcte')
      ?node('div',{class:'pila'},node('p',{class:'muted'},revisioNecessaria),node('div',{class:'files'},button('Registra una revisió',()=>editRecord('revisions',s,d)))):null,details([
      ['Identificador YQEA',d.codi],['Identificador únic',d.id],['Tipus',s.typeName(d.tipus_id)],['Estat',badge(d.estat)],['SACE',d.sace],['Marca',d.marca],['Model',d.model],
      ['Número de sèrie',d.serie],['Ubicació',s.placeName(d.ubicacio_id)],['Grup',group?.nom],['Ús recomanat',d.us_recomanat],['Justificació',d.justificacio],
      ['Estat físic',d.estat_fisic],['Observacions',d.observacions],['Registrat',date(d.creat)],['Registrat per',s.person(d.creat_per)],['Última revisió',last?date(last.data):falta],
      ['Modificat',date(d.modificat)],['Modificat per',s.person(d.modificat_per)],['Arxivat',d.arxivat_el?date(d.arxivat_el):'No']
    ]));
  }
  return [link('← Dispositius','#dispositius'),title(d.codi,s.typeName(d.tipus_id)+(d.arxivat_el?' · Arxivat':''),editButtons),tabs,section];
}
