#!/usr/bin/env python3
"""Construit data/perfumes-db.json, la grande base hors-ligne de l'application.

Deux sources, fusionnées :
  1. Fragrantica — export Kaggle « Fragrantica.com Fragrance Dataset » (fra_cleaned.csv, ~24 000 parfums,
     avec les 5 accords principaux classés par force) ;
  2. Parfumo — jeu de données publié par TidyTuesday (2024-12-10, ~59 000 fiches dont ~31 000 avec pyramide).
Un parfum présent dans les deux sources est pris chez Fragrantica.

Usage :
    python3 tools/build_db.py [--fragrantica fra_cleaned.csv] [--parfumo parfumo_data_clean.csv]
Sans chemin, les fichiers sont téléchargés depuis GitHub.

Ce que fait le script :
  * garde les parfums qui ont une pyramide (tête / cœur / fond) ;
  * écarte les lignes corrompues de Parfumo (notes inventées : « Sneerlax », « Sock »…) ;
  * écarte les déclinaisons qui ne sont pas des parfums (après-rasage, gels douche, brumes cheveux…) ;
  * nettoie les noms (« Sauvage Dior 2015 Eau de Toilette » -> « Sauvage » + « EDT ») ;
  * traduit les notes en français (tools/note_fr.py) ;
  * estime l'intensité de chaque note de 1 à 10 (heuristique, voir estimate()) ;
  * exporte un JSON compact.
"""

import argparse
import collections
import csv
import io
import json
import os
import re
import sys
import unicodedata
import urllib.request

sys.path.insert(0, os.path.dirname(__file__))
from note_fr import translate  # noqa: E402

FRAGRANTICA_URL = ('https://raw.githubusercontent.com/leev75/Fragrance-Analytics-Dashboard-/main/fra_cleaned.csv')
PARFUMO_URL = ('https://raw.githubusercontent.com/rfordatascience/tidytuesday/main/'
               'data/2024/2024-12-10/parfumo_data_clean.csv')
OUT = os.path.join(os.path.dirname(__file__), '..', 'data', 'perfumes-db.json')

# Notes inventées injectées dans le jeu Parfumo (lignes à écarter entièrement).
JUNK_SEED = {
    'nausea', 'plonktar', 'sock', 'funk', 'putrescence', 'filth', 'quarklox', 'sneerlax', 'grebzor', 'nebulonix',
    'rancid oil', 'carrion', 'vorplaxa', 'grim', 'sour milk', 'sludge', 'rust', 'repulse', 'scum', 'contamination',
    'dankness', 'burnt electronics', 'finglebop', 'spoil', 'quintozar', 'disgust', 'putridity', 'pungidity', 'grunge',
    'manure', 'staleness', 'nastiness', 'stalebread', 'stench', 'gymwear', 'swamp', 'flibtix', 'rankness', 'sulfur',
    'drenzlor', 'aged pepper', 'zenthorium', 'blimfark', 'odor', 'flabtus', 'bilge', 'carcass', 'trungle', 'spoilage',
    'fermented almond', 'moplonk', 'infestation', 'rot', 'zarquon', 'sourmilk', 'gorptik', 'smog', 'chemical',
    'zarbot', 'stink', 'burnt toast', 'glomtak', 'clorpt', 'mothball', 'spoiled meat', 'vorptal', 'spoiled spice',
    'rotting flower', 'pollution', 'must', 'decay', 'melting plastic', 'vorblex', 'sewer', 'fish', 'vexlim',
    'moldy wallpaper', 'rancidness', 'malodor', 'grease', 'glimzorith', 'rotten egg', 'noxiousness', 'damp',
    'harshness', 'mold', 'orcanox', 'sewage', 'mud', 'acridity', 'xylophazq', 'snorplax', 'grimtak', 'acid',
    'foulness', 'decomposing leaf', 'cabbage', 'mildew', 'pungency', 'bregnotrix', 'zorplox', 'rotten onion',
}

# Déclinaisons qui ne sont pas des parfums.
NON_PERFUME = re.compile(r'rasage|shave|shower|\bgel\b|lotion|deodorant|déodorant|\bsoap\b|savon|cheveux|hair|'
                         r'body cream|crème|\bcream\b|\bbalm\b|baume|candle|bougie', re.I)

CONC_SHORT = [
    (re.compile(r'extrait', re.I), 'Extrait'),
    (re.compile(r'eau de parfum', re.I), 'EDP'),
    (re.compile(r'eau de toilette', re.I), 'EDT'),
    (re.compile(r'eau de cologne|cologne', re.I), 'EDC'),
    (re.compile(r'^parfum$', re.I), 'Parfum'),
]

# ---------------------------------------------------------------- intensité
# Accords (Fragrantica et Parfumo, en minuscules) -> mots des notes qui les portent.
_FAM = {
    'citrus': 'bergamot lemon lime orange mandarin grapefruit yuzu citron citrus citruses tangerine clementine '
              'petitgrain kumquat pomelo neroli',
    'floral': 'rose jasmine iris orris violet tuberose ylang lily peony magnolia blossom freesia geranium gardenia '
              'orchid heliotrope mimosa osmanthus carnation cyclamen hyacinth lotus narcissus lilac frangipani '
              'floral flower flowers tiaré tiare honeysuckle',
    'white floral': 'jasmine tuberose gardenia orange blossom neroli lily magnolia frangipani tiare tiaré',
    'yellow floral': 'ylang mimosa osmanthus champaca narcissus jonquil frangipani',
    'sweet': 'vanilla tonka caramel praline praliné honey sugar chocolate cocoa cacao coffee almond coconut milk '
             'cream marshmallow toffee candy hazelnut sweet gourmand rum cognac benzoin',
    'woody': 'cedar cedarwood sandalwood vetiver oud agarwood guaiac gaiac woods wood woody birch cypress cashmeran '
             'cashmere akigalawood pine fir cypriol papyrus teak amberwood',
    'spicy': 'pepper cinnamon cardamom clove cloves nutmeg ginger saffron cumin anise aniseed pimento spice spices spicy',
    'warm spicy': 'cinnamon clove cloves nutmeg saffron cumin pimento allspice cardamom',
    'fresh spicy': 'pepper pink ginger cardamom elemi juniper',
    'soft spicy': 'pepper pink cinnamon nutmeg saffron',
    'aromatic': 'lavender rosemary sage basil mint thyme artemisia tarragon geranium',
    'fresh': 'marine aquatic sea water ozone ozonic calone mint cucumber bergamot lemon',
    'aquatic': 'marine aquatic sea water calone seaweed', 'marine': 'marine sea salt seaweed water',
    'ozonic': 'ozone ozonic air water',
    'green': 'galbanum grass leaf leaves green tea basil mate maté bamboo ivy fern',
    'fruity': 'apple pear peach raspberry blackcurrant black currant cassis plum cherry pineapple berries berry '
              'lychee fruit fruity fruits strawberry mango melon apricot fig passion rhubarb pomegranate',
    'tropical': 'pineapple mango coconut passionfruit passion papaya guava banana',
    'powdery': 'iris orris violet heliotrope powder powdery rice aldehydes',
    'amber': 'amber labdanum benzoin ambergris ambroxan amberwood', 'resinous': 'amber labdanum benzoin incense '
             'frankincense olibanum myrrh opoponax styrax resin balsam elemi',
    'oriental': 'amber labdanum benzoin incense vanilla', 'balsamic': 'balsam benzoin tolu peru labdanum styrax',
    'smoky': 'smoke smoky incense tar tobacco birch', 'leather': 'leather suede', 'leathery': 'leather suede',
    'animalic': 'civet castoreum animalic musk hyrax', 'animal': 'civet castoreum animalic musk',
    'musky': 'musk ambrette', 'earthy': 'patchouli vetiver moss oakmoss earth', 'mossy': 'oakmoss moss',
    'chypre': 'oakmoss patchouli bergamot', 'fougère': 'lavender coumarin tonka geranium oakmoss',
    'synthetic': 'ambroxan ambrox aldehydes musk iso cashmeran hedione', 'aldehydic': 'aldehydes',
    'creamy': 'sandalwood coconut milk tonka cream', 'lactonic': 'milk cream coconut peach',
    'gourmand': 'vanilla tonka caramel praline praliné chocolate cocoa coffee almond honey',
    'herbal': 'basil sage thyme rosemary herbs mint', 'nutty': 'almond hazelnut pistachio walnut',
    'conifer': 'pine fir cypress juniper', 'soapy': 'aldehydes musk',
}
ACCORDS = {acc: set(words.split()) | set(acc.split()) for acc, words in _FAM.items()}
ACCORD_RANK_BONUS = {0: 2.5, 1: 2, 2: 1.5, 3: 1, 4: 0.5}

STRONG = {  # matières qui dominent souvent le sillage
    'oud': 2, 'agarwood': 2, 'patchouli': 2, 'vanilla': 2, 'tonka': 2, 'amber': 1, 'ambroxan': 2, 'ambrox': 2,
    'leather': 2, 'tobacco': 2, 'incense': 2, 'frankincense': 2, 'cinnamon': 1, 'clove': 1, 'tuberose': 2,
    'coffee': 2, 'caramel': 2, 'praliné': 2, 'praline': 2, 'saffron': 1, 'honey': 1, 'labdanum': 1, 'benzoin': 1,
    'myrrh': 1, 'smoke': 2, 'rum': 1, 'cocoa': 1, 'cacao': 1, 'chocolate': 1, 'coconut': 1, 'cherry': 1,
    'lavender': 1, 'jasmine': 1, 'rose': 1, 'iris': 1, 'orris': 1, 'musk': 1, 'sandalwood': 1, 'vetiver': 1,
    'aldehydes': 1, 'ambergris': 1, 'birch': 1, 'cardamom': 1, 'bergamot': 1, 'gardenia': 1,
}
LIGHT = {'lily': -1, 'valley': -1, 'freesia': -1, 'tea': -1, 'cucumber': -1, 'notes': -1, 'cyclamen': -1,
         'water': -1, 'lotus': -1, 'hedione': -1, 'blossoms': -1, 'ozone': -1}
CITRUS = {'bergamot', 'lemon', 'lime', 'orange', 'mandarin', 'grapefruit', 'yuzu', 'citrus', 'citruses', 'tangerine'}
LAYER_BASE = (3.5, 4, 4.5)  # tête, cœur, fond


def words_of(note):
    return set(re.findall(r'[a-zéèàçï]+', note.lower()))


def estimate(note, layer, n_in_layer, position, ordered, accords):
    """Score brut d'une note : étage, nombre de notes, nature de la matière, accords dominants."""
    w = words_of(note)
    score = LAYER_BASE[layer]
    score += {1: 3, 2: 2, 3: 1, 4: 0.5}.get(n_in_layer, -0.5 if n_in_layer <= 6 else -1.5)
    score += max([STRONG.get(x, 0) for x in w] + [0])
    score += min([LIGHT.get(x, 0) for x in w] + [0])
    if layer != 0 and w & CITRUS:
        score -= 1  # les agrumes s'évaporent vite
    # Accords principaux, du plus au moins marqué : le meilleur rang qui concerne cette note.
    ranks = [i for i, a in enumerate(accords) if a in ACCORDS and w & ACCORDS[a]]
    if ranks:
        score += ACCORD_RANK_BONUS.get(min(ranks), 0.5)
    # Quand la liste n'est pas alphabétique, l'ordre suit souvent l'importance.
    if ordered and n_in_layer > 2:
        score += 1 if position == 0 else (0.5 if position == 1 else 0)
    return score


def to_layers(entry):
    """Notes anglaises -> [[(note fr, intensité 1-10), ...] x 3], normalisées par parfum."""
    raw = []
    for li, lst in enumerate(entry['layers']):
        alpha = [x.lower() for x in lst] == sorted(x.lower() for x in lst)
        raw.append([(translate(n), estimate(n, li, len(lst), i, not alpha, entry['accords']))
                    for i, n in enumerate(lst)])
    top_score = max(v for layer in raw for _, v in layer)
    shift = max(0, 8 - top_score)  # la note la plus marquée vaut au moins 8
    out = []
    for layer in raw:
        seen = {}
        for fr, v in layer:
            inten = max(1, min(10, round(v + shift)))
            if fr not in seen or seen[fr] < inten:
                seen[fr] = inten
        out.append(sorted(seen.items(), key=lambda x: -x[1]))
    return out


# ------------------------------------------------------------------- outils
def split_list(v):
    if not v or v in ('NA', 'unknown'):
        return []
    return [x.strip() for x in v.split(',') if x.strip() and x.strip() != 'unknown']


def norm(s):
    s = unicodedata.normalize('NFD', s.lower())
    return ''.join(c for c in s if unicodedata.category(c) != 'Mn')



def short_conc(conc):
    if not conc or conc == 'NA':
        return ''
    for rx, s in CONC_SHORT:
        if rx.search(conc):
            return s
    return ''


def fetch(path, url):
    if path:
        return open(path, 'rb').read()
    print('Téléchargement', url)
    return urllib.request.urlopen(url, timeout=120).read()


# ------------------------------------------------------------------ Parfumo
def load_parfumo(data, stats):
    rows = list(csv.DictReader(io.StringIO(data.decode('utf-8'))))
    cols = ('Top_Notes', 'Middle_Notes', 'Base_Notes')

    def raw_notes(r):
        return {x.lower() for k in cols for x in split_list(r[k])}

    # Notes inventées : celles qui n'apparaissent presque que dans les lignes corrompues.
    all_counts = collections.Counter(n for r in rows for n in raw_notes(r))
    junk = set(JUNK_SEED)
    for _ in range(8):
        bad = [r for r in rows if raw_notes(r) & junk]
        bad_counts = collections.Counter(n for r in bad for n in raw_notes(r))
        junk |= {n for n, v in bad_counts.items() if all_counts[n] >= 5 and v / all_counts[n] >= 0.8}

    out = []
    for r in rows:
        layers = [split_list(r[k]) for k in cols]
        if sum(map(len, layers)) < 2:
            stats['Parfumo sans pyramide'] += 1
            continue
        if raw_notes(r) & junk:
            stats['Parfumo lignes corrompues'] += 1
            continue
        conc = r['Concentration']
        if NON_PERFUME.search(conc or '') or NON_PERFUME.search(r['Name']):
            stats['pas un parfum'] += 1
            continue
        brand = r['Brand'].split(' / ')[0].strip()
        name = r['Name']
        if r['Number'] not in ('', 'NA'):  # « 1 » | « Million »
            name = f"{r['Number']} {name}"
        name = clean_parfumo_name(name, r['Brand'], conc)
        out.append({
            'src': 'p', 'brand': brand, 'name': name, 'conc': short_conc(conc),
            'pop': int(r['Rating_Count']) if r['Rating_Count'] not in ('', 'NA') else 0,
            'layers': layers, 'accords': [a.lower() for a in split_list(r['Main_Accords'])],
        })
    return out


def clean_parfumo_name(name, brand, conc):
    n = name.strip()
    if conc and conc != 'NA' and n.lower().endswith(' ' + conc.lower()):
        n = n[: -len(conc) - 1].strip()
    n = re.sub(r'\s+(19|20)\d{2}$', '', n).strip()
    for b in {brand, brand.split(' / ')[0]}:
        if b and n.lower().endswith(' ' + b.lower()):
            n = n[: -len(b) - 1].strip()
    n = n.rstrip(' ,-')
    return n or name.strip()


# -------------------------------------------------------------- Fragrantica
SMALL = set('de du des la le les et of the and pour for en a au aux by di del da van von y'.split())
CONC_SLUG = [('extrait-de-parfum', 'Extrait'), ('eau-de-parfum', 'EDP'), ('eau-de-toilette', 'EDT'),
             ('eau-de-cologne', 'EDC'), ('parfum', 'Parfum'), ('extrait', 'Extrait'), ('cologne', 'EDC')]


def pretty_slug(slug):
    """« l-interdit » -> « L'Interdit », « chanel-no-5 » -> « Chanel N°5 », « eau-d-issey » -> « Eau d'Issey »."""
    parts = [p for p in slug.split('-') if p]
    words = []
    i = 0
    while i < len(parts):
        p = parts[i]
        if p in ('l', 'd', 'j', 'qu', 's') and i + 1 < len(parts):
            nxt = parts[i + 1]
            head = p if words else p.capitalize()
            words.append(f"{head}'{nxt.capitalize()}")
            i += 2
            continue
        if p in ('no', 'n') and i + 1 < len(parts) and parts[i + 1].isdigit():
            words.append(f'N°{parts[i + 1]}')
            i += 2
            continue
        if re.fullmatch(r'n0?\d+', p):
            words.append('N°' + p.lstrip('n').lstrip('0'))
        elif p in SMALL and words:
            words.append(p)
        else:
            words.append(p.capitalize())
        i += 1
    return ' '.join(words)


def load_fragrantica(data, brand_names, stats):
    text = data.decode('cp1252', errors='replace')
    rows = list(csv.DictReader(io.StringIO(text), delimiter=';'))
    out = []
    for r in rows:
        layers = [split_list(r[k]) for k in ('Top', 'Middle', 'Base')]
        if sum(map(len, layers)) < 2:
            stats['Fragrantica sans pyramide'] += 1
            continue
        slug = r['Perfume']
        if NON_PERFUME.search(slug.replace('-', ' ')):
            stats['pas un parfum'] += 1
            continue
        brand_slug = r['Brand']
        # Le nom commence souvent par la marque : « chanel-no-5-eau-de-parfum ».
        if slug.startswith(brand_slug + '-'):
            slug = slug[len(brand_slug) + 1:]
        conc = ''
        for suffix, short in CONC_SLUG:
            rest = slug[: -len(suffix) - 1]
            if slug.endswith('-' + suffix) and rest and rest not in ('eau', 'l-eau') and not re.search(r'-(de|d|du)$|^(de|d)$', rest):
                slug, conc = slug[: -len(suffix) - 1], short
                break
        compact = re.sub(r'[^a-z0-9]', '', norm(brand_slug))
        brand = (brand_names.get(compact) or brand_names.get(re.sub(r'(london|paris|newyork|milano)$', '', compact))
                 or pretty_slug(brand_slug))
        try:
            pop = int(r['Rating Count'])
        except ValueError:
            pop = 0
        out.append({
            'src': 'f', 'brand': brand, 'name': pretty_slug(slug), 'conc': conc, 'pop': pop,
            'layers': [[n.replace('lily-of-the-valley', 'lily of the valley') for n in lst] for lst in layers],
            'accords': [r[f'mainaccord{i}'].strip().lower() for i in range(1, 6) if r[f'mainaccord{i}'].strip()],
        })
    return out


# --------------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--fragrantica')
    ap.add_argument('--parfumo')
    args = ap.parse_args()

    stats = collections.Counter()
    parfumo = load_parfumo(fetch(args.parfumo, PARFUMO_URL), stats)
    # Noms de marques avec accents et majuscules (« lancome » -> « Lancôme »).
    brand_names = {}
    for e in parfumo:
        brand_names.setdefault(re.sub(r'[^a-z0-9]', '', norm(e['brand'])), e['brand'])
    fragrantica = load_fragrantica(fetch(args.fragrantica, FRAGRANTICA_URL), brand_names, stats)

    # Même parfum des deux côtés : on garde la fiche Fragrantica, avec le nom Parfumo (accents, apostrophes).
    def exact(e):
        return re.sub(r'[^a-z0-9]', '', norm(e['brand'])), re.sub(r'[^a-z0-9]', '', norm(e['name']))

    def same(e):  # « Eau Sauvage Parfum » (Parfumo) = « Eau Sauvage » + Parfum (Fragrantica)
        b, name = exact(e)
        return b, re.sub(r'(eaudeparfum|eaudetoilette|eaudecologne|parfum|cologne|extrait|intense)$', '', name) or name

    parfumo_names = {}
    for e in parfumo:
        parfumo_names.setdefault(exact(e), e['name'])
    frag_keys = set()
    for e in fragrantica:
        e['name'] = parfumo_names.get(exact(e), e['name'])
        frag_keys.add(same(e))

    merged = list(fragrantica)
    for e in parfumo:
        if same(e) in frag_keys:
            stats['Parfumo déjà dans Fragrantica'] += 1
            continue
        merged.append(e)

    best = {}
    for e in merged:
        layers = to_layers(e)
        key = (e['brand'].lower(), e['name'].lower(), e['conc'], json.dumps(layers, ensure_ascii=False))
        if key not in best or best[key]['pop'] < e['pop']:
            best[key] = {**e, 'out': layers}

    perfumes = sorted(best.values(), key=lambda p: (-p['pop'], p['brand'], p['name']))
    brands = sorted({p['brand'] for p in perfumes})
    note_counts = collections.Counter(n for p in perfumes for layer in p['out'] for n, _ in layer)
    notes = [n for n, _ in note_counts.most_common()]  # les plus fréquentes ont les plus petits index
    bidx = {b: i for i, b in enumerate(brands)}
    nidx = {n: i for i, n in enumerate(notes)}

    def enc_layer(layer):
        # « index en base 36 » + « . » + « intensité-1 (0-9) », séparés par des virgules.
        return ','.join(f'{base36(nidx[n])}.{i - 1}' for n, i in layer)

    data = {
        'v': 2,
        'sources': {'f': 'Fragrantica (export Kaggle « Fragrantica.com Fragrance Dataset »)',
                    'p': 'Parfumo (TidyTuesday 2024-12-10)'},
        'brands': brands,
        'notes': notes,
        # [marque, nom, concentration, popularité, tête, cœur, fond, source]
        'p': [[bidx[p['brand']], p['name'], p['conc'], p['pop']] + [enc_layer(lay) for lay in p['out']] + [p['src']]
              for p in perfumes],
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))

    by_src = collections.Counter(p['src'] for p in perfumes)
    print(f"{len(perfumes)} parfums (Fragrantica {by_src['f']}, Parfumo {by_src['p']}), {len(brands)} marques, "
          f"{len(notes)} notes -> {os.path.relpath(OUT)} ({os.path.getsize(OUT) / 1e6:.1f} Mo)")
    print('Écartés :', dict(stats))


def base36(n):
    s = ''
    while True:
        n, r = divmod(n, 36)
        s = '0123456789abcdefghijklmnopqrstuvwxyz'[r] + s
        if n == 0:
            return s


if __name__ == '__main__':
    main()
