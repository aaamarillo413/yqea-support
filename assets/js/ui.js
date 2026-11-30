export const logo = new URL('../images/yqea.png', import.meta.url).href;
export const falta = 'Pendent de completar';
export const estats = ['Pendent de revisar','Operatiu','Requereix revisió','En reparació','Obsolet','Retirat'];
export const usos = ['Muntatge i manteniment','Administració de sistemes','Administració de xarxes','Reutilització','Reparació','Aprofitament de components','Retirada','Altres'];
export const prioritats = ['Baixa','Mitjana','Alta','Crítica'];
export const estatsIncidencia = ['Oberta','En curs','Resolta'];
export const estatsMillora = ['Proposada','En curs','Aplicada','Descartada'];
export const resultats = ['Correcte','Amb incidències','Incorrecte','No concloent'];
export const categoriesFoto = ['Equip','Component','Avaria','Diagnosi','Manteniment','Revisió'];

export function node(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value == null || value === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key === 'checked' || key === 'disabled' || key === 'selected') el[key] = value;
    else if (key === 'value') el.value = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat(Infinity)) {
    if (child != null) el.append(child instanceof Node ? child : String(child));
  }
  return el;
}
export const title = (heading, subtitle, actions) => node('header',{class:'cap'},node('div',{},node('h1',{},heading),subtitle && node('p',{},subtitle)),actions);
export const card = (heading,...children) => node('section',{class:'targeta'},heading && node('h2',{},heading),children);
export const button = (text,handler,klass) => node('button',{type:'button',class:klass,onclick:handler},text);
export const link = (text,href,klass) => node('a',{href,class:klass},text);
export const empty = text => node('p',{class:'buit'},text || 'No hi ha registres.');
export const show = value => typeof value === 'boolean' ? (value ? 'Sí' : 'No') : value ?? falta;
export const date = value => value ? new Intl.DateTimeFormat('ca-ES',value.includes('T')
  ?{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Madrid'}:{dateStyle:'short',timeZone:'UTC'}).format(new Date(value)) : '—';
export const today = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid'}).format(new Date());
export const normal = value => String(value ?? '').toLocaleLowerCase('ca').normalize('NFD').replace(/\p{Diacritic}/gu,'');
export function badge(status) {
  const extra = status === estats[0] ? 'pendent' : normal(status).replaceAll(' ','-');
  return node('span',{class:'estat estat-'+extra},status);
}
export function table(headers,rows) {
  if (!rows.length) return empty();
  return node('div',{class:'desbordament'},node('table',{},node('thead',{},node('tr',{},headers.map(label=>node('th',{scope:'col'},label)))),
    node('tbody',{},rows.map(row=>node('tr',{},row.map(cell=>node('td',{},cell)))))));
}
export function details(items) {
  return node('dl',{},items.map(([key,value])=>[node('dt',{},key),node('dd',{},value instanceof Node ? value : show(value))]));
}
export function select(name,options,value,placeholder,required=false) {
  const items = options.map(option => typeof option === 'string' ? [option,option] : option);
  const el = node('select',{name,required},placeholder == null ? null : node('option',{value:''},placeholder),
    items.map(([id,label])=>node('option',{value:id},label)));
  el.value = value ?? (placeholder == null ? items[0]?.[0] ?? '' : '');
  return el;
}
export function field({name,label,kind='text',options,required=false,max=200,min,step,accept,placeholder,disabledOptions=[],describedBy},value) {
  let input;
  if (options) input = select(name,options,value,placeholder ?? (required ? 'Selecciona una opció' : falta),required);
  else if (kind === 'textarea') {
    input = node('textarea',{name,maxlength:max,required});
    input.value = value ?? '';
  } else {
    input = node('input',{name,type:kind,accept,required,maxlength:max,min,step,placeholder});
    if (value != null) input.value = value;
  }
  if(options)for(const option of input.options)option.disabled=disabledOptions.includes(option.value);
  if(describedBy)input.setAttribute('aria-describedby',describedBy);
  return node('label',{},label,input);
}
export function errorText(error) {
  const info = String(error?.message ?? '');
  if (error?.publicMessage) return error.publicMessage;
  if (info.startsWith('Cal registrar una revisió')) return 'Registra una revisió amb el resultat «Correcte» abans de marcar el dispositiu com a Operatiu.';
  if (info.startsWith('La identitat') || info.startsWith('La comprovació')) return info;
  if (error?.code === '23505' && info.includes('"dispositius_sace_idx"')) return 'Aquest SACE ja està assignat a un altre dispositiu. Comprova l’identificador de l’etiqueta física.';
  if (error?.code === '23505' && info.includes('"dispositius_serie_idx"')) return 'Ja hi ha un dispositiu amb aquesta marca i aquest número de sèrie.';
  if (error?.code === '23505') return 'Ja existeix un registre amb aquest identificador o valor únic.';
  if (error?.code === '23503') return 'Una de les opcions seleccionades ja no està disponible o no pertany al grup. Recarrega la fitxa i revisa la selecció.';
  if (error?.code === '22003') return 'Un dels valors numèrics és fora del rang permès.';
  if (error?.code === '23514') return 'Revisa que els valors compleixin els requisits del formulari.';
  if (error?.code === 'PGRST116') return 'No s’ha pogut confirmar el canvi. Recarrega la fitxa i comprova si s’ha desat abans de tornar-ho a provar.';
  if (error?.code === '42501') return 'El teu compte no té permís per fer aquesta acció.';
  if (error?.code === 'invalid_credentials') return 'El correu electrònic o la contrasenya són incorrectes.';
  if (error?.code === 'over_email_send_rate_limit') return 'S’ha arribat al límit d’enviaments. Torna-ho a provar més tard.';
  if (error?.code === 'weak_password') return 'Tria una contrasenya més llarga i segura.';
  return 'No s’ha pogut completar l’operació. Comprova la connexió i torna-ho a provar.';
}
let toastTimer;
export function toast(text) {
  const box = document.querySelector('#notificacio');
  box.textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>{box.textContent='';},5000);
}
export function form(fields,values,onSave,submit='Desa els canvis',extra=null) {
  const feedback = node('p',{class:'error',role:'alert'});
  const submitButton = node('button',{type:'submit',class:'principal'},submit);
  return node('form',{class:'pila',onsubmit:async event=>{
    event.preventDefault();
    const formElement=event.currentTarget;
    feedback.textContent='';
    submitButton.disabled=true;
    try {
      const data = new FormData(formElement);
      const result = Object.fromEntries(fields.filter(f=>data.has(f.name)).map(f=>{
        const raw=data.get(f.name);
        const value = typeof raw === 'string' && f.kind !== 'password' ? raw.trim() || null : raw;
        return [f.name,value != null && f.kind === 'number' ? Number(value) : value];
      }));
      const missing=fields.find(f=>f.required&&(result[f.name]==null||(f.kind==='file'&&!result[f.name].size)));
      if(missing){
        formElement.elements[missing.name]?.focus();
        throw {publicMessage:'Completa el camp «'+missing.label+'».'};
      }
      await onSave(result);
    } catch(error) { feedback.textContent=errorText(error); }
    finally { submitButton.disabled=false; }
  }},node('div',{class:'camps'},fields.map(def=>field(def,values[def.name]))),extra,feedback,node('div',{class:'files'},submitButton));
}
const dialog = document.querySelector('#dialeg');
export function closeDialog(){ if(dialog.open) dialog.close(); }
export function modal(heading,...content) {
  closeDialog();
  const label = node('h2',{id:'titol-dialeg'},heading);
  dialog.setAttribute('aria-labelledby','titol-dialeg');
  document.querySelector('#dialeg-contingut').replaceChildren(node('div',{class:'pila'},node('div',{class:'files entre'},label,button('Tanca',closeDialog)),content));
  dialog.showModal();
}
export function confirmAction(heading,message,action) {
  const accept = button('Confirma',async ()=>{
    accept.disabled=true;
    try{ await action(); closeDialog(); }
    catch(error){ toast(errorText(error)); }
    finally{ accept.disabled=false; }
  },'principal');
  modal(heading,node('p',{},message),node('div',{class:'files'},accept,button('Cancel·la',closeDialog)));
}
export function localGet(key,fallback=null) {
  try { return JSON.parse(localStorage.getItem('yqea-'+key)) ?? fallback; } catch { return fallback; }
}
export function localSet(key,value) {
  try { localStorage.setItem('yqea-'+key,JSON.stringify(value)); } catch { /* Les preferències són opcionals. */ }
}
export function download(content,name,type) {
  const url=URL.createObjectURL(content instanceof Blob ? content : new Blob([content],{type}));
  const anchor=node('a',{href:url,download:name});
  anchor.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
export async function loadLibrary(globalName,file) {
  if (window[globalName]) return window[globalName];
  const src=new URL('../vendor/'+file,import.meta.url).href;
  let script=document.querySelector('script[src="'+src+'"]');
  if (!script) {
    script=node('script',{src});
    document.head.append(script);
  }
  await new Promise((resolve,reject)=>{
    script.addEventListener('load',resolve,{once:true});
    script.addEventListener('error',()=>{script.remove();reject(new Error(file));},{once:true});
  });
  if (!window[globalName]) throw new Error(file);
  return window[globalName];
}
