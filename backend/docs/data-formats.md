# Formats de fichiers

## YAML (`.yml`) — source de vérité

Format éditable au texte, persisté sous `data/trees/{owner}/{slug}/tree.yml`.
IDs sémantiques (`jean-dupont-1920`) ; unions avec `spouses: [a, b]`.

```yaml
persons:
  - id: jean-dupont-1920
    firstName: Jean
    lastName: Dupont
    sex: M
    events:
      - type: BIRTH
        date: "1920"
        place: Lyon

unions:
  - id: jean-marie
    spouses: [jean-dupont-1920, marie-martin-1922]
    children: [pierre-dupont-1945]
```

Métadonnées dans `meta.yml` : `id`, `slug`, `name`, `owner`, `defaultPersonId`, timestamps,
éventuel `idRemap` après migration GEDCOM.

Bootstrap classpath : `bootstrap/demo/tree.yml` + `meta.yml`.

## GEDCOM 5.5.1 (`.ged`)

Format d'**interchange** uniquement (`/api/import`, `/api/export?format=gedcom`).
N'est plus la source de vérité runtime.

| Champ interne        | GEDCOM                                           |
|----------------------|--------------------------------------------------|
| `Person.firstName`   | `1 NAME Prénom /Nom/` (partie avant `/`)         |
| `Person.lastName`    | idem, partie entre `/`                           |
| `Person.sex`         | `1 SEX M\|F`                                     |
| `PersonEvent(BIRTH)` | `1 BIRT` + `2 DATE …` + `2 PLAC …`               |
| `PersonEvent(DEATH)` | `1 DEAT`                                         |
| `Union`              | Enregistrement `FAM` avec `HUSB`, `WIFE`, `CHIL` |

Limitations v1 : notes (`NOTE`), sources (`SOUR`), objets (`OBJE`) et citations ne sont pas encore mappés — prévu v2.

Migration one-shot : si `data/tree.ged` existe et aucun arbre YAML → conversion vers
`data/trees/system/demo/` avec remap d'IDs sémantiques (`I5` → `luc-dupont-1972`, etc.).

## GEDCOM X / GEFX (`.gefx`, `.xml`)

Successeur XML du GEDCOM. Adapter JAXB (v2) — la structure est reconnue à l'import mais pas encore parsée en profondeur.

## JSON interne (`.json`)

Sérialisation directe de l'agrégat `Genealogy` par Jackson. Utile pour :
- WAL (`wal/pending-*.json` par arbre)
- debug
- intégrations tierces

Structure (map ou tableau acceptés à l'import) :

```json
{
  "persons": [
    { "id": "jean-dupont-1920", "firstName": "Jean", "lastName": "Dupont", "sex": "M",
      "events": [{ "type": "BIRTH", "date": { "raw": "1920", "year": 1920 } }] }
  ],
  "unions": [
    { "id": "jean-marie", "spouseA": "jean-dupont-1920", "spouseB": "marie-martin-1922", "children": ["pierre-dupont-1945"] }
  ]
}
```

## Ajouter un nouveau format

Implémenter `FileFormatAdapter` et l'exposer comme `@Component` :

```java
@Component
public class MyFormatAdapter implements FileFormatAdapter {
    public String format() { return "myformat"; }
    public int importInto(Genealogy target, InputStream in) { ... }
    public void export(Genealogy source, OutputStream out) { ... }
}
```

Il sera automatiquement pris en compte par `/api/import` et `/api/export`.
