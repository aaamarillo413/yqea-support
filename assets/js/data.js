import {supabaseUrl,publishableKey} from './config.js';

export const db = window.supabase.createClient(supabaseUrl,publishableKey,{
  auth:{ storageKey:'yqea-support-auth-v1', persistSession:true, autoRefreshToken:true, detectSessionInUrl:true, flowType:'implicit' }
});
export async function result(query) {
  const {data,error} = await query;
  if (error) throw error;
  return data;
}
export async function all(table,sort='id',ascending=true,equality={}) {
  const records=[];
  for(let start=0;;start+=500){
    let query=db.from(table).select('*');
    for(const [key,value] of Object.entries(equality))query=query.eq(key,value);
    query=query.order(sort,{ascending});
    if(sort!=='id')query=query.order('id');
    const rows=await result(query.range(start,start+499));
    records.push(...rows);
    if(rows.length<500)return records;
  }
}
export async function save(table,values,id) {
  const query=id ? db.from(table).update(values).eq('id',id) : db.from(table).insert(values);
  return result(query.select('id').single());
}
export const bucket = db.storage.from('yqea-evidencies');
export const publicUrl = token => {
  const url=new URL('./',location.href);
  url.searchParams.set('q',token);
  return url.href;
};
