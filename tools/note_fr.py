# Traduction anglais -> français des notes olfactives les plus courantes.
# Les clés sont en minuscules. Une note inconnue garde son nom anglais ;
# « Calabrian bergamot » est ramenée à « bergamot » si la forme complète est absente.

import re

FR = {
    # Agrumes
    'bergamot': 'Bergamote', 'lemon': 'Citron', 'sicilian lemon': 'Citron de Sicile', 'amalfi lemon': 'Citron d\'Amalfi',
    'lemon zest': 'Zeste de citron', 'lime': 'Citron vert', 'mandarin orange': 'Mandarine', 'mandarin': 'Mandarine',
    'green mandarin orange': 'Mandarine verte', 'tangerine': 'Tangerine', 'clementine': 'Clémentine', 'orange': 'Orange',
    'bitter orange': 'Orange amère', 'blood orange': 'Orange sanguine', 'orange zest': 'Zeste d\'orange',
    'grapefruit': 'Pamplemousse', 'pink grapefruit': 'Pamplemousse rose', 'yuzu': 'Yuzu', 'citron': 'Cédrat',
    'citrus notes': 'Notes hespéridées', 'citrus fruits': 'Agrumes', 'citrus': 'Agrumes', 'neroli': 'Néroli',
    'petitgrain': 'Petit-grain', 'kumquat': 'Kumquat', 'honey pomelo': 'Pomelo', 'lemon blossom': 'Fleur de citronnier',
    'lemon grass': 'Citronnelle', 'lemongrass': 'Citronnelle', 'lemon vervain': 'Verveine citronnée', 'vervain': 'Verveine',
    'verbena': 'Verveine',
    # Fruits
    'blackcurrant': 'Cassis', 'blackcurrant bud': 'Bourgeon de cassis', 'peach': 'Pêche', 'white peach': 'Pêche blanche',
    'raspberry': 'Framboise', 'apple': 'Pomme', 'green apple': 'Pomme verte', 'red apple': 'Pomme rouge',
    'granny smith apple': 'Pomme Granny Smith', 'pear': 'Poire', 'nashi pear': 'Poire nashi', 'pineapple': 'Ananas',
    'plum': 'Prune', 'mirabelle plum': 'Mirabelle', 'lychee': 'Litchi', 'litchi': 'Litchi', 'apricot': 'Abricot',
    'fruity notes': 'Notes fruitées', 'fruits': 'Fruits', 'melon': 'Melon', 'watermelon': 'Pastèque',
    'passion fruit': 'Fruit de la passion', 'strawberry': 'Fraise', 'woodland strawberry': 'Fraise des bois',
    'rhubarb': 'Rhubarbe', 'blackberry': 'Mûre', 'fig': 'Figue', 'mango': 'Mangue', 'red fruits': 'Fruits rouges',
    'red berries': 'Baies rouges', 'berries': 'Baies', 'wild berries': 'Baies sauvages', 'cherry': 'Cerise',
    'pomegranate': 'Grenade', 'nectarine': 'Nectarine', 'red currant': 'Groseille', 'currant': 'Groseille',
    'blueberry': 'Myrtille', 'cranberry': 'Canneberge', 'papaya': 'Papaye', 'quince': 'Coing', 'kiwi': 'Kiwi',
    'guava': 'Goyave', 'date': 'Datte', 'dried fruits': 'Fruits secs', 'coconut': 'Noix de coco',
    'coconut milk': 'Lait de coco', 'coconut water': 'Eau de coco', 'banana': 'Banane', 'grape': 'Raisin',
    'cassis': 'Cassis', 'juniper berry': 'Baie de genièvre', 'juniper': 'Genièvre', 'juniper berries': 'Baies de genièvre',
    # Fleurs
    'jasmine': 'Jasmin', 'jasmine sambac': 'Jasmin sambac', 'jasmine absolute': 'Absolu de jasmin',
    'jasmine sambac absolute': 'Absolu de jasmin sambac', 'egyptian jasmine': 'Jasmin d\'Égypte',
    'grasse jasmine': 'Jasmin de Grasse', 'night-blooming jasmine': 'Jasmin de nuit', 'water jasmine': 'Jasmin d\'eau',
    'jasminum grandiflorum': 'Jasmin grandiflorum', 'jasminum auriculatum': 'Jasmin auriculatum',
    'rose': 'Rose', 'bulgarian rose': 'Rose de Bulgarie', 'turkish rose': 'Rose de Turquie', 'damask rose': 'Rose de Damas',
    'may rose': 'Rose de mai', 'rose absolute': 'Absolu de rose', 'rosa centifolia': 'Rose centifolia',
    'white rose': 'Rose blanche', 'taif rose': 'Rose de Taïf', 'moroccan rose': 'Rose du Maroc', 'red rose': 'Rose rouge',
    'wild rose': 'Églantine', 'rose water': 'Eau de rose',
    'lily of the valley': 'Muguet', 'orange blossom': 'Fleur d\'oranger', 'orange blossom absolute': 'Absolu de fleur d\'oranger',
    'iris': 'Iris', 'orris root': 'Racine d\'iris', 'orris': 'Iris', 'orris butter': 'Beurre d\'iris',
    'orris concrete': 'Concrète d\'iris', 'orris absolute': 'Absolu d\'iris', 'florentine iris': 'Iris de Florence',
    'ylang-ylang': 'Ylang-ylang', 'violet': 'Violette', 'violet leaf': 'Feuille de violette', 'violet root': 'Racine de violette',
    'geranium': 'Géranium', 'egyptian geranium': 'Géranium d\'Égypte', 'bourbon geranium': 'Géranium bourbon',
    'freesia': 'Freesia', 'tuberose': 'Tubéreuse', 'tuberose absolute': 'Absolu de tubéreuse', 'peony': 'Pivoine',
    'white peony': 'Pivoine blanche', 'pink peony': 'Pivoine rose', 'heliotrope': 'Héliotrope', 'magnolia': 'Magnolia',
    'carnation': 'Œillet', 'gardenia': 'Gardénia', 'lily': 'Lys', 'white lily': 'Lys blanc', 'orchid': 'Orchidée',
    'vanilla orchid': 'Orchidée vanille', 'floral notes': 'Notes florales', 'cyclamen': 'Cyclamen', 'osmanthus': 'Osmanthus',
    'osmanthus absolute': 'Absolu d\'osmanthus', 'hyacinth': 'Jacinthe', 'mimosa': 'Mimosa', 'lotus': 'Lotus',
    'white blossoms': 'Fleurs blanches', 'white flowers': 'Fleurs blanches', 'blossoms': 'Fleurs', 'flowers': 'Fleurs',
    'honeysuckle': 'Chèvrefeuille', 'narcissus': 'Narcisse', 'lilac': 'Lilas', 'frangipani': 'Frangipanier',
    'water lily': 'Nénuphar', 'waterlily': 'Nénuphar', 'tiaré': 'Tiaré', 'tiare': 'Tiaré', 'cherry blossom': 'Fleur de cerisier',
    'apple blossom': 'Fleur de pommier', 'peach blossom': 'Fleur de pêcher', 'almond blossom': 'Fleur d\'amandier',
    'hawthorn': 'Aubépine', 'hibiscus': 'Hibiscus', 'chamomile': 'Camomille', 'wisteria': 'Glycine', 'sweet pea': 'Pois de senteur',
    'linden blossom': 'Fleur de tilleul', 'linden': 'Tilleul', 'broom': 'Genêt', 'passion flower': 'Passiflore',
    'champaca flower': 'Champaca', 'champaca': 'Champaca', 'pot marigold': 'Souci', 'tagetes': 'Tagète', 'immortelle': 'Immortelle',
    'tobacco flower': 'Fleur de tabac', 'vanilla blossom': 'Fleur de vanille', 'mate': 'Maté', 'maté': 'Maté',
    'davana': 'Davana', 'neroli absolute': 'Absolu de néroli',
    # Épices
    'cardamom': 'Cardamome', 'guatemala cardamom': 'Cardamome du Guatemala', 'pink pepper': 'Poivre rose',
    'black pepper': 'Poivre noir', 'white pepper': 'Poivre blanc', 'pepper': 'Poivre', 'red pepper': 'Piment rouge',
    'sichuan pepper': 'Poivre du Sichuan', 'cinnamon': 'Cannelle', 'ceylon cinnamon': 'Cannelle de Ceylan', 'cassia': 'Casse',
    'nutmeg': 'Noix de muscade', 'saffron': 'Safran', 'ginger': 'Gingembre', 'clove': 'Clou de girofle',
    'coriander': 'Coriandre', 'coriander seed': 'Graine de coriandre', 'spices': 'Épices', 'spicy notes': 'Notes épicées',
    'cumin': 'Cumin', 'star anise': 'Badiane', 'aniseed': 'Anis', 'anise': 'Anis', 'pimento': 'Piment de la Jamaïque',
    'caraway': 'Carvi', 'chili': 'Piment', 'carrot seed': 'Graine de carotte', 'angelica': 'Angélique', 'licorice': 'Réglisse',
    'liquorice': 'Réglisse',
    # Aromatiques, verts
    'lavender': 'Lavande', 'provençal lavender': 'Lavande de Provence', 'french lavender': 'Lavande française',
    'mint': 'Menthe', 'peppermint': 'Menthe poivrée', 'spearmint': 'Menthe verte', 'rosemary': 'Romarin', 'basil': 'Basilic',
    'sage': 'Sauge', 'clary sage': 'Sauge sclarée', 'thyme': 'Thym', 'tarragon': 'Estragon', 'artemisia': 'Armoise',
    'mugwort': 'Armoise', 'galbanum': 'Galbanum', 'green notes': 'Notes vertes', 'green leaves': 'Feuilles vertes',
    'leaves': 'Feuilles', 'leaf green': 'Feuilles vertes', 'fig leaf': 'Feuille de figuier', 'tea': 'Thé', 'green tea': 'Thé vert',
    'black tea': 'Thé noir', 'white tea': 'Thé blanc', 'eucalyptus': 'Eucalyptus', 'laurel': 'Laurier', 'bay leaf': 'Feuille de laurier',
    'myrtle': 'Myrte', 'ivy': 'Lierre', 'grass': 'Herbe', 'hay': 'Foin', 'fern': 'Fougère', 'herbs': 'Herbes aromatiques',
    'aromatic notes': 'Notes aromatiques', 'bamboo': 'Bambou', 'absinth': 'Absinthe', 'absinthe': 'Absinthe',
    'marjoram': 'Marjolaine', 'tomato leaf': 'Feuille de tomate', 'cucumber': 'Concombre', 'cedar leaf': 'Feuille de cèdre',
    'birch leaf': 'Feuille de bouleau', 'pine needle': 'Aiguilles de pin', 'cistus': 'Ciste', 'coumarin': 'Coumarine',
    # Bois
    'sandalwood': 'Santal', 'mysore sandalwood': 'Santal de Mysore', 'australian sandalwood': 'Santal d\'Australie',
    'indian sandalwood': 'Santal indien', 'cedarwood': 'Cèdre', 'cedar': 'Cèdre', 'virginia cedar': 'Cèdre de Virginie',
    'atlas cedar': 'Cèdre de l\'Atlas', 'white cedar': 'Cèdre blanc', 'white cedarwood': 'Cèdre blanc', 'texas cedar': 'Cèdre du Texas',
    'vetiver': 'Vétiver', 'haitian vetiver': 'Vétiver d\'Haïti', 'java vetiver': 'Vétiver de Java', 'bourbon vetiver': 'Vétiver bourbon',
    'patchouli': 'Patchouli', 'indonesian patchouli': 'Patchouli d\'Indonésie', 'oud': 'Oud', 'agarwood': 'Oud',
    'indian oud': 'Oud indien', 'cambodian oud': 'Oud du Cambodge', 'laotian oud': 'Oud du Laos', 'thai oud': 'Oud thaï',
    'woody notes': 'Notes boisées', 'woods': 'Bois', 'precious woods': 'Bois précieux', 'blond woods': 'Bois blonds',
    'dry woods': 'Bois secs', 'white woods': 'Bois blancs', 'gaiac wood': 'Bois de gaïac', 'guaiac wood': 'Bois de gaïac',
    'cashmere wood': 'Bois de cachemire', 'cashmeran': 'Cashmeran', 'cashmere': 'Cachemire', 'rosewood': 'Bois de rose',
    'brazilian rosewood': 'Bois de rose du Brésil', 'cypress': 'Cyprès', 'pine': 'Pin', 'fir': 'Sapin', 'fir balsam': 'Baume de sapin',
    'balsam fir': 'Baume de sapin', 'birch': 'Bouleau', 'amberwood': 'Bois ambré', 'amber wood': 'Bois ambré',
    'amberwoods': 'Bois ambrés', 'cypriol': 'Cypriol', 'nagarmotha': 'Nagarmotha', 'papyrus': 'Papyrus', 'driftwood': 'Bois flotté',
    'teakwood': 'Teck', 'oak wood': 'Chêne', 'oak': 'Chêne', 'ebony': 'Ébène', 'mahogany': 'Acajou', 'amyris': 'Amyris',
    'akigalawood®': 'Akigalawood', 'akigalawood': 'Akigalawood', 'iso-e-super': 'Iso E Super', 'iso e super': 'Iso E Super',
    # Résines, ambrés, balsamiques
    'amber': 'Ambre', 'white amber': 'Ambre blanc', 'black amber': 'Ambre noir', 'ambergris': 'Ambre gris',
    'ambroxan': 'Ambroxan', 'ambrox': 'Ambrox', 'frankincense': 'Encens', 'olibanum': 'Oliban', 'incense': 'Encens',
    'somalian frankincense': 'Encens de Somalie', 'benzoin': 'Benjoin', 'benzoin siam': 'Benjoin de Siam', 'labdanum': 'Labdanum',
    'myrrh': 'Myrrhe', 'elemi resin': 'Résine d\'élémi', 'elemi': 'Élémi', 'styrax': 'Styrax', 'opoponax': 'Opoponax',
    'tolu balm': 'Baume de Tolu', 'peru balsam': 'Baume du Pérou', 'balsam': 'Baume', 'balsamic notes': 'Notes balsamiques',
    'resins': 'Résines', 'gurjum balsam': 'Baume de gurjum', 'mastic': 'Mastic', 'oriental notes': 'Notes orientales',
    'ambrette seed': 'Graine d\'ambrette', 'ambrette': 'Ambrette',
    # Musc, animal, cuir
    'musk': 'Musc', 'white musk': 'Musc blanc', 'musky notes': 'Notes musquées', 'civet': 'Civette', 'castoreum': 'Castoréum',
    'animalic notes': 'Notes animales', 'leather': 'Cuir', 'suede': 'Daim', 'leathery notes': 'Notes cuirées',
    'tobacco': 'Tabac', 'beeswax': 'Cire d\'abeille', 'oakmoss': 'Mousse de chêne', 'moss': 'Mousse', 'tree moss': 'Mousse d\'arbre',
    # Gourmands
    'vanilla': 'Vanille', 'bourbon vanilla': 'Vanille bourbon', 'vanilla absolute': 'Absolu de vanille',
    'bourbon vanilla absolute': 'Absolu de vanille bourbon', 'tonka bean': 'Fève tonka', 'tonka bean absolute': 'Absolu de fève tonka',
    'honey': 'Miel', 'caramel': 'Caramel', 'praliné': 'Praliné', 'praline': 'Praliné', 'almond': 'Amande',
    'bitter almond': 'Amande amère', 'coffee': 'Café', 'cocoa': 'Cacao', 'chocolate': 'Chocolat', 'dark chocolate': 'Chocolat noir',
    'milk': 'Lait', 'cream': 'Crème', 'sugar': 'Sucre', 'brown sugar': 'Sucre brun', 'cotton candy': 'Barbe à papa',
    'marshmallow': 'Guimauve', 'toffee': 'Caramel au beurre', 'hazelnut': 'Noisette', 'sweet notes': 'Notes sucrées',
    'gourmand notes': 'Notes gourmandes', 'rum': 'Rhum', 'cognac': 'Cognac', 'champagne': 'Champagne',
    # Frais, marins, divers
    'marine notes': 'Notes marines', 'aquatic notes': 'Notes aquatiques', 'sea salt': 'Sel marin', 'salt': 'Sel',
    'seawater': 'Eau de mer', 'sea breeze': 'Brise marine', 'brine': 'Saumure', 'ozone': 'Ozone', 'ozonic notes': 'Notes ozoniques',
    'fresh notes': 'Notes fraîches', 'air accord': 'Accord aérien', 'solar note': 'Note solaire', 'aldehydes': 'Aldéhydes',
    'powdery notes': 'Notes poudrées', 'hedione': 'Hédione', 'smoke': 'Fumée', 'fume': 'Fumée', 'tar': 'Goudron',
    'rubber': 'Caoutchouc', 'charcoal': 'Charbon', 'dust': 'Poussière', 'diesel': 'Diesel', 'gasoline': 'Essence',
    'vinegar': 'Vinaigre',
    # Compléments
    'everlasting flower': 'Immortelle', 'starfruit': 'Carambole', 'blackcurrant leaf': 'Feuille de cassis',
    'currant bud': 'Bourgeon de cassis', 'litsea cubeba': 'Litsée citronnée', 'vermouth': 'Vermouth',
    'cinnamon leaf': 'Feuille de cannelle', 'clover': 'Trèfle', 'oregano': 'Origan', 'glycyrrhiza glabra': 'Réglisse',
    'pear blossom': 'Fleur de poirier', 'rosebud': 'Bouton de rose', 'herbaceous notes': 'Notes herbacées',
    'carrot': 'Carotte', 'powder': 'Poudre', 'cannabis': 'Cannabis', 'fennel': 'Fenouil', 'salty notes': 'Notes salées',
    'mandarin orange leaf': 'Feuille de mandarinier', 'whisky': 'Whisky', 'whiskey': 'Whisky', 'pistachio': 'Pistache',
    'mace': 'Macis', 'angelica root': 'Racine d\'angélique', 'camellia': 'Camélia', 'sand': 'Sable', 'calone': 'Calone',
    'mineral notes': 'Notes minérales', 'lemon leaf': 'Feuille de citronnier', 'iris pallida': 'Iris pallida',
    'white flowers': 'Fleurs blanches', 'chypre accord': 'Accord chypré', 'vegetal notes': 'Notes végétales',
    'petigrain': 'Petit-grain', 'red mandarin orange': 'Mandarine rouge', 'wine': 'Vin', 'red wine': 'Vin rouge',
    'gin': 'Gin', 'vodka': 'Vodka', 'beer': 'Bière', 'bread': 'Pain', 'butter': 'Beurre', 'rice': 'Riz',
    'popcorn': 'Pop-corn', 'meringue': 'Meringue', 'macaron': 'Macaron', 'cookie': 'Biscuit', 'biscuit': 'Biscuit',
    'cake': 'Gâteau', 'cinnamon bark': 'Écorce de cannelle', 'orris root butter': 'Beurre d\'iris',
    'sandalwood oil': 'Huile de santal', 'tolu balsam': 'Baume de Tolu', 'peru balsam': 'Baume du Pérou',
    'resin': 'Résine', 'woodsmoke': 'Feu de bois', 'campfire': 'Feu de camp', 'snow': 'Neige', 'rain': 'Pluie',
    'earth': 'Terre', 'soil': 'Terre', 'clay': 'Argile', 'stone': 'Pierre', 'metal': 'Métal', 'paper': 'Papier',
    'ink': 'Encre', 'soap': 'Savon', 'cotton': 'Coton', 'linen': 'Lin', 'skin': 'Peau', 'lipstick': 'Rouge à lèvres',
    'gunpowder': 'Poudre à canon', 'mushroom': 'Champignon', 'truffle': 'Truffe', 'tomato': 'Tomate',
    'peanut': 'Cacahuète', 'walnut': 'Noix', 'chestnut': 'Châtaigne', 'marron glacé': 'Marron glacé',
    'pumpkin': 'Citrouille', 'ice': 'Glace', 'lemon peel': 'Écorce de citron', 'orange peel': 'Écorce d\'orange',
    'vanilla bean': 'Gousse de vanille', 'vanilla pod': 'Gousse de vanille', 'sugar cane': 'Canne à sucre',
    'black currant': 'Cassis', 'mandarin': 'Mandarine', 'violet leaves': 'Feuilles de violette',
    'jasmine tea': 'Thé au jasmin', 'earl grey tea': 'Thé Earl Grey', 'matcha tea': 'Thé matcha', 'matcha': 'Matcha',
    'olive': 'Olive', 'olive tree': 'Olivier', 'fig tree': 'Figuier', 'tonka': 'Fève tonka', 'agarwood (oud)': 'Oud',
    'heather': 'Bruyère', 'edelweiss': 'Edelweiss', 'poppy': 'Coquelicot', 'daffodil': 'Jonquille', 'jonquil': 'Jonquille',
    'tulip': 'Tulipe', 'sunflower': 'Tournesol', 'dandelion': 'Pissenlit', 'lavandin': 'Lavandin', 'kiwi fruit': 'Kiwi',
}

# Variantes et fautes de frappe de l'export Fragrantica.
FR.update({
    'citruses': 'Agrumes', 'woodsy notes': 'Notes boisées', 'vanille': 'Vanille', 'vanila': 'Vanille',
    'cloves': 'Clou de girofle', 'sea notes': 'Notes marines', 'ambrette (musk mallow)': 'Ambrette',
    'passionfruit': 'Fruit de la passion', 'cacao': 'Cacao', 'water notes': 'Notes aquatiques',
    'watery notes': 'Notes aquatiques', 'myrhh': 'Myrrhe', 'sandalowood': 'Santal', 'pomelo': 'Pomelo',
    'vetyver': 'Vétiver', 'sea water': 'Eau de mer', 'teak wood': 'Teck', 'wormwood': 'Absinthe',
    'marigold': 'Souci', 'pine tree': 'Pin', 'white cedar extract': 'Cèdre blanc', 'hiacynth': 'Jacinthe',
    'solar notes': 'Notes solaires', 'carrot seeds': 'Graines de carotte', 'herbal notes': 'Notes herbacées',
    'cacao pod': 'Cabosse de cacao', 'rose petals': 'Pétales de rose', 'rose de mai': 'Rose de mai',
    'seaweed': 'Algues', 'white wood': 'Bois blanc', 'lime (linden) blossom': 'Tilleul',
    'mastic or lentisque': 'Lentisque', 'carambola (star fruit)': 'Carambole', 'grapes': 'Raisin',
    'dates': 'Datte', 'animal notes': 'Notes animales', 'sorbet': 'Sorbet', 'civetta': 'Civette',
    'black vanilla husk': 'Gousse de vanille noire', 'rhuburb': 'Rhubarbe', 'coconut nectar': 'Nectar de coco',
    'metallic notes': 'Notes métalliques', 'palo santo': 'Palo santo', 'ylang ylang': 'Ylang-ylang',
    'paprika': 'Paprika', 'tobacco blossom': 'Fleur de tabac', 'green accord': 'Accord vert',
    'rose hip': 'Cynorrhodon', 'pine needles': 'Aiguilles de pin', 'earthy notes': 'Notes terreuses',
    'hinoki wood': 'Hinoki', 'cedar needles': 'Aiguilles de cèdre', 'cardamon': 'Cardamome',
    'liquor': 'Liqueur', 'syringa': 'Seringat', 'datura': 'Datura', 'mirabelle': 'Mirabelle',
    'sesame': 'Sésame', 'wildflowers': 'Fleurs sauvages', 'plum blossom': 'Fleur de prunier',
    'dew drop': 'Goutte de rosée', 'cashmirwood': 'Bois de cachemire', 'currant buds': 'Bourgeons de cassis',
    'black locust': 'Robinier', 'pine tree needles': 'Aiguilles de pin', 'grapefruit blossom': 'Fleur de pamplemousse',
    'pitahaya': 'Pitaya', 'laurels': 'Laurier', 'palmarosa': 'Palmarosa', 'turmeric': 'Curcuma',
    'ebony wood': 'Ébène', 'amaryllis': 'Amaryllis', 'shiso': 'Shiso', 'copaiba balm': 'Baume de copaïba',
    'smoky notes': 'Notes fumées', 'tamarind': 'Tamarin', 'cactus': 'Cactus', 'pitosporum': 'Pittosporum',
    'acácia': 'Acacia', 'palm leaf': 'Feuille de palmier', 'sandalwood': 'Santal',
    'lime blossom': 'Fleur de tilleul', 'carambola': 'Carambole', 'dry wood': 'Bois sec', 'sandal': 'Santal',
    'cade oil': 'Huile de cade', 'soil tincture': 'Teinture de terre', 'costus': 'Costus', 'camphor': 'Camphre',
    'velvet': 'Velours', 'custard': 'Crème pâtissière', 'bellflower': 'Campanule', 'gourmand accord': 'Accord gourmand',
    'allspice': 'Piment de la Jamaïque', 'cistus incanus': 'Ciste', 'wheat': 'Blé', 'mandarin blossom': 'Fleur de mandarinier',
    'amaretto': 'Amaretto', 'calamus': 'Calamus', 'hyrax': 'Hyraceum', 'pelargonium': 'Pélargonium',
    'nard himalayan': 'Nard de l\'Himalaya', 'mountain air': 'Air de montagne', 'daisy': 'Marguerite', 'algae': 'Algues',
    'spruce': 'Épicéa', 'copahu balm': 'Baume de copahu', 'camelia': 'Camélia', 'brandy': 'Brandy',
    'rain notes': 'Notes de pluie', 'maple': 'Érable', 'timur': 'Poivre de Timut', 'ebony tree': 'Ébène',
    'aloe vera': 'Aloe vera', 'cinammon': 'Cannelle', 'cupcake': 'Cupcake', 'black elder': 'Sureau noir',
    'petitgrain paraguay': 'Petit-grain du Paraguay', 'boronia': 'Boronia', 'sequoia': 'Séquoia',
    'fenugreek': 'Fenugrec', 'celery': 'Céleri', 'gooseberry': 'Groseille à maquereau', 'ash': 'Frêne',
    'cappuccino': 'Cappuccino', 'roasted coffee beans': 'Grains de café torréfiés', 'reseda': 'Réséda',
    'buchu or agathosma': 'Buchu', 'fig nectar': 'Nectar de figue', 'black currant blossom': 'Fleur de cassis',
    'marzipan': 'Pâte d\'amande', 'dahlia': 'Dahlia', 'coffee blossom': 'Fleur de caféier', 'malt': 'Malt',
    'macarons': 'Macarons', 'apricot blossom': 'Fleur d\'abricotier', 'blackcurrant syrup': 'Sirop de cassis',
    'piña colada': 'Piña colada', 'oily notes': 'Notes huileuses', 'night blooming cereus': 'Reine de la nuit',
})

_PREFIX = [(' absolute', 'Absolu'), (' concrete', 'Concrète'), (' essence', 'Essence'), (' oil', 'Huile'),
           (' accord', 'Accord'), (' leaf', 'Feuille'), (' leaves', 'Feuilles'), (' flower', 'Fleur'), (' bark', 'Écorce')]


def _de(word):
    # « de » ou « d' » devant une voyelle / h muet.
    return "d'" if word[:1].lower() in 'aeiouhéèêâîôûœ' else 'de '


def translate(name):
    """Renvoie le nom français d'une note, ou le nom d'origine s'il est inconnu."""
    key = re.sub(r'[-_]+', ' ', name.strip().lower())
    if key in FR:
        return FR[key]
    # « Calabrian bergamot » -> « bergamot », « Madagascar vanilla absolute » -> « vanilla absolute »…
    # « Lavender absolute » -> « Absolu de lavande », « Rose oil » -> « Huile de rose »…
    for suffix, fr in _PREFIX:
        if key.endswith(suffix):
            head = key[: -len(suffix)]
            base = translate(head)
            if head in FR or base.lower() != head:
                low = base[0].lower() + base[1:]
                return f'{fr} {_de(low)}{low}'
    words = key.split()
    for i in range(1, len(words)):
        tail = ' '.join(words[i:])
        if tail in FR:
            return FR[tail]
    return name.strip()
