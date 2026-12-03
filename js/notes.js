// Visuel de chaque note olfactive : emoji + couleur d'ambiance.
// Les clés sont des fragments normalisés (sans accents, minuscules) ; la première
// clé contenue dans le nom de la note gagne, donc les plus spécifiques sont en premier.

const N = [
  // Fleurs d'arbres fruitiers : à tester avant le fruit lui-même.
  ['fleur d\'oranger', '🌸', '#f8ead0'], ['orange blossom', '🌸', '#f8ead0'], ['fleur de cerisier', '🌸', '#f6c6d6'],
  ['fleur de pommier', '🌸', '#f6d6dc'], ['fleur de pecher', '🌸', '#f8cdbf'], ['fleur d\'amandier', '🌸', '#f6e2e2'],
  ['fleur de citronnier', '🌼', '#f7f0c0'], ['fleur de tabac', '🌼', '#d9b77a'], ['fleur de vanille', '🌼', '#f3e3b8'],
  ['fleur de tilleul', '🌼', '#e9eeb0'], ['fleur de poirier', '🌸', '#f2ecd8'],
  // Agrumes
  ['bergamot', '🍋', '#d6e36a'], ['citron vert', '🍋‍🟩', '#9ccf4a'], ['lime', '🍋‍🟩', '#9ccf4a'],
  ['citron', '🍋', '#f3e04f'], ['lemon', '🍋', '#f3e04f'], ['pamplemousse', '🍊', '#f4907a'],
  ['grapefruit', '🍊', '#f4907a'], ['mandarine', '🍊', '#f6a23c'], ['mandarin', '🍊', '#f6a23c'],
  ['orange', '🍊', '#f6a23c'], ['neroli', '🌼', '#f7e7a8'], ['yuzu', '🍋', '#e9d84a'], ['agrume', '🍋', '#f3e04f'],
  ['citrus', '🍋', '#f3e04f'], ['petitgrain', '🌿', '#a9c76a'],
  // Fruits
  ['framboise', '🍓', '#e2486a'], ['raspberry', '🍓', '#e2486a'], ['fraise', '🍓', '#e8475a'],
  ['cassis', '🫐', '#5a3a6e'], ['blackcurrant', '🫐', '#5a3a6e'], ['mure', '🫐', '#4b2f58'], ['myrtille', '🫐', '#4a5aa8'],
  ['cerise', '🍒', '#c4253a'], ['cherry', '🍒', '#c4253a'], ['poire', '🍐', '#c9d667'], ['pear', '🍐', '#c9d667'],
  ['pomme', '🍏', '#8fcf5a'], ['apple', '🍏', '#8fcf5a'], ['peche', '🍑', '#f6b08a'], ['peach', '🍑', '#f6b08a'],
  ['abricot', '🍑', '#f5a75c'], ['ananas', '🍍', '#f2c94c'], ['pineapple', '🍍', '#f2c94c'],
  ['litchi', '🍈', '#f2c6cf'], ['lychee', '🍈', '#f2c6cf'], ['noix de coco', '🥥', '#efe6d8'], ['coco', '🥥', '#efe6d8'],
  ['melon', '🍈', '#c9e27a'], ['figue', '🟣', '#7b4a6b'], ['fig', '🟣', '#7b4a6b'], ['prune', '🟣', '#6a2f5b'],
  ['plum', '🟣', '#6a2f5b'], ['mangue', '🥭', '#f7b733'], ['grenade', '🔴', '#b8243c'], ['fruit', '🍑', '#f6a07a'],
  // Fleurs
  ['rose', '🌹', '#e46a8a'], ['jasmin', '🌼', '#f7f1c9'], ['jasmine', '🌼', '#f7f1c9'], ['sambac', '🌼', '#f7f1c9'],
  ['tubereuse', '🤍', '#f3efe2'], ['tuberose', '🤍', '#f3efe2'], ['fleur d\'oranger', '🌸', '#f8ead0'],
  ['orange blossom', '🌸', '#f8ead0'], ['iris', '🪻', '#8f7bc8'], ['violette', '🪻', '#7a5bb5'], ['violet', '🪻', '#7a5bb5'],
  ['lavande', '💜', '#9b87d6'], ['lavender', '💜', '#9b87d6'], ['lavandin', '💜', '#9b87d6'],
  ['muguet', '🔔', '#e9f2da'], ['lily', '🌷', '#f4d9e4'], ['lys', '🌷', '#f4d9e4'], ['pivoine', '🌺', '#ef8fb0'],
  ['peony', '🌺', '#ef8fb0'], ['magnolia', '🌸', '#f7d8de'], ['ylang', '🌼', '#f3d55b'], ['gardenia', '🤍', '#f2ede0'],
  ['freesia', '🌷', '#f2b9c9'], ['heliotrope', '🪻', '#b9a0d8'], ['mimosa', '🌼', '#f6d93c'], ['geranium', '🌺', '#e7547a'],
  ['osmanthus', '🌼', '#f4b55a'], ['frangipan', '🌸', '#f7e0b4'], ['orchid', '🪷', '#c77dbd'], ['orchidee', '🪷', '#c77dbd'],
  ['cyclamen', '🌸', '#e58bb2'], ['hibiscus', '🌺', '#d8456a'], ['camomille', '🌼', '#f3e7a1'], ['floral', '💐', '#efa8c0'],
  ['fleur', '💐', '#efa8c0'], ['flower', '💐', '#efa8c0'], ['petale', '🌸', '#f4c0cf'],
  // Épices
  ['poivre rose', '🌶️', '#e77a8c'], ['pink pepper', '🌶️', '#e77a8c'], ['poivre', '🌶️', '#4a3a33'], ['pepper', '🌶️', '#4a3a33'],
  ['cannelle', '🟤', '#a0612f'], ['cinnamon', '🟤', '#a0612f'], ['cardamome', '🫛', '#9bb46a'], ['cardamom', '🫛', '#9bb46a'],
  ['gingembre', '🫚', '#d9b37a'], ['ginger', '🫚', '#d9b37a'], ['muscade', '🌰', '#8a5a3a'], ['nutmeg', '🌰', '#8a5a3a'],
  ['clou de girofle', '🟫', '#6a3b23'], ['clove', '🟫', '#6a3b23'], ['safran', '🟧', '#e0712b'], ['saffron', '🟧', '#e0712b'],
  ['anis', '⭐', '#c9b77e'], ['badiane', '⭐', '#8c5a32'], ['coriandre', '🌿', '#8db35a'], ['coriander', '🌿', '#8db35a'],
  ['cumin', '🟤', '#a07a3f'], ['genievre', '🫐', '#4b5d7a'], ['juniper', '🫐', '#4b5d7a'], ['epice', '🌶️', '#c0603a'],
  ['spice', '🌶️', '#c0603a'],
  // Gourmands
  ['vanille', '🍦', '#f3e3b8'], ['vanilla', '🍦', '#f3e3b8'], ['tonka', '🌰', '#8a5a3a'], ['caramel', '🍮', '#c98a3c'],
  ['praline', '🍬', '#c79a6a'], ['chocolat', '🍫', '#5a3420'], ['cacao', '🍫', '#5a3420'], ['cocoa', '🍫', '#5a3420'],
  ['cafe', '☕', '#5b3a26'], ['coffee', '☕', '#5b3a26'], ['miel', '🍯', '#e3a83a'], ['honey', '🍯', '#e3a83a'],
  ['amande', '🌰', '#e8cfae'], ['almond', '🌰', '#e8cfae'], ['noisette', '🌰', '#a8743f'], ['hazelnut', '🌰', '#a8743f'],
  ['sucre', '🍬', '#f4e5e5'], ['sugar', '🍬', '#f4e5e5'], ['barbe a papa', '🍭', '#f6b6d0'], ['lait', '🥛', '#f6f2ea'],
  ['milk', '🥛', '#f6f2ea'], ['rhum', '🥃', '#a8662e'], ['rum', '🥃', '#a8662e'], ['cognac', '🥃', '#a8662e'],
  ['whisky', '🥃', '#a8662e'], ['vin', '🍷', '#7a1f35'], ['champagne', '🥂', '#efe0a0'], ['the', '🍵', '#9db77a'], ['tea', '🍵', '#9db77a'],
  ['matcha', '🍵', '#7fae4f'], ['reglisse', '⚫', '#2a2222'], ['licorice', '⚫', '#2a2222'], ['marron', '🌰', '#7a4a2a'],
  ['chestnut', '🌰', '#7a4a2a'],
  // Bois, résines, ambrés
  ['santal', '🪵', '#c9925a'], ['sandalwood', '🪵', '#c9925a'], ['cedre', '🌲', '#9a6b43'], ['cedar', '🌲', '#9a6b43'],
  ['vetiver', '🌾', '#7d7a4a'], ['patchouli', '🍂', '#6b4a2e'], ['oud', '🪵', '#4a2c1c'], ['agarwood', '🪵', '#4a2c1c'],
  ['gaiac', '🪵', '#7a4f30'], ['guaiac', '🪵', '#7a4f30'], ['bouleau', '🌳', '#b8a88a'], ['birch', '🌳', '#b8a88a'],
  ['cypres', '🌲', '#4f6b4a'], ['cypress', '🌲', '#4f6b4a'], ['pin', '🌲', '#3f6b44'], ['pine', '🌲', '#3f6b44'],
  ['sapin', '🌲', '#3f6b44'], ['bois', '🪵', '#9a6b43'], ['wood', '🪵', '#9a6b43'], ['ambroxan', '✨', '#e3c9a0'],
  ['ambrette', '🌱', '#c9b58a'], ['ambre gris', '🐋', '#cdbfa8'], ['ambergris', '🐋', '#cdbfa8'], ['ambre', '🟠', '#d99a3a'],
  ['amber', '🟠', '#d99a3a'], ['encens', '🕯️', '#9a8f86'], ['incense', '🕯️', '#9a8f86'], ['oliban', '🕯️', '#9a8f86'],
  ['olibanum', '🕯️', '#9a8f86'], ['myrrhe', '🕯️', '#8a5a3a'], ['labdanum', '🟤', '#7a4a2a'], ['benjoin', '🟤', '#b07a40'],
  ['benzoin', '🟤', '#b07a40'], ['styrax', '🟤', '#8a5a3a'], ['elemi', '🌿', '#c8d08a'], ['resine', '🟤', '#a86a2f'],
  ['resin', '🟤', '#a86a2f'], ['baume', '🟤', '#a86a2f'], ['opoponax', '🟤', '#a86a2f'], ['mousse de chene', '🍃', '#6b7a4a'],
  ['oakmoss', '🍃', '#6b7a4a'], ['mousse', '🍃', '#6b7a4a'], ['moss', '🍃', '#6b7a4a'],
  // Animaux, musc, cuir
  ['musc', '☁️', '#e9e4f0'], ['musk', '☁️', '#e9e4f0'], ['cuir', '🧳', '#8a5a3a'], ['leather', '🧳', '#8a5a3a'],
  ['daim', '🧤', '#b08a6a'], ['suede', '🧤', '#b08a6a'], ['castoreum', '🟤', '#6a4a30'], ['civette', '🟤', '#6a4a30'],
  ['tabac', '🍂', '#8a5a2e'], ['tobacco', '🍂', '#8a5a2e'],
  // Verts, aromatiques, frais
  ['menthe', '🌱', '#6fcf97'], ['mint', '🌱', '#6fcf97'], ['basilic', '🌿', '#5aa05a'], ['basil', '🌿', '#5aa05a'],
  ['romarin', '🌿', '#6b9a6a'], ['rosemary', '🌿', '#6b9a6a'], ['sauge', '🌿', '#8aa58a'], ['sage', '🌿', '#8aa58a'],
  ['thym', '🌿', '#7a9a5a'], ['thyme', '🌿', '#7a9a5a'], ['estragon', '🌿', '#7aa05a'], ['armoise', '🌿', '#8a9a7a'],
  ['galbanum', '🌿', '#6aa04a'], ['feuille de violette', '🍃', '#4f8a4a'], ['violet leaf', '🍃', '#4f8a4a'],
  ['feuille', '🍃', '#6aa05a'], ['leaf', '🍃', '#6aa05a'], ['herbe', '🌾', '#8ac04a'], ['grass', '🌾', '#8ac04a'],
  ['the vert', '🍵', '#9db77a'], ['bambou', '🎋', '#8ac06a'], ['figuier', '🌳', '#6a8a4a'], ['concombre', '🥒', '#8ad07a'],
  ['cucumber', '🥒', '#8ad07a'], ['marin', '🌊', '#5aa8d8'], ['marine', '🌊', '#5aa8d8'], ['aquat', '💧', '#6ac0e0'],
  ['sel', '🧂', '#e0e8ee'], ['salt', '🧂', '#e0e8ee'], ['ozon', '💨', '#a8d8f0'], ['algue', '🌊', '#4a8a7a'],
  ['iode', '🌊', '#4a8a9a'], ['menthol', '❄️', '#a8e0f0'], ['frais', '❄️', '#a8e0f0'], ['fresh', '❄️', '#a8e0f0'],
  ['aldehyde', '✨', '#eef2f6'], ['poudr', '☁️', '#efdfe6'], ['powder', '☁️', '#efdfe6'], ['cachemire', '🧶', '#e6d8c8'],
  ['cashmere', '🧶', '#e6d8c8'], ['coton', '☁️', '#f2f2f2'], ['cotton', '☁️', '#f2f2f2'], ['lavande', '💜', '#9b87d6'],
  ['fumee', '💨', '#8a8a8a'], ['smoke', '💨', '#8a8a8a'], ['metal', '⚙️', '#b0b6bc'], ['minéral', '🪨', '#a0a4a8'],
  ['mineral', '🪨', '#a0a4a8'], ['terre', '🟫', '#6a4a30'], ['earth', '🟫', '#6a4a30'], ['ciste', '🌿', '#8a6a3a'],
  ['tiare', '🌺', '#f6efe0'], ['davana', '🌿', '#c0a060'], ['akigalawood', '🪵', '#8a6a4a'], ['cashmeran', '🧶', '#e6d8c8'],
];

// Photo de chaque note : article Wikipédia (anglais) dont on affiche l'image principale.
// Même logique que N : la première clé contenue dans le nom de la note gagne.
const IMG = [
  ['menthe poivree', 'Mentha × piperita'], ['baies roses', 'Schinus molle'], ['poivre rose', 'Schinus molle'], ['bois de rose', 'Aniba rosodora'], ['mousse de chene', 'Evernia prunastri'], ['notes boisees', 'Wood'], ['notes vertes', 'Leaf'], ['petit-grain', 'Petitgrain'], ['ambrox', 'Ambergris'],
  ['baies rouges', 'Berry'], ['baies sauvages', 'Berry'], ['baies', 'Berry'], ['hesperid', 'Citrus'],
  ['nagarmotha', 'Cyperus rotundus'], ['cypriol', 'Cyperus rotundus'], ['carvi', 'Caraway'], ['verveine', 'Lemon verbena'],
  ['angelique', 'Angelica archangelica'], ['cedrat', 'Citron'], ['chene', 'Oak'], ['immortelle', 'Helichrysum italicum'],
  ['nectarine', 'Nectarine'], ['tagete', 'Tagetes'], ['souci', 'Calendula officinalis'], ['piment', 'Allspice'],
  ['mate', 'Yerba mate'], ['eucalyptus', 'Eucalyptus'], ['amyris', 'Amyris balsamifera'], ['ozon', 'Sky'],
  ['hedione', 'Jasmine'], ['aubepine', 'Crataegus monogyna'], ['lierre', 'Hedera helix'], ['casse', 'Vachellia farnesiana'],
  ["cire d'abeille", 'Beeswax'], ['foin', 'Hay'], ['myrte', 'Myrtus communis'], ['acajou', 'Mahogany'],
  ['herbac', 'Herb'], ['aromatique', 'Herb'], ['animal', 'Castoreum'], ['passiflore', 'Passiflora'],
  ['pois de senteur', 'Sweet pea'], ['musqu', 'Musk'], ['sorbet', 'Sorbet'], ['iso e super', 'Wood'],
  ['solaire', 'Sunlight'], ['akigalawood', 'Patchouli'], ['fougere', 'Fern'], ['balsam', 'Balsam of Peru'],
  ['glycine', 'Wisteria'], ['cannabis', 'Cannabis'], ['notes fraiches', 'Water'], ['genet', 'Spartium junceum'],
  ['orientales', 'Amber'], ['mineral', 'Rock (geology)'], ['goudron', 'Tar'], ['lentisque', 'Pistacia lentiscus'],
  ['eglantine', 'Rosa canina'], ['sable', 'Sand'], ['fenouil', 'Fennel'], ['chataigne', 'Chestnut'],
  ['trefle', 'Trifolium'], ['calone', 'Ocean'],
  ["fleur d'oranger", 'Orange blossom'], ['orange blossom', 'Orange blossom'], ['fleur de cerisier', 'Cherry blossom'],
  ['fleur de pommier', 'Apple blossom'], ['fleur de pecher', 'Prunus persica'], ["fleur d'amandier", 'Almond'],
  ['fleur de tabac', 'Nicotiana'], ['fleur de tilleul', 'Tilia'], ['tilleul', 'Tilia'], ['linden', 'Tilia'],
  ['fleur de vanille', 'Vanilla planifolia'],
  ['bergamot', 'Bergamot orange'], ['citron vert', 'Key lime'], ['lime', 'Key lime'], ['citron', 'Lemon'],
  ['lemon', 'Lemon'], ['pamplemousse', 'Grapefruit'], ['grapefruit', 'Grapefruit'], ['mandarine', 'Mandarin orange'],
  ['mandarin', 'Mandarin orange'], ['tangerine', 'Tangerine'], ['clementine', 'Clementine'], ['neroli', 'Neroli'],
  ['yuzu', 'Yuzu'], ['petitgrain', 'Petitgrain'], ['kumquat', 'Kumquat'], ['pomelo', 'Pomelo'], ['orange', 'Orange (fruit)'],
  ['agrume', 'Citrus'], ['citrus', 'Citrus'],
  ['framboise', 'Raspberry'], ['raspberry', 'Raspberry'], ['fraise', 'Strawberry'], ['strawberry', 'Strawberry'],
  ['cassis', 'Blackcurrant'], ['blackcurrant', 'Blackcurrant'], ['mure', 'Blackberry'], ['myrtille', 'Blueberry'],
  ['cerise', 'Cherry'], ['cherry', 'Cherry'], ['poire', 'Pear'], ['pear', 'Pear'], ['pomme', 'Apple'], ['apple', 'Apple'],
  ['peche', 'Peach'], ['peach', 'Peach'], ['abricot', 'Apricot'], ['ananas', 'Pineapple'], ['pineapple', 'Pineapple'],
  ['litchi', 'Lychee'], ['lychee', 'Lychee'], ['noix de coco', 'Coconut'], ['coco', 'Coconut'], ['melon', 'Melon'],
  ['figue', 'Common fig'], ['fig', 'Common fig'], ['prune', 'Plum'], ['plum', 'Plum'], ['mangue', 'Mango'],
  ['mango', 'Mango'], ['grenade', 'Pomegranate'], ['fruit de la passion', 'Passion fruit'], ['passion', 'Passion fruit'],
  ['rhubarbe', 'Rhubarb'], ['raisin', 'Grape'], ['banane', 'Banana'], ['goyave', 'Guava'], ['kiwi', 'Kiwifruit'],
  ['pasteque', 'Watermelon'], ['canneberge', 'Cranberry'], ['groseille', 'Redcurrant'], ['mirabelle', 'Mirabelle plum'],
  ['coing', 'Quince'], ['datte', 'Date palm'], ['papaye', 'Papaya'], ['carambole', 'Carambola'],
  ['rose', 'Rose'], ['jasmin', 'Jasmine'], ['jasmine', 'Jasmine'], ['sambac', 'Jasminum sambac'],
  ['tubereuse', 'Polianthes tuberosa'], ['tuberose', 'Polianthes tuberosa'], ['iris', 'Iris (plant)'],
  ['violette', 'Viola odorata'], ['violet', 'Viola odorata'], ['lavande', 'Lavandula'], ['lavender', 'Lavandula'],
  ['lavandin', 'Lavandula'], ['muguet', 'Lily of the valley'], ['lily of the valley', 'Lily of the valley'],
  ['lily', 'Lilium'], ['lys', 'Lilium'], ['pivoine', 'Peony'], ['peony', 'Peony'], ['magnolia', 'Magnolia'],
  ['ylang', 'Cananga odorata'], ['gardenia', 'Gardenia jasminoides'], ['freesia', 'Freesia'],
  ['heliotrope', 'Heliotropium arborescens'], ['mimosa', 'Acacia dealbata'], ['geranium', 'Pelargonium graveolens'],
  ['osmanthus', 'Osmanthus fragrans'], ['frangipan', 'Plumeria'], ['orchid', 'Orchidaceae'],
  ['cyclamen', 'Cyclamen'], ['hibiscus', 'Hibiscus'], ['camomille', 'Chamaemelum nobile'], ['tiare', 'Gardenia taitensis'],
  ['narcisse', 'Narcissus (plant)'], ['jonquille', 'Narcissus jonquilla'], ['jacinthe', 'Hyacinth (plant)'],
  ['lilas', 'Syringa vulgaris'], ['chevrefeuille', 'Honeysuckle'], ['lotus', 'Nelumbo nucifera'],
  ['oeillet', 'Dianthus caryophyllus'], ['nenuphar', 'Nymphaeaceae'], ['acacia', 'Acacia'], ['champaca', 'Magnolia champaca'],
  ['poivre rose', 'Schinus molle'], ['pink pepper', 'Schinus molle'], ['poivre', 'Black pepper'], ['pepper', 'Black pepper'],
  ['cannelle', 'Cinnamon'], ['cinnamon', 'Cinnamon'], ['cardamome', 'Cardamom'], ['cardamom', 'Cardamom'],
  ['gingembre', 'Ginger'], ['ginger', 'Ginger'], ['muscade', 'Nutmeg'], ['nutmeg', 'Nutmeg'],
  ['clou de girofle', 'Clove'], ['clove', 'Clove'], ['safran', 'Saffron'], ['saffron', 'Saffron'],
  ['badiane', 'Illicium verum'], ['anis', 'Anise'], ['coriandre', 'Coriander'], ['coriander', 'Coriander'],
  ['cumin', 'Cumin'], ['genievre', 'Juniper berry'], ['juniper', 'Juniper berry'], ['curcuma', 'Turmeric'],
  ['vanille', 'Vanilla'], ['vanilla', 'Vanilla'], ['tonka', 'Tonka bean'], ['caramel', 'Caramel'],
  ['praline', 'Praline (nut confection)'], ['chocolat', 'Chocolate'], ['cacao', 'Cocoa bean'], ['cocoa', 'Cocoa bean'],
  ['cafe', 'Coffee bean'], ['coffee', 'Coffee bean'], ['miel', 'Honey'], ['honey', 'Honey'], ['amande', 'Almond'],
  ['almond', 'Almond'], ['noisette', 'Hazelnut'], ['hazelnut', 'Hazelnut'], ['pistache', 'Pistachio'],
  ['sucre', 'Sugar'], ['barbe a papa', 'Cotton candy'], ['lait', 'Milk'], ['milk', 'Milk'], ['creme', 'Cream'],
  ['rhum', 'Rum'], ['rum', 'Rum'], ['cognac', 'Cognac'], ['whisky', 'Whisky'], ['vin', 'Wine'],
  ['champagne', 'Champagne'], ['the vert', 'Green tea'], ['the noir', 'Black tea'], ['matcha', 'Matcha'],
  ['the', 'Tea'], ['tea', 'Tea'], ['reglisse', 'Liquorice'], ['licorice', 'Liquorice'], ['marron', 'Chestnut'],
  ['chestnut', 'Chestnut'], ['guimauve', 'Marshmallow'], ['meringue', 'Meringue'],
  ['santal', 'Santalum album'], ['sandalwood', 'Santalum album'], ['cedre', 'Cedrus atlantica'], ['cedar', 'Cedrus atlantica'],
  ['vetiver', 'Chrysopogon zizanioides'], ['patchouli', 'Patchouli'], ['oud', 'Agarwood'], ['agarwood', 'Agarwood'],
  ['gaiac', 'Guaiacum officinale'], ['guaiac', 'Guaiacum officinale'], ['bouleau', 'Betula pendula'], ['birch', 'Betula pendula'],
  ['cypres', 'Cupressus sempervirens'], ['cypress', 'Cupressus sempervirens'], ['aiguilles de pin', 'Pine'],
  ['sapin', 'Fir'], ['pin', 'Pine'], ['pine', 'Pine'], ['teck', 'Teak'], ['ebene', 'Ebony'], ['hinoki', 'Chamaecyparis obtusa'],
  ['papyrus', 'Cyperus papyrus'], ['palo santo', 'Bursera graveolens'], ['bambou', 'Bamboo'],
  ['ambre gris', 'Ambergris'], ['ambergris', 'Ambergris'], ['ambrette', 'Abelmoschus moschatus'], ['ambre', 'Amber'],
  ['amber', 'Amber'], ['encens', 'Frankincense'], ['incense', 'Frankincense'], ['oliban', 'Frankincense'],
  ['myrrhe', 'Myrrh'], ['labdanum', 'Labdanum'], ['ciste', 'Cistus ladanifer'], ['benjoin', 'Benzoin resin'],
  ['benzoin', 'Benzoin resin'], ['styrax', 'Liquidambar orientalis'], ['elemi', 'Canarium luzonicum'],
  ['opoponax', 'Commiphora guidottii'], ['resine', 'Resin'], ['resin', 'Resin'], ['baume', 'Balsam of Peru'],
  ['mousse de chene', 'Evernia prunastri'], ['oakmoss', 'Evernia prunastri'], ['mousse', 'Moss'], ['moss', 'Moss'],
  ['musc', 'Musk'], ['musk', 'Musk'], ['cuir', 'Leather'], ['leather', 'Leather'], ['daim', 'Suede'], ['suede', 'Suede'],
  ['castoreum', 'Castoreum'], ['civette', 'African civet'], ['tabac', 'Tobacco'], ['tobacco', 'Tobacco'],
  ['menthe', 'Mentha × piperita'], ['mint', 'Mentha × piperita'], ['basilic', 'Basil'], ['basil', 'Basil'],
  ['romarin', 'Rosemary'], ['rosemary', 'Rosemary'], ['sauge', 'Salvia sclarea'], ['sage', 'Salvia sclarea'],
  ['thym', 'Thymus vulgaris'], ['thyme', 'Thymus vulgaris'], ['estragon', 'Tarragon'], ['armoise', 'Artemisia vulgaris'],
  ['absinthe', 'Artemisia absinthium'], ['galbanum', 'Galbanum'], ['feuille de violette', 'Viola odorata'],
  ['feuille de figuier', 'Common fig'], ['figuier', 'Common fig'], ['feuille', 'Leaf'], ['leaf', 'Leaf'],
  ['herbe', 'Poaceae'], ['grass', 'Poaceae'], ['concombre', 'Cucumber'], ['cucumber', 'Cucumber'],
  ['algue', 'Seaweed'], ['marin', 'Ocean'], ['marine', 'Ocean'], ['mer', 'Sea'], ['aquat', 'Water'], ['eau', 'Water'],
  ['sel', 'Sea salt'], ['salt', 'Sea salt'], ['ozon', 'Sky'], ['menthol', 'Menthol'], ['aldehyde', 'Aldehyde'],
  ['coton', 'Cotton'], ['cotton', 'Cotton'], ['cachemire', 'Cashmere wool'], ['cashmere', 'Cashmere wool'],
  ['cashmeran', 'Cashmere wool'], ['fumee', 'Smoke'], ['smoke', 'Smoke'], ['terre', 'Soil'], ['earth', 'Soil'],
  ['davana', 'Artemisia pallens'], ['carotte', 'Carrot'], ['celeri', 'Celery'], ['laurier', 'Laurus nobilis'],
  ['tomate', 'Tomato'], ['poudr', 'Face powder'], ['riz', 'Rice'], ['bois', 'Wood'], ['wood', 'Wood'],
  ['fleur', 'Flower'], ['flower', 'Flower'], ['floral', 'Flower'], ['fruit', 'Fruit'], ['epice', 'Spice'], ['spice', 'Spice'],
];

/** Titre de l'article Wikipédia illustrant la note, ou null. */
export function noteImageTitle(name) {
  const n = normalize(name).replace(/œ/g, 'oe');
  for (const [key, title] of IMG) {
    // Mots courts : mot entier seulement (« pin » ≠ « pink », « the » ≠ « theobroma »).
    if (key.length <= 4 ? new RegExp(`(^|[^a-z])${key}([^a-z]|$)`).test(n) : n.includes(key)) return title;
  }
  return null;
}

const imgCache = new Map();
const STORE = 'fragnance.img.';

/** URL d'une photo (vignette Wikipédia) ; mémorisée sur le téléphone. */
export function noteImageUrl(title) {
  if (!title) return Promise.resolve(null);
  if (imgCache.has(title)) return imgCache.get(title);
  let saved = null;
  try { saved = localStorage.getItem(STORE + title); } catch { /* indisponible */ }
  const p = saved !== null ? Promise.resolve(saved || null)
    : fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        const t = j && (j.thumbnail || j.originalimage);
        const url = t ? t.source : '';
        try { localStorage.setItem(STORE + title, url); } catch { /* plein */ }
        return url || null;
      })
      .catch(() => { imgCache.delete(title); return null; });
  imgCache.set(title, p);
  return p;
}

const LAYER_COLORS = { top: '#f4d35e', heart: '#ef8fa6', base: '#b98a5e' };

export function normalize(s) {
  return (s || '').toString().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/** Renvoie { emoji, color } pour un nom de note (FR ou EN). */
export function noteVisual(name, layer = 'heart') {
  const n = normalize(name);
  for (const [key, emoji, color] of N) {
    if (n.includes(key)) return { emoji, color };
  }
  return { emoji: null, color: LAYER_COLORS[layer] || '#ccc' };
}

export const LAYER_LABELS = { top: 'Notes de tête', heart: 'Notes de cœur', base: 'Notes de fond' };
export { LAYER_COLORS };
