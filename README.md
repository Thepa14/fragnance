# Fragnance — les notes d'un parfum en réalité augmentée

Filmez un flacon de parfum avec votre téléphone : l'application le reconnaît et affiche
**en temps réel**, autour du flacon, des carrés pour chaque note olfactive.
**Plus une note est prononcée, plus son carré est grand** (et le chiffre dans le coin
donne son intensité de 1 à 10). Les carrés suivent le flacon quand vous bougez.

- **Notes de tête** au-dessus du flacon, **notes de cœur** sur les côtés, **notes de fond** en dessous.
- Le bouton ☰ ouvre la pyramide complète (tête / cœur / fond), façon fiche parfum.
- Le bouton 🖼 permet d'importer une photo au lieu de filmer.
- Le bouton 🔍 permet de chercher un parfum par son nom (gratuit, hors-ligne) : ses notes
  s'affichent alors autour du flacon filmé.

## Comment ça marche

| Étape | Technique |
|---|---|
| Caméra | `getUserMedia` (caméra arrière), plein écran |
| Localiser le flacon en direct | TensorFlow.js + COCO-SSD (classe « bottle ») **et** un suivi par motif maison (`js/tracker.js`) pour les flacons atypiques que COCO ne reconnaît pas |
| Déclenchement | scan automatique dès que le flacon (ou le téléphone) est stable, ou bouton **Scanner** |
| Identifier le parfum | **Avec clé API** : Claude (vision) reconnaît *n'importe quel* parfum, renvoie la pyramide olfactive, l'intensité de chaque note et la position du flacon. **Sans clé (gratuit)** : lecture de l'étiquette (Tesseract.js, plusieurs angles) puis recherche dans la base choisie à la main (`js/perfumes.js`, ~50 parfums célèbres) et dans la grande base (`data/perfumes-db.json`, ~70 000 parfums Fragrantica + Parfumo) |
| Affichage AR | carrés HTML positionnés autour du flacon (placement sans chevauchement), reliés par des pointillés |

Les intensités sont des estimations (présence de la note sur la peau), pas une donnée officielle des marques.

## Mode gratuit : la grande base de parfums

`data/perfumes-db.json` contient ~70 000 parfums (3 300 marques) avec leur pyramide
tête / cœur / fond, notes traduites en français (~98 % des occurrences).
Elle est générée par `tools/build_db.py` en fusionnant quatre sources, par ordre de priorité :

1. **Fragrantica avec intensités votées** — ~32 000 parfums
   ([aStyxxx/dataset_Fragrantica_perfumes](https://github.com/aStyxxx/dataset_Fragrantica_perfumes)) :
   la force de chaque note vient des votes Fragrantica, la taille des carrés est donc réelle ;
2. **Fragrantica, descriptions** — ~27 000 parfums de plus
   ([abdullah-makhokhar/fragrance-generator](https://github.com/abdullah-makhokhar/fragrance-generator)) ;
3. **Fragrantica, export Kaggle** ([copie utilisée](https://github.com/leev75/Fragrance-Analytics-Dashboard-)) ;
4. **Parfumo** — [TidyTuesday](https://github.com/rfordatascience/tidytuesday/tree/main/data/2024/2024-12-10)
   (~10 000 parfums de plus).

Un parfum présent dans plusieurs sources est pris dans la première. La fiche affichée indique sa source.

```bash
python3 tools/build_db.py                 # télécharge les quatre fichiers
python3 tools/build_db.py --votes perfumes_actual.csv --desc fra_perfumes.csv \
    --fragrantica fra_cleaned.csv --parfumo parfumo_data_clean.csv
```

Le script écarte les lignes corrompues de Parfumo (notes inventées), les déclinaisons
qui ne sont pas des parfums (après-rasage, gels douche…), nettoie les noms et traduit les notes
(`tools/note_fr.py`, y compris les fautes de frappe de l'export Fragrantica).

**Intensité des notes.** Pour la source 1, l'intensité vient des votes (force 0-100 ramenée de 2 à 10).
Les autres sources ne donnent que la liste des notes ; le script l'estime de 1 à 10 à partir de l'étage (tête / cœur / fond), du nombre de notes dans l'étage,
de la nature de la matière (un oud ou une vanille dominent plus qu'un muguet) et des accords
principaux du parfum (Fragrantica les classe du plus au moins marqué). C'est une approximation :
les intensités de la base choisie à la main (`js/perfumes.js`) et celles de Claude sont plus justes.

**Usage personnel uniquement.** Ces données sont extraites des sites Fragrantica et Parfumo ;
elles ne sont pas sous licence libre. Ne diffusez pas l'application publiquement avec cette base.

## Stabilité du scan

Un flacon est lu plusieurs fois : après la première reconnaissance, l'app fait encore deux lectures
tant que le flacon reste en vue. Le texte lu s'additionne d'une lecture à l'autre et chaque résultat
compte comme un vote ; le parfum affiché ne change que si un autre en obtient plus. L'OCR ne garde
que les mots lus avec une bonne confiance et essaie aussi l'image inversée (texte clair sur flacon foncé).

## Photos des notes

Chaque note est illustrée par la photo principale d'un article Wikipédia (`js/notes.js`, ~98 % des
notes de la base). Les photos sont téléchargées à la première utilisation puis gardées sur le
téléphone ; sans connexion, l'emoji reste affiché.

## Lancer l'application

La caméra d'un navigateur mobile n'est accessible qu'en **HTTPS** (ou `localhost`).

### Option 1 — GitHub Pages (recommandé)
1. Fusionnez cette branche dans `main`.
2. Dans GitHub : *Settings → Pages → Source : GitHub Actions*.
3. Le workflow `.github/workflows/pages.yml` publie le site ; ouvrez l'URL sur votre téléphone
   et « Ajouter à l'écran d'accueil » pour l'utiliser comme une app.

### Option 2 — en local
```bash
python3 -m http.server 8000
```
Puis ouvrez `http://localhost:8000` sur l'ordinateur (ou via un tunnel HTTPS pour le téléphone).

## Clé API Claude (pour reconnaître tous les parfums)

Créez une clé sur https://console.anthropic.com, puis collez-la dans ⚙︎ **Réglages**.
Elle est stockée uniquement dans le navigateur du téléphone et envoyée uniquement à
`api.anthropic.com`. Chaque scan est un appel à l'API (facturé à votre compte) ; le scan
automatique s'arrête après 3 échecs d'affilée pour éviter les appels inutiles.

Modèle utilisé : `claude-opus-5-5` (effort `low` pour la rapidité), sortie JSON structurée,
avec repli automatique côté serveur si une requête est refusée.

## Structure

```
index.html            interface
css/style.css         styles (AR + panneau pyramide)
js/app.js             caméra, boucle temps réel, placement des carrés, panneau
js/detector.js        COCO-SSD + suivi du flacon
js/tracker.js         suivi par corrélation de motif
js/identify.js        Claude (vision) + OCR de secours
js/perfumes.js        base locale hors-ligne
js/notes.js           visuel de chaque note : photo Wikipédia (emoji si hors-ligne) + couleur
js/bigdb.js           grande base : chargement, recherche par nom, lecture d'étiquette
data/perfumes-db.json grande base hors-ligne (générée)
tools/build_db.py     génération de la grande base
tools/note_fr.py      traduction des notes en français
sw.js, manifest       installation en tant qu'app (PWA)
```

Pour ajouter un parfum à la base locale, ajoutez une ligne `P(...)` dans `js/perfumes.js`
avec des mots-clés présents sur l'étiquette et les notes au format `'Note:intensité'`.
