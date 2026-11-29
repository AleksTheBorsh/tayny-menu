# Картинки-гравюры для пустых мест в PDF (menupdf.js). Конвейер (наш бокс):
#   1) генерация: сюжет THEMES × формат FMT → nano-banana (fal) → raw/<тема>_<w|s|t>.png  ($0.04 шт)
#   2) ./upscale.sh <имя> → ×2 Real-ESRGAN x2plus (fal) → up/<имя>.png  (для печати ≥150 точек/дюйм)
#   3) /tmp/ftvenv/bin/python build.py → ../pdfimg/*.png (navy-чернила, палитра) + ../pdfimg/index.json
#   4) ../deploy_widget.sh — на сайт; админка у клиента получает pdfimg/ своим git pull.
#   ⚠️ nano-banana любит подписывать банки/бутылки — каждую новую картинку смотреть глазами.
# Ключ → сюжет. Какая тема у какой папки — THEME в menupdf.js; ключи там и здесь должны совпадать.
THEMES = {
 'cold':      'a Kamchatka red king crab with sliced wild salmon, a small bowl of salmon roe, a sprig of dill and a lemon wedge',
 'hotapp':    'seared sea scallops in their shells and large shrimp in a cast-iron pan with porcini mushrooms and herbs',
 'salad':     'an elegant plate of fresh salad with crab meat, leafy greens, quinoa, herbs and a young fern frond beside it',
 'soup':      'a steaming bowl of rich fish soup with a wooden spoon, a slice of rye bread and dill',
 'fish':      'a whole wild sockeye salmon and a halibut fillet on a wooden board with lemon, sea salt and herbs',
 'meat':      'a roasted rack of venison on a board with lingonberries, rosemary and a reindeer antler lying beside it',
 'dumplings': 'a bowl of Russian pelmeni dumplings with sour cream and dill, a few raw dumplings and a rolling pin beside it',
 'sides':     'a cast-iron skillet with fried potatoes and wild mushrooms, roasted vegetables and fern shoots',
 'dessert':   'a slice of layered honey cake with honeysuckle berries and lingonberries, a dessert fork and a cup',
 'icecream':  'scoops of homemade ice cream in a glass coupe with wild berries and a sprig of mint',
 'hotdrinks': 'a porcelain teapot and a cup of herbal tea with sea buckthorn berries and orange slices, gentle steam',
 'jam':       'small glass jars of berry jam and honey with cloth lids tied with string, plain jars with NO labels and NO lettering anywhere, a wooden honey dipper, homemade cookies and berries',
 'drinks':    'a glass carafe of berry fruit drink and tall glasses of lemonade with citrus slices, lingonberries and ice',
 'breakfast': 'a stack of thin Russian blini pancakes with sour cream and berry jam, a bowl of porridge and a cup of coffee',
 'kids':      'a cute friendly bear cub sitting and holding a pancake, with a bowl of berries beside him',
 'wine':      'a bottle of wine, two wine glasses and a bunch of grapes with vine leaves',
 'sparkling': 'a bottle of champagne in an ice bucket with two coupe glasses and bubbles',
 'spirits':   'a crystal decanter and two tumbler glasses with ice, a plain round cognac bottle WITHOUT any label or lettering',
 'beer':      'two beer mugs with foam, hops cones and barley ears',
 'cocktails': 'three elegant cocktail glasses with citrus twists, berries and mint',
 'kam1':      'a Kamchatka landscape: a snow-capped volcano above a river valley with fir trees and a little wooden house',
 'kam2':      'a Kamchatka brown bear standing in a rushing river catching a jumping salmon, volcano in the distance',
 'kam3':      'the Pacific coast of Kamchatka with three tall sea rocks, waves, seagulls and sea lions on the stones',
 'kam4':      'a Kamchatka valley of geysers with steam rising between hills and wild flowers in the foreground',
}
STYLE = ('Vintage copperplate engraving illustration, fine detailed etching with cross-hatching and stippling, '
         'monochrome black ink on pure white paper. The drawing is an isolated vignette floating on a plain white '
         'background with generous empty white margins on all sides; nothing touches or is cut off by the edges of the '
         'image. No border, no frame, no text, no letters, no numbers, no signature, no watermark. '
         'Elegant restaurant menu illustration.')
FMT = {'w': ('21:9', 'Wide horizontal composition: the objects are arranged side by side in a low horizontal row.'),
       's': ('1:1',  'Compact centered composition.'),
       't': ('4:5',  'Tall vertical composition, the objects arranged one above another.')}
