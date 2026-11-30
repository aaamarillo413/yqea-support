import {node,title,button,card,table,download,loadLibrary,logo,date,today,toast,errorText} from './ui.js?v=20261130-2';
const deviceColumns=['Codi YQEA','Tipus','Marca','Model','Estat','Ubicació','Grup','SACE','Verificació SACE','Ús recomanat'];
const reports={
  inventari:'Inventari complet',pendent:'Equips pendents de revisió',operatiu:'Equips operatius',avaries:'Equips avariats o en revisió',
  obsolet:'Equips obsolets',ubicacio:'Distribució per ubicació',tipus:'Distribució per tipus',us:'Distribució per ús recomanat',
  incidencies:'Equips amb incidències obertes',sace:'Equips sense SACE',millores:'Equips amb millores proposades',revisions:'Historial de revisions',
  progres:'Progrés de revisió',components:'Distribució de components'
};
export const csvCell=value=>{
  const text=String(value??'');
  return '"'+(/^[\s\uFEFF]*[=+\-@＝＋－＠]|^[\t\r\n]/u.test(text)?"'"+text.replaceAll('"','""'):text.replaceAll('"','""'))+'"';
};
function summarize(rows,value){
  const counts=new Map();
  for(const item of rows){const name=value(item);counts.set(name,(counts.get(name)??0)+1);}
  return [...counts.entries()].sort((a,b)=>String(a[0]).localeCompare(String(b[0]),'ca'));
}
function dataFor(s,devices,name){
  const ids=new Set(devices.map(d=>d.id));
  const reviewed=new Set(s.records.revisions.map(r=>r.dispositiu_id));
  const equip=d=>d.codi;
  const filters={
    pendent:d=>!reviewed.has(d.id),operatiu:d=>d.estat==='Operatiu',avaries:d=>['Requereix revisió','En reparació'].includes(d.estat),
    obsolet:d=>d.estat==='Obsolet',sace:d=>!d.sace,
    incidencies:d=>s.records.incidencies.some(r=>r.dispositiu_id===d.id&&r.estat!=='Resolta'),
    millores:d=>s.records.millores.some(r=>r.dispositiu_id===d.id&&r.estat==='Proposada')
  };
  if(name==='revisions')return [['Equip','Data','Comprovació','Resultat','Responsable'],s.records.revisions.filter(r=>ids.has(r.dispositiu_id)).map(r=>[s.devices.find(d=>d.id===r.dispositiu_id)?.codi,date(r.data),r.comprovacio,r.resultat,s.person(r.responsable)])];
  if(name==='progres')return [['Indicador','Total'],[['Dispositius',devices.length],['Amb revisió registrada',devices.filter(d=>reviewed.has(d.id)).length],['Sense revisió registrada',devices.filter(filters.pendent).length]]];
  if(name==='components')return [['Component','Total'],summarize(s.records.components.filter(r=>ids.has(r.dispositiu_id)),r=>s.categoryName(r.categoria_id))];
  const distribution={ubicacio:['Ubicació',d=>s.placeName(d.ubicacio_id)??'Pendent de completar'],tipus:['Tipus',d=>s.typeName(d.tipus_id)],us:['Ús recomanat',d=>d.us_recomanat??'Pendent de completar']};
  if(distribution[name])return [[distribution[name][0],'Total'],summarize(devices,distribution[name][1])];
  return [deviceColumns,devices.filter(filters[name]??(()=>true)).map(d=>[
    equip(d),s.typeName(d.tipus_id),d.marca,d.model,d.estat,s.placeName(d.ubicacio_id),s.groupName(d.grup_id),d.sace,
    !d.sace?'Sense SACE':/\bfictici\b/i.test(d.observacions??'')?'Demostració':'No consta la verificació',
    d.us_recomanat
  ])];
}
async function exportPdf(heading,filter,columns,rows){
  const {jsPDF}=await loadLibrary('jspdf','jspdf.js');
  const pdf=new jsPDF({orientation:'landscape',unit:'mm',format:'a4'});
  const img=new Image();
  img.src=logo;await img.decode();
  const width=pdf.internal.pageSize.getWidth();
  const height=pdf.internal.pageSize.getHeight();
  const pageTop=45,margin=12,colWidth=(width-2*margin)/columns.length;
  const newPage=first=>{
    if(!first)pdf.addPage();
    pdf.addImage(img,'PNG',margin,9,30,12);
    pdf.setFont('helvetica','bold');pdf.setFontSize(17);pdf.setTextColor(17,40,76);pdf.text(heading,49,16);
    pdf.setFont('helvetica','normal');pdf.setFontSize(8);pdf.text(date(today())+'  •  '+rows.length+' registres',49,22);
    pdf.text(pdf.splitTextToSize(filter,width-2*margin),margin,28);
    pdf.setFillColor(26,59,99);pdf.rect(margin,pageTop-8,width-2*margin,8,'F');
    pdf.setTextColor(255);
    columns.forEach((name,i)=>pdf.text(name,margin+i*colWidth+1.5,pageTop-3,{maxWidth:colWidth-3}));
    pdf.setTextColor(30,40,55);
    const page=pdf.getNumberOfPages();
    pdf.text('YQEA Support  ·  '+page,width-margin,height-5,{align:'right'});
  };
  newPage(true);
  let y=pageTop;
  for(const [i,record] of rows.entries()){
    const lines=record.map(value=>pdf.splitTextToSize(String(value??'—'),colWidth-3));
    const total=Math.max(...lines.map(v=>v.length));
    for(let start=0;start<total;){
      let room=Math.floor((height-13-y-3)/4);
      if(room<1){newPage(false);y=pageTop;room=Math.floor((height-13-y-3)/4);}
      if(start===0 && total>room && total<30 && y!==pageTop){newPage(false);y=pageTop;continue;}
      const count=Math.min(total-start,room),rowHeight=count*4+3;
      if(i%2===0){pdf.setFillColor(235,241,249);pdf.rect(margin,y,width-2*margin,rowHeight,'F');}
      lines.forEach((values,j)=>values.slice(start,start+count).forEach((value,line)=>pdf.text(value,margin+j*colWidth+1.5,y+4+line*4)));
      start+=count;y+=rowHeight;
    }
  }
  pdf.save('informe-yqea-'+today()+'.pdf');
}
export function reportsPage(s,filters){
  const f=filters.controls;
  const report=node('select',{name:'informe'},Object.entries(reports).map(([value,text])=>node('option',{value},text)));
  const status=node('p',{class:'muted','aria-live':'polite'});
  const body=node('div',{});
  const content=()=>dataFor(s,filters.results(),report.value);
  const update=()=>{const [headers,rows]=content();status.textContent=rows.length+' resultats';body.replaceChildren(table(headers,rows.slice(0,100)));if(rows.length>100)status.textContent+=' · Previsualització dels primers 100';};
  f.addEventListener('input',update);report.addEventListener('input',update);update();
  const actions=['PDF','XLSX','CSV'].map(format=>button('Exporta '+format,async()=>{
    try{
      const [columns,rows]=content();
      const name='informe-yqea-'+today();
      if(format==='PDF')return await exportPdf(reports[report.value],filters.summary(),columns,rows);
      if(format==='CSV')return download('\uFEFF'+[columns,...rows].map(row=>row.map(csvCell).join(',')).join('\r\n'),name+'.csv','text/csv;charset=utf-8');
      const Excel=await loadLibrary('ExcelJS','exceljs.js');
      const workbook=new Excel.Workbook();
      const sheet=workbook.addWorksheet('Inventari',{views:[{state:'frozen',ySplit:1}]});
      sheet.columns=columns.map(header=>({header,width:Math.max(16,header.length+5)}));
      sheet.addRows(rows);
      sheet.getRow(1).font={bold:true,color:{argb:'FFFFFFFF'}};
      sheet.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF1A3B63'}};
      const info=workbook.addWorksheet('Filtres');
      info.addRows([['Informe',reports[report.value]],['Data',today()],['Filtres aplicats',filters.summary()]]);
      const bytes=await workbook.xlsx.writeBuffer();
      download(bytes,name+'.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    }catch(error){toast(errorText(error));}
  }));
  return [title('Informes','Exporta les dades accessibles al teu compte.'),card(null,node('div',{class:'pila'},node('label',{},'Tipus d’informe',report),f,node('div',{class:'files'},actions),status,body))];
}
