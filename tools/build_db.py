#!/usr/bin/env python3
"""Construit data/perfumes-db.json, la grande base hors-ligne de l'application.

Source : jeu de données Parfumo publié par TidyTuesday (2024-12-10),
https://github.com/rfordatascience/tidytuesday/tree/main/data/2024/2024-12-10

Usage :
    python3 tools/build_db.py [chemin/vers/parfumo_data_clean.csv]
Sans argument, le CSV est téléchargé depuis GitHub.

Ce que fait le script :
  * garde les parfums qui ont une pyramide (tête / cœur / fond) ;
  * écarte les lignes corrompues du jeu de données (notes inventées : « Sneerlax », « Sock »…) ;
  * nettoie les noms (« Sauvage Dior 2015 Eau de Toilette » -> « Sauvage » + « EDT ») ;
  * traduit les notes en français (tools/note_fr.py) ;
  * estime l'intensité de chaque note de 1 à 10 (heuristique, voir estimate()) ;
  * exporte un JSON compact.
"""

import collections
import csv
import io
import json
import os
import re
import sys
import urllib.request

sys.path.insert(0, os.path.dirname(__file__))
from note_fr import translate  # noqa: E402

SRC_URL = ('https://raw.githubusercontent.com/rfordatascience/tidytuesday/main/'
           'data/2024/2024-12-10/parfumo_data_clean.csv')
OUT = os.path.join(os.path.dirname(__file__), '..', 'data', 'perfumes-db.json')

LAYERS = ('Top_Notes', 'Middle_Notes', 'Base_Notes')

# Notes inventées injectées dans le jeu de données (lignes à écarter entièrement).
JUNK_SEED = {
    'nausea', 'plonktar', 'sock', 'funk', 'putrescence', 'filth', 'quarklox', 'sneerlax', 'grebzor', 'nebulonix',
    'rancid oil', 'carrion', 'vorplaxa', 'grim', 'sour milk', 'sludge', 'rust', 'repulse', 'scum', 'contamination',
    'dankness', 'burnt electronics', 'finglebop', 'spoil', 'quintozar', 'disgust', 'putridity', 'pungidity', 'grunge',
    'manure', 'staleness', 'nastiness', 'stalebread', 'stench', 'gymwear', 'swamp', 'flibtix', 'rankness', 'sulfur',
    'drenzlor', 'aged pepper', 'zenthorium', 'blimfark', 'odor', 'flabtus', 'bilge', 'carcass', 'trungle', 'spoilage',
    'fermented almond', 'moplonk', 'infestation', 'rot', 'zarquon', 'sourmilk', 'gorptik', 'smog', 'chemical',
}

# Déclinaisons qui ne sont pas des parfums (après-rasage, gels douche…).
NON_PERFUME = re.compile(r'rasage|shave|shower|gel|lotion|deodorant|déodorant|soap|savon|cheveux|hair|'
                         r'body cream|crème|cream|balm|baume|candle|bougie', re.I)

CONC_SHORT = [
    (re.compile(r'extrait', re.I), 'Extrait'),
    (re.compile(r'eau de parfum', re.I), 'EDP'),
    (re.compile(r'eau de toilette', re.I), 'EDT'),
    (re.compile(r'eau de cologne|cologne', re.I), 'EDC'),
    (re.compile(r'^parfum$', re.I), 'Parfum'),
]

# ---------------------------------------------------------------- intensité
# Familles de notes (mots-clés anglais) et accords Parfumo correspondants.
FAMILY = [
    ({'Citrus', 'Fresh'}, 'bergamot lemon lime orange mandarin grapefruit yuzu citron citrus tangerine clementine '
                          'petitgrain kumquat pomelo neroli'),
    ({'Floral'}, 'rose jasmine iris orris violet tuberose ylang lily peony magnolia blossom freesia geranium gardenia '
                 'orchid heliotrope mimosa osmanthus carnation cyclamen hyacinth lotus narcissus lilac frangipani '
                 'floral flower tiaré tiare honeysuckle'),
    ({'Sweet', 'Gourmand', 'Creamy'}, 'vanilla tonka caramel praliné praline honey sugar chocolate cocoa coffee almond '
                                      'coconut milk cream marshmallow toffee candy hazelnut sweet gourmand rum cognac'),
    ({'Woody'}, 'cedar cedarwood sandalwood vetiver oud agarwood guaiac gaiac woods wood woody birch cypress cashmeran '
                'cashmere akigalawood pine fir cypriol papyrus teak'),
    ({'Spicy'}, 'pepper cinnamon cardamom clove nutmeg ginger saffron cumin anise aniseed pimento spice spices spicy '
                'caraway chili'),
    ({'Aquatic', 'Fresh'}, 'marine aquatic sea salt water ozone ozonic calone mint peppermint spearmint cucumber'),
    ({'Green'}, 'galbanum grass leaf leaves green tea basil mate maté bamboo ivy fern'),
    ({'Fruity'}, 'apple pear peach raspberry blackcurrant cassis plum cherry pineapple berries berry lychee fruit '
                 'fruity fruits strawberry mango melon apricot fig passion rhubarb pomegranate'),
    ({'Powdery'}, 'iris orris violet heliotrope powder powdery rice aldehydes'),
    ({'Resinous', 'Oriental'}, 'amber labdanum benzoin incense frankincense olibanum myrrh opoponax styrax resin balsam '
                               'elemi'),
    ({'Smoky'}, 'smoke smoky incense tar tobacco birch'),
    ({'Leathery'}, 'leather suede'),
    ({'Animal'}, 'civet castoreum animalic musk'),
    ({'Earthy', 'Chypre'}, 'patchouli vetiver oakmoss moss'),
    ({'Synthetic'}, 'ambroxan ambrox aldehydes musk iso cashmeran hedione'),
]
FAMILY = [(acc, set(words.split())) for acc, words in FAMILY]

STRONG = {  # matières qui dominent souvent le sillage
    'oud': 2, 'agarwood': 2, 'patchouli': 2, 'vanilla': 2, 'tonka': 2, 'amber': 1, 'ambroxan': 2, 'ambrox': 2,
    'leather': 2, 'tobacco': 2, 'incense': 2, 'frankincense': 2, 'cinnamon': 1, 'clove': 1, 'tuberose': 2,
    'coffee': 2, 'caramel': 2, 'praliné': 2, 'praline': 2, 'saffron': 1, 'honey': 1, 'labdanum': 1, 'benzoin': 1,
    'myrrh': 1, 'smoke': 2, 'rum': 1, 'cocoa': 1, 'chocolate': 1, 'coconut': 1, 'cherry': 1, 'lavender': 1,
    'jasmine': 1, 'rose': 1, 'iris': 1, 'orris': 1, 'musk': 1, 'sandalwood': 1, 'vetiver': 1, 'aldehydes': 1,
    'ambergris': 1, 'birch': 1, 'cardamom': 1, 'pepper': 0, 'bergamot': 1, 'gardenia': 1,
}
LIGHT = {'lily': -1, 'valley': -1, 'freesia': -1, 'tea': -1, 'cucumber': -1, 'notes': -1, 'cyclamen': -1,
         'water': -1, 'lotus': -1, 'hedione': -1, 'blossoms': -1, 'ozone': -1}
CITRUS = {'bergamot', 'lemon', 'lime', 'orange', 'mandarin', 'grapefruit', 'yuzu', 'citrus', 'tangerine'}


def words_of(note):
    return set(re.findall(r'[a-zéèàç]+', note.lower()))


def estimate(note, layer, n_in_layer, position, alpha_sorted, accords):
    """Intensité 1-10 d'une note : étage, nombre de notes, nature de la matière, accords dominants."""
    w = words_of(note)
    score = {'Top_Notes': 3.5, 'Middle_Notes': 4, 'Base_Notes': 4.5}[layer]
    score += {1: 3, 2: 2, 3: 1, 4: 0.5}.get(n_in_layer, -0.5 if n_in_layer <= 6 else -1.5)
    score += max([STRONG.get(x, 0) for x in w] + [0])
    score += min([LIGHT.get(x, 0) for x in w] + [0])
    if layer != 'Top_Notes' and w & CITRUS:
        score -= 1  # les agrumes s'évaporent vite
    # Accords principaux Parfumo, du plus au moins marqué.
    for acc_set, keys in FAMILY:
        if w & keys:
            ranks = [i for i, a in enumerate(accords) if a in acc_set]
            if ranks:
                score += {0: 2, 1: 1.5, 2: 1}.get(min(ranks), 0.5)
                break
    # Quand la liste n'est pas alphabétique, l'ordre suit souvent l'importance.
    if not alpha_sorted and n_in_layer > 2:
        score += 1 if position == 0 else (0.5 if position == 1 else 0)
    return score  # brut : normalisé par parfum dans main()


# ------------------------------------------------------------------- nettoyage
def split_list(v):
    if not v or v == 'NA':
        return []
    return [x.strip() for x in v.split(',') if x.strip()]


def clean_brand(b):
    return b.split(' / ')[0].strip()


def clean_name(name, brand, conc):
    n = name.strip()
    if conc and conc != 'NA' and n.lower().endswith(' ' + conc.lower()):
        n = n[: -len(conc) - 1].strip()
    n = re.sub(r'\s+(19|20)\d{2}$', '', n).strip()
    for b in {brand, brand.split(' / ')[0]}:
        if b and n.lower().endswith(' ' + b.lower()):
            n = n[: -len(b) - 1].strip()
    return n or name.strip()


def short_conc(conc):
    if not conc or conc == 'NA':
        return ''
    for rx, s in CONC_SHORT:
        if rx.search(conc):
            return s
    return ''


def main():
    if len(sys.argv) > 1:
        text = open(sys.argv[1], encoding='utf-8').read()
    else:
        print('Téléchargement', SRC_URL)
        text = urllib.request.urlopen(SRC_URL, timeout=120).read().decode('utf-8')
    rows = list(csv.DictReader(io.StringIO(text)))

    def raw_notes(r):
        return {x.lower() for k in LAYERS for x in split_list(r[k])}

    # Détection des notes inventées : celles qui n'apparaissent presque que dans les lignes corrompues.
    all_counts = collections.Counter(n for r in rows for n in raw_notes(r))
    junk = set(JUNK_SEED)
    for _ in range(4):
        bad = [r for r in rows if raw_notes(r) & junk]
        bad_counts = collections.Counter(n for r in bad for n in raw_notes(r))
        junk |= {n for n, v in bad_counts.items() if all_counts[n] >= 5 and v / all_counts[n] >= 0.9}

    stats = collections.Counter()
    best = {}
    for r in rows:
        layers = {k: split_list(r[k]) for k in LAYERS}
        total = sum(len(v) for v in layers.values())
        if total < 2:
            stats['sans pyramide'] += 1
            continue
        if raw_notes(r) & junk:
            stats['lignes corrompues'] += 1
            continue
        conc = r['Concentration']
        if NON_PERFUME.search(conc or '') or NON_PERFUME.search(r['Name']):
            stats['pas un parfum'] += 1
            continue
        brand = clean_brand(r['Brand'])
        raw_name = r['Name']
        # Les noms qui commencent par un nombre ont été coupés : « 1 » | « Million ».
        if r['Number'] not in ('', 'NA'):
            raw_name = f"{r['Number']} {raw_name}"
        name = clean_name(raw_name, r['Brand'], conc)
        accords = split_list(r['Main_Accords'])
        pop = int(r['Rating_Count']) if r['Rating_Count'] not in ('', 'NA') else 0

        raw = []
        for k in LAYERS:
            lst = layers[k]
            alpha = [x.lower() for x in lst] == sorted(x.lower() for x in lst)
            raw.append([(translate(note), estimate(note, k, len(lst), i, alpha, accords)) for i, note in enumerate(lst)])
        # La note la plus marquée du parfum vaut au moins 8 ; les autres suivent.
        top_score = max(v for layer in raw for _, v in layer)
        shift = max(0, 8 - top_score)
        out_layers = []
        for layer in raw:
            seen = {}
            for fr, v in layer:
                inten = max(1, min(10, round(v + shift)))
                if fr not in seen or seen[fr] < inten:
                    seen[fr] = inten
            out_layers.append(sorted(seen.items(), key=lambda x: -x[1]))

        key = (brand.lower(), name.lower(), json.dumps(out_layers, ensure_ascii=False))
        if key not in best or best[key]['pop'] < pop:
            best[key] = {'brand': brand, 'name': name, 'conc': short_conc(conc), 'pop': pop, 'layers': out_layers}

    perfumes = sorted(best.values(), key=lambda p: (-p['pop'], p['brand'], p['name']))
    brands = sorted({p['brand'] for p in perfumes})
    note_counts = collections.Counter(n for p in perfumes for layer in p['layers'] for n, _ in layer)
    notes = [n for n, _ in note_counts.most_common()]  # les plus fréquentes ont les plus petits index
    bidx = {b: i for i, b in enumerate(brands)}
    nidx = {n: i for i, n in enumerate(notes)}

    def enc_layer(layer):
        # « index en base 36 » + « . » + « intensité-1 (0-9) », séparés par des virgules.
        return ','.join(f'{base36(nidx[n])}.{i - 1}' for n, i in layer)

    data = {
        'v': 1,
        'source': 'Parfumo via TidyTuesday 2024-12-10 (github.com/rfordatascience/tidytuesday)',
        'brands': brands,
        'notes': notes,
        # [marque, nom, concentration, popularité, tête, cœur, fond]
        'p': [[bidx[p['brand']], p['name'], p['conc'], p['pop']] + [enc_layer(lay) for lay in p['layers']]
              for p in perfumes],
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))

    print(f'{len(perfumes)} parfums, {len(brands)} marques, {len(notes)} notes -> {os.path.relpath(OUT)} '
          f'({os.path.getsize(OUT) / 1e6:.1f} Mo)')
    print('Écartés :', dict(stats), '| notes inventées détectées :', len(junk))


def base36(n):
    s = ''
    while True:
        n, r = divmod(n, 36)
        s = '0123456789abcdefghijklmnopqrstuvwxyz'[r] + s
        if n == 0:
            return s


if __name__ == '__main__':
    main()
