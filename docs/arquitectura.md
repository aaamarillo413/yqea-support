# Arquitectura i model de dades

El navegador carrega els fitxers estàtics amb HTTPS. Supabase JS utilitza la clau publicable per accedir a Auth, PostgREST i Storage. Cada compte obté una sessió individual. PostgreSQL comprova la pertinença al grup amb RLS i permet escriure segons el rol. El QR conté una URL amb un UUID aleatori. La funció de consulta només retorna el codi YQEA, el tipus, la marca, el model i l’estat.

PostgreSQL conserva integritat referencial, genera codis sense conflictes i permet treballar des de diversos navegadors. Supabase hi afegeix autenticació i fitxers privats. MariaDB i MySQL satisfan els requisits relacionals però demanarien allotjar i mantenir una API, un sistema de fitxers i l’autenticació. SQLite és pràctic per a una còpia local, però un servei compartit també necessitaria un servidor per gestionar accés i escriptures. GitHub Pages allotja l’HTML, CSS i JS sense servidor d’aplicació ni compilació.

```mermaid
erDiagram
    GRUPS ||--o{ MEMBRES_GRUP : autoritza
    PERFILS ||--o{ MEMBRES_GRUP : pertany
    GRUPS ||--o{ UBICACIONS : agrupa
    GRUPS ||--o{ DISPOSITIUS : gestiona
    UBICACIONS o|--o{ DISPOSITIUS : situa
    TIPUS_DISPOSITIU ||--o{ DISPOSITIUS : classifica
    DISPOSITIUS ||--o{ COMPONENTS : incorpora
    CATEGORIES_COMPONENT ||--o{ COMPONENTS : classifica
    DISPOSITIUS ||--o| CARACTERISTIQUES_XARXA : especifica
    DISPOSITIUS ||--o{ INCIDENCIES : té
    DISPOSITIUS ||--o{ MILLORES : preveu
    DISPOSITIUS ||--o{ REVISIONS : registra
    DISPOSITIUS ||--o{ FOTOGRAFIES : documenta
    DISPOSITIUS ||--o{ AUDITORIA : genera
```

## Diccionari de dades

| Taula | Contingut i camps principals |
|---|---|
| `grups`, `ubicacions` | Codi i nom de grup, ubicacions vinculades al grup |
| `perfils`, `membres_grup` | Nom visible, UUID d’Auth, grup i rol |
| `tipus_dispositiu`, `categories_component` | Prefix de codi, família tècnica i categories |
| `dispositius` | Codi permanent, UUID públic del QR, SACE separat, tipus, grup, ubicació, marca, model, sèrie, estat, ús i justificació |
| `components` | Categoria, marca, model, especificació i capacitat de cada mòdul |
| `caracteristiques_xarxa` | Ports, velocitat, PoE, Wi-Fi, firmware i camps no aplicables |
| `incidencies` | Títol, descripció, prioritat, responsable, data, estat i resolució |
| `millores` | Justificació, prioritat, estat i resultat |
| `revisions` | Data, comprovació, diagnosi, resultat i responsable |
| `fotografies` | Ruta privada, tipus d’evidència, descripció, responsable i data |
| `auditoria` | Dispositiu, taula, fila, operació, actor, data i valors anterior i posterior |

Els camps desconeguts es conserven com a NULL. El catàleg es pot ampliar amb nous tipus. Els identificadors s’assignen amb un comptador transaccional per tipus. Un cop creats, el codi i el token QR es mantenen. L’arxiu conserva la fitxa i el QR. El rol lector només consulta el seu grup. L’administrador del grup edita l’inventari i consulta l’auditoria. La gestió de membres requereix administració de Supabase.
