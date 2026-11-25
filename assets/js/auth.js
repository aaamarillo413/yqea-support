import {db,result} from './data.js';
import {node, logo, form, link, errorText, toast} from './ui.js';

const email={name:'email',label:'Correu electrònic',kind:'email',required:true,max:255};
const password={name:'password',label:'Contrasenya',kind:'password',required:true,max:200};
const feedback = msg => node('p',{role:'status',class:'muted'},msg);
function layout(title,body) {
  return node('main',{class:'entrada',id:'contingut'},node('div',{class:'portada'},
    node('section',{class:'portada-marca'},node('img',{src:logo,alt:'YQEA Support'}),node('h2',{},'Inventari i posada a punt'),node('p',{},'Gestió del material informàtic, seguiment de revisions i etiquetatge.')),
    node('section',{class:'portada-form'},node('h1',{},title),body)));
}
export function login(next='') {
  const params=new URLSearchParams(location.search);
  const recover=params.get('mode')==='recupera';
  if(recover) return layout('Recupera l’accés',[form([email],{},async values=>{
    const url=new URL('./?mode=restableix',location.href);
    const {error}=await db.auth.resetPasswordForEmail(values.email,{redirectTo:url.href});
    if(error && error.code==='over_email_send_rate_limit') throw error;
    toast('Si el compte és vàlid i el correu està configurat, rebràs un missatge per continuar.');
  },'Envia l’enllaç'),link('Torna a l’inici de sessió','./')]);
  return layout('Inici de sessió',[form([email,password],{},async values=>{
     await result(db.auth.signInWithPassword(values));
     if(next) location.assign('./?equip='+encodeURIComponent(next));
  },'Inicia la sessió'),link('Has oblidat la contrasenya?','./?mode=recupera')]);
}
export function passwordSetup() {
  return layout('Configura la contrasenya',[feedback('Introdueix una contrasenya individual de com a mínim 12 caràcters.'),form(
    [password,{...password,name:'repeat',label:'Repeteix la contrasenya'}],{},async values=>{
      if(values.password?.length<12 || values.password!==values.repeat)throw {publicMessage:'Les contrasenyes han de coincidir i tenir almenys 12 caràcters.'};
      await result(db.auth.updateUser({password:values.password}));
      await result(db.auth.signOut());
      location.replace('./');
    },'Desa la contrasenya')]);
}
export function expired(){
  return layout('Enllaç no disponible',[feedback('Demana un enllaç nou per recuperar l’accés.'),link('Recupera l’accés','./?mode=recupera')]);
}
export function failure(error){return layout('Inventari YQEA',node('p',{role:'alert',class:'error'},errorText(error)));}
