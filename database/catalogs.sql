begin;
insert into public.tipus_dispositiu(prefix,nom,familia) values
 ('PC','Ordinador','ordinador'),('ROU','Router','xarxa'),('SWI','Switch','xarxa'),('AP','Punt d''accés','xarxa')
on conflict (prefix) do nothing;
insert into public.categories_component(nom) values
 ('Processador'),('Placa base'),('Mòdul de RAM'),('Disc HDD'),('Disc SSD'),('Targeta gràfica'),
 ('Font d’alimentació'),('Targeta de xarxa'),('Perifèric'),('Altres')
on conflict (nom) do nothing;
commit;
