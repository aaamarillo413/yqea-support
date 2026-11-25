# Proves i demostració

## Recorregut de demostració

1. Inicia la sessió i mostra la distribució real del tauler.
2. Cerca un codi i obre la fitxa. Mostra on es registren SACE, components i diagnosi.
3. Mostra una revisió i el registre del canvi. Usa un equip real només quan disposis del resultat de la comprovació.
4. Exporta un informe filtrat. Genera una etiqueta individual i un full A4.
5. Escaneja una etiqueta amb un mòbil sense sessió oberta i mostra els cinc camps públics. En un navegador autoritzat, obre la fitxa completa.
6. Mostra la restauració d’un dispositiu arxivat i explica com es manté el QR quan canvia el seu estat.

## Resultats del desplegament

| Àmbit | Proves superades |
|---|---|
| PostgreSQL allotjat | Distribució inicial de 23 dispositius, restriccions, alta i edició de prova, incidències, millores, revisions, components, arxiu, restauració i auditoria dins d’una transacció revertida |
| Accés públic real | Cinc camps en el QR, lectura i escriptura anònima de dades privades denegades, registre públic desactivat |
| Fitxa en producció | Consulta QR correcta a mida d’escriptori i a 390 px |
| Formats descarregats | PDF, XLSX i CSV des de la interfície amb respostes de prova locals. Full A4 de dues pàgines, etiqueta individual de 60 × 40 mm, PNG i SVG |
| Lectura d’etiquetes | Descàrrega del full amb dades reals de l’inventari i descodificació digital dels 23 QR |
| Recuperació | Restauració dels codis i tokens en PostgreSQL local. Repetir la llavor manté els 23 dispositius |

El primer accés dels usuaris reals, la recepció del correu de recuperació, l’ús simultani des de dos comptes reals, la transferència d’evidències a Storage i l’escaneig i impressió amb dispositius físics requereixen validació.
