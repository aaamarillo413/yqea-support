# YQEA Support

Aplicació web en català per gestionar l’inventari d’equipament, registrar revisions i imprimir etiquetes QR. La interfície funciona al navegador des de [YQEA Support](https://aaamarillo413.github.io/yqea-support/).

- [Manual d’usuari](docs/manual-usuari.md)
- [Manual d’administració i còpies](docs/manual-administracio.md)
- [Arquitectura, model i diccionari de dades](docs/arquitectura.md)
- [Proves i demostració](docs/proves.md)

La interfície està escrita en HTML, CSS i JavaScript. Supabase allotja PostgreSQL, Auth i Storage. GitHub Pages serveix els fitxers estàtics. Els fitxers de configuració del client només incorporen l’URL de l’API i una clau publicable. El repositori públic conté l’estructura SQL i els catàlegs comuns. Les dades, identitats QR, còpies i evidències de l’inventari real són privades.

## Fitxers SQL

1. `database/schema.sql` crea les taules, restriccions i índexs.
2. `database/policies.sql` activa RLS, els permisos, l’auditoria i el magatzem privat.
3. `database/catalogs.sql` instal·la els catàlegs comuns.
4. `database/queries.sql` inclou consultes d’inventari.

En un projecte nou, concatena els tres primers fitxers per ordre. Elimina els delimitadors interns `begin;` i `commit;` i conserva un únic parell als extrems abans d’executar el conjunt amb el SQL Editor. Configura Auth abans de donar accés a l’aplicació. Consulta el manual d’administració per restaurar identificadors i còpies.

## Dependències de navegador

| Biblioteca | Versió | Llicència |
|---|---:|---|
| Supabase JS | 2.106.2 | MIT |
| qrcode-generator | 1.4.4 | MIT |
| jsPDF | 4.2.1 | MIT |
| ExcelJS | 4.4.0 | MIT |

Les biblioteques distribuïdes amb l’aplicació i els textos de llicència són a `assets/vendor/`. El logotip és l’original del projecte.
