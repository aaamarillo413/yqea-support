import {publicUrl} from './data.js';
import {node,card,button,field,table,link,download,logo,empty,localGet,localSet,loadLibrary,toast,errorText} from './ui.js?v=20261130-2';

const defaults={width:60,height:40,margin:10,gap:3,logoSize:20,orientation:'vertical',showLogo:true,showType:false};
const options=[
  ['width','Amplada (mm)',35,120],['height','Alçada (mm)',25,100],['margin','Marges (mm)',5,35],
  ['gap','Separació (mm)',0,15],['logoSize','Amplada del logotip (mm)',5,45]
];
const qrCache=new Map();
export async function qrModel(url){
  if(!qrCache.has(url)){
    const factory=await loadLibrary('qrcode','qrcode.js');
    const qr=factory(0,'M');
    qr.addData(url,'Byte');
    qr.make();
    qrCache.set(url,qr);
  }
  return qrCache.get(url);
}
export function qrSvg(qr){
  const size=qr.getModuleCount();
  let path='';
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) if(qr.isDark(y,x))path+='M'+(x+4)+' '+(y+4)+'h1v1h-1z';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+(size+8)+' '+(size+8)+'" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path fill="black" d="'+path+'"/></svg>';
}
function qrCanvas(qr){
  const pixels=10,size=qr.getModuleCount();
  const c=node('canvas',{width:(size+8)*pixels,height:(size+8)*pixels});
  const ctx=c.getContext('2d');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#000';
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) if(qr.isDark(y,x))ctx.fillRect((x+4)*pixels,(y+4)*pixels,pixels,pixels);
  return c;
}
export function dimensions(settings){
  const horizontal=settings.orientation==='horitzontal';
  const paperWidth=horizontal?297:210,paperHeight=horizontal?210:297;
  const columns=Math.floor((paperWidth-2*settings.margin+settings.gap)/(settings.width+settings.gap));
  const rows=Math.floor((paperHeight-2*settings.margin+settings.gap)/(settings.height+settings.gap));
  const qrSize=Math.min(settings.height-4,Math.floor(settings.width*.54),36);
  return {paperWidth,paperHeight,columns,rows,perPage:columns*rows,qrSize};
}
async function logoImage(){
  const img=new Image();
  img.src=logo;
  await img.decode();
  return img;
}
async function makePdf(s,rows,settings,single){
  const JsPdf=(await loadLibrary('jspdf','jspdf.js')).jsPDF;
  const plan=dimensions(settings);
  const format=single?[settings.width,settings.height]:'a4';
  const pdf=new JsPdf({unit:'mm',format,orientation:single?(settings.width>=settings.height?'landscape':'portrait'):(settings.orientation==='horitzontal'?'landscape':'portrait')});
  const img=settings.showLogo?await logoImage():null;
  const perPage=single?1:plan.perPage;
  for(const [i,d] of rows.entries()){
    if(i>0 && i%perPage===0)pdf.addPage();
    const position=i%perPage;
    const x=single?0:settings.margin+(position%plan.columns)*(settings.width+settings.gap);
    const y=single?0:settings.margin+Math.floor(position/plan.columns)*(settings.height+settings.gap);
    const size=plan.qrSize;
    const qr=await qrModel(publicUrl(d.qr_token));
    pdf.setDrawColor(175);pdf.setLineWidth(.15);pdf.rect(x+.08,y+.08,settings.width-.16,settings.height-.16);
    pdf.addImage(qrCanvas(qr).toDataURL('image/png'),'PNG',x+2,y+(settings.height-size)/2,size,size,null,'FAST');
    const left=x+size+3;
    const textWidth=settings.width-size-5;
    const imageWidth=Math.min(textWidth,settings.logoSize);
    let cursor=y+settings.height/2;
    if(img){
      const imageHeight=imageWidth*img.naturalHeight/img.naturalWidth;
      pdf.addImage(img,'PNG',left,cursor-imageHeight-2,imageWidth,imageHeight);
    }
    pdf.setFont('helvetica','bold');
    let fontSize=10;
    pdf.setFontSize(fontSize);
    while(pdf.getTextWidth(d.codi)>textWidth && fontSize>4)pdf.setFontSize(--fontSize);
    pdf.text(d.codi,left,cursor+3);
    if(settings.showType){
      pdf.setFont('helvetica','normal');pdf.setFontSize(7);
      const lines=pdf.splitTextToSize(s.typeName(d.tipus_id),textWidth);
      pdf.text(lines.slice(0,2),left,cursor+7);
    }
  }
  return pdf;
}
export async function labels(s,only=null){
  const devices=only??s.devices.filter(d=>!d.arxivat_el);
  const settings={...defaults,...localGet('impressio',{})};
  const chosen=new Set(only?.map(d=>d.id)??[]);
  const status=node('p',{'aria-live':'polite',class:'muted'});
  const preview=node('div',{class:'paper-preview'});
  const numeric=options.map(([name,label,min,max])=>field({name,label,kind:'number',min,max,step:.5,required:true},settings[name]));
  const orientation=field({name:'orientation',label:'Orientació del full',required:true,options:[['vertical','Vertical'],['horitzontal','Horitzontal']]},settings.orientation);
  const flags=[['showLogo','Mostra el logotip'],['showType','Mostra el tipus']].map(([key,label])=>node('label',{class:'casella'},node('input',{type:'checkbox',name:key,checked:settings[key]}),label));
  const controls=node('form',{class:'pila',onsubmit:event=>event.preventDefault()},node('div',{class:'camps'},numeric,orientation),node('div',{class:'files'},flags));
  const checks=new Map();
  const selected=()=>devices.filter(d=>chosen.has(d.id));
  const refresh=async()=>{
    const current=selected();
    const p=dimensions(settings);
    const count=current.length;
    status.textContent= count+' dispositius seleccionats · '+p.columns+' × '+p.rows+' etiquetes per full · '+Math.ceil(count/p.perPage)+' fulls A4';
    if(!count){preview.replaceChildren(empty('Selecciona els dispositius per previsualitzar les etiquetes.'));return;}
    const page=node('div',{class:'paper-grid',style:'display:grid;grid-template-columns:repeat('+p.columns+','+settings.width+'mm);gap:'+settings.gap+'mm'});
    preview.replaceChildren(page);
    for(const d of current.slice(0,p.perPage)){
      const qr=await qrModel(publicUrl(d.qr_token));
      const url='data:image/svg+xml,'+encodeURIComponent(qrSvg(qr));
      page.append(node('div',{class:'etiqueta',style:'width:'+settings.width+'mm;height:'+settings.height+'mm;grid-template-columns:'+p.qrSize+'mm minmax(0,1fr)'},node('img',{class:'qr-imatge',src:url,alt:'QR de '+d.codi}),
        node('div',{},settings.showLogo?node('img',{class:'logotip',src:logo,alt:'YQEA Support',style:'width:'+settings.logoSize+'mm'}):null,
          node('div',{class:'codi-etiqueta'},d.codi),settings.showType?node('small',{},s.typeName(d.tipus_id)):null)));
    }
  };
  const refreshSafe=()=>refresh().catch(error=>toast(errorText(error)));
  controls.addEventListener('change',()=>{
    if(!controls.reportValidity())return;
    for(const [key] of options)settings[key]=Number(controls.elements[key].value);
    settings.orientation=controls.elements.orientation.value;
    for(const key of ['showLogo','showType'])settings[key]=controls.elements[key].checked;
    localSet('impressio',settings);refreshSafe();
  });
  const changeAll=checked=>{
    for(const [id,check] of checks){check.checked=checked;if(checked)chosen.add(id);else chosen.delete(id);}
    refreshSafe();
  };
  const pdfAction=async(single,d,print)=>{
    if(!controls.reportValidity())return;
    const rows=d?[d]:selected();
    if(!rows.length){toast('Selecciona almenys un dispositiu.');return;}
    const output=print?window.open('about:blank','_blank'):null;
    if(output)output.opener=null;
    try{
      const pdf=await makePdf(s,rows,{...settings},single);
      const name=single?rows[0].codi+'.pdf':'etiquetes-yqea-a4.pdf';
      if(output){
        const url=URL.createObjectURL(pdf.output('blob'));
        output.location.replace(url);
        setTimeout(()=>URL.revokeObjectURL(url),120000);
      }else pdf.save(name);
    }catch(error){output?.close();toast(errorText(error));}
  };
  const exportQr=async(d,format)=>{
    try{
      const qr=await qrModel(publicUrl(d.qr_token));
      if(format==='SVG')download(qrSvg(qr),d.codi+'.svg','image/svg+xml');
      else{
        const canvas=qrCanvas(qr);
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
        download(blob,d.codi+'.png','image/png');
      }
    }catch(error){toast(errorText(error));}
  };
  const rows=devices.map(d=>{
    const input=node('input',{type:'checkbox',checked:chosen.has(d.id),'aria-label':'Selecciona '+d.codi,onchange:event=>{
      if(event.target.checked)chosen.add(d.id);else chosen.delete(d.id);
      refreshSafe();
    }});
    checks.set(d.id,input);
    return [input,d.codi,s.typeName(d.tipus_id),node('div',{class:'files'},link('Obre el QR',publicUrl(d.qr_token),'boto'),
      ...['PNG','SVG'].map(type=>button(type,()=>exportQr(d,type))),button('PDF',()=>pdfAction(true,d,false)),button('Imprimeix',()=>pdfAction(true,d,true)))];
  });
  await refresh();
  return card('Etiquetes QR',node('div',{class:'pila'},controls,node('div',{class:'files'},button('Selecciona tots',()=>changeAll(true)),button('Neteja la selecció',()=>changeAll(false)),
    button('Descarrega el PDF A4',()=>pdfAction(false,null,false),'principal'),button('Imprimeix A4',()=>pdfAction(false,null,true))),
    status,preview,table(['Selecció','Codi YQEA','Tipus','Accions'],rows)));
}
