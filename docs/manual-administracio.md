# Manual d’administració

## Instal·lació

1. Crea o selecciona un projecte Supabase dedicat. Executa els tres SQL indicats al README en una transacció única seguint les instruccions del README per evitar publicar taules abans d’activar RLS.
2. Si reconstruïxes l’inventari, restaura la còpia privada. En una instal·lació nova crea grup i ubicació des del SQL Editor. Mantén el bucket `yqea-evidencies` privat.
3. A Authentication desactiva les altes públiques i les connexions anònimes. Configura **Site URL** amb l’adreça final de GitHub Pages i permet la ruta `?mode=restableix` d’aquesta mateixa adreça.
4. Crea els usuaris individualment a **Authentication → Users**. Amb un SMTP autoritzat, utilitza invitacions. El correu predeterminat de Supabase està restringit als membres de l’equip de Supabase i pensat per a proves. L’opció «Create new user» permet una alta directa amb contrasenya individual i verificació governada per l’administrador. Comparteix qualsevol enllaç d’accés per un canal privat i de manera individual.
5. Amb els UUID verificats d’Auth, afegeix els perfils i assigna el rol al grup dins d’una transacció. La plataforma no concedeix al navegador permisos per modificar rols o eliminar membres.

```sql
begin;
insert into public.perfils (id,nom) values ('UUID_AUTH','Nom visible')
on conflict (id) do nothing;
insert into public.membres_grup (grup_id,user_id,rol)
select id,'UUID_AUTH','administrador' from public.grups where codi='CODI_GRUP'
on conflict (grup_id,user_id) do nothing;
commit;
```

Comprova que hi hagi almenys un altre administrador abans de reduir el rol o revocar el compte d’un administrador. Per afegir noves ubicacions o catàlegs, utilitza el SQL Editor o el Table Editor de Supabase amb els permisos adequats.

## Còpia independent i recuperació

Fes una còpia coherent de PostgreSQL i desa-la xifrada en una ubicació privada. Conserva l’esquema, les dades, els UUID, els tokens QR i els comptadors. Les exportacions d’informes són útils per llegir dades, però no inclouen prou informació per reconstruir l’aplicació. Descarrega també els fitxers de Storage amb les rutes originals, perquè una còpia de la base de dades només conté les referències. Conserva la configuració d’Auth i l’assignació d’usuaris en un registre privat i separat.

Per restaurar, crea un projecte dedicat, torna a configurar Auth i aplica les migracions. Restaura les taules en ordre de dependència i crea o remapeja els UUID dels usuaris d’Auth abans de carregar els perfils. Si carregues un snapshot complet en una base nova, suspèn temporalment els triggers d’auditoria dins de la mateixa transacció per evitar duplicar l’historial. Conserva els tokens i els codis. Torna a carregar les evidències amb les rutes originals via Storage, restableix els comptadors i comprova la fitxa pública i la privada. Per mantenir les etiquetes existents, conserva el domini i la ruta del QR quan canviïs el backend.

El pla gratuït ofereix 500 MB de base de dades i 1 GB de fitxers per projecte segons la tarifa consultada. Preveu còpies externes, revisa la caducitat per inactivitat i controla el consum a **Usage**. Fonts oficials: [tarifes](https://supabase.com/pricing), [còpies](https://supabase.com/docs/guides/platform/backups) i [correu SMTP](https://supabase.com/docs/guides/auth/auth-smtp).

Per exportar l’estat actual de les taules d’aplicació, executa [backup.sql](../database/backup.sql) amb el SQL Editor i exporta la fila JSON a una ubicació privada. La consulta inclou els membres, l’auditoria i els identificadors QR. Fes la còpia de fitxers i d’assignacions d’Auth per separat.
