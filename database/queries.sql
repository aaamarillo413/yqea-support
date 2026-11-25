-- Les consultes respecten RLS quan s'executen amb el rol autenticat.
select d.codi, t.nom as tipus, d.sace, d.marca, d.model, d.estat, u.nom as ubicacio, d.us_recomanat
from public.dispositius d join public.tipus_dispositiu t on t.id=d.tipus_id
left join public.ubicacions u on u.id=d.ubicacio_id
where d.arxivat_el is null
order by d.codi;

select t.nom as tipus, d.estat, count(*) as total
from public.dispositius d join public.tipus_dispositiu t on t.id=d.tipus_id
where d.arxivat_el is null group by 1,2 order by 1,2;

select d.codi, i.titol, i.prioritat, i.estat, i.data
from public.incidencies i join public.dispositius d on d.id=i.dispositiu_id
where d.arxivat_el is null and i.estat<>'Resolta' order by i.data desc;

select c.nom as component,count(*) as total
from public.components cp join public.categories_component c on c.id=cp.categoria_id
join public.dispositius d on d.id=cp.dispositiu_id
where d.arxivat_el is null group by c.nom order by c.nom;
