# Fragnance — les notes d'un parfum en réalité augmentée

Filmez un flacon de parfum avec votre téléphone : l'application le reconnaît et affiche
**en temps réel**, autour du flacon, des carrés pour chaque note olfactive.
**Plus une note est prononcée, plus son carré est grand** (et le chiffre dans le coin
donne son intensité de 1 à 10). Les carrés suivent le flacon quand vous bougez.

- **Notes de tête** au-dessus du flacon, **notes de cœur** sur les côtés, **notes de fond** en dessous.
- Le bouton ☰ ouvre la pyramide complète (tête / cœur / fond), façon fiche parfum.
- Le bouton 🖼 permet d'importer une photo au lieu de filmer.

## Comment ça marche

| Étape | Technique |
|---|---|
| Caméra | `getUserMedia` (caméra arrière), plein écran |
| Localiser le flacon en direct | TensorFlow.js + COCO-SSD (classe « bottle ») **et** un suivi par motif maison (`js/tracker.js`) pour les flacons atypiques que COCO ne reconnaît pas |
| Déclenchement | scan automatique dès que le flacon (ou le téléphone) est stable, ou bouton **Scanner** |
| Identifier le parfum | **Avec clé API** : Claude (vision) reconnaît *n'importe quel* parfum, renvoie la pyramide olfactive, l'intensité de chaque note et la position du flacon. **Sans clé** : lecture de l'étiquette (Tesseract.js, plusieurs angles) puis recherche dans la base locale (`js/perfumes.js`, ~50 parfums connus) |
| Affichage AR | carrés HTML positionnés autour du flacon (placement sans chevauchement), reliés par des pointillés |

Les intensités sont des estimations (présence de la note sur la peau), pas une donnée officielle des marques.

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
js/notes.js           visuel (emoji + couleur) de chaque note
sw.js, manifest       installation en tant qu'app (PWA)
```

Pour ajouter un parfum à la base locale, ajoutez une ligne `P(...)` dans `js/perfumes.js`
avec des mots-clés présents sur l'étiquette et les notes au format `'Note:intensité'`.
