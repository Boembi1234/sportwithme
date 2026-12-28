# Prompts der 3D-Bilder in public/art. Neue Bilder mit demselben STYLE erzeugen,
# damit die Serie zusammenpasst. Der Schlüssel kommt vom Proxy der Cloud-Umgebung.
import json, base64, subprocess, sys, os
from concurrent.futures import ThreadPoolExecutor
OUT='set'
STYLE=("Generate one image. A friendly 3D illustration in soft modelling-clay style, like a modern animated film: rounded chunky shapes, matte clay texture with subtle fingerprints, gentle soft studio light from top left, soft contact shadow directly beneath, no outlines. "
 "Strict colour palette, nothing else: deep forest green #0C3B2E, sage green #6D9773, warm bronze #BB8A52, golden yellow #FFBA00, plus white and light grey; natural skin tones. "
 "Background pure plain white #FFFFFF, completely empty, no floor line, no scenery. Absolutely no text, letters, numbers or logos anywhere. ")
A="Leo, a cheerful young man with short dark curly hair and warm brown skin, in a forest green sports shirt with a sage diagonal stripe and forest green shorts"
B="Ben, a cheerful young man with short light-brown hair and fair skin, in a golden yellow sports shirt and bronze shorts"
C="Mia, a cheerful young woman with long dark brown hair in a ponytail with a bronze headband, tan skin, in a sage green sports top and white shorts and golden yellow sneakers"
SCENE="Full body, centered, three-quarter view, generous empty white space around. "
ICON=("Single object icon, centered, seen slightly from above at a three-quarter angle, filling about 60 percent of a square frame, chunky and cute, no person. ")
# Maskottchen (murmel-*): mit den Bildern als Vorlage erzeugt, danach freigestellt
MURMEL=("One original mascot: an ALPINE MARMOT (Marmota marmota), clearly a marmot and not a beaver or bear: squat pear-shaped body, grey-brown and bronze fur, darker brown-grey crown, pale cream muzzle and very puffy cheeks, tiny low-set ears, two long front teeth, short arms, short bushy dark-tipped tail visible at the side. Wears a sage green sweatband. Full body, centred. ")
J = {
 'welcome': SCENE+f"{C}, waving hello with a big smile, a bronze sports bag over her shoulder.",
 'tour-freunde': SCENE+f"Three friends standing together and waving: {A}, holding a floorball stick with a small white perforated plastic ball at his feet; {B}, holding a round black-and-white soccer ball under his arm; {C}, holding a volleyball.",
 'tour-posten': SCENE+f"{A}, jumping with joy, one arm raised holding a smartphone with a blank glowing screen, a floorball stick in the other hand.",
 'tour-naehe': SCENE+f"{B}, holding open a large folded paper map in sage and white, a big bronze location pin floating above the map.",
 'tour-einladen': SCENE+f"{A} and {C} giving each other an enthusiastic high five, both smiling.",
 'tour-sammeln': SCENE+f"{C}, proudly holding open a small booklet full of round bronze and green ink stamps, a golden medal around her neck.",
 'tour-start': SCENE+f"{B}, kneeling on one knee and tying the laces of his golden yellow sneaker, a forest green sports bag next to him, ready to play.",
 'leer-freunde': SCENE+f"{A}, sitting alone on a short forest green stadium bench, waving invitingly as if calling friends to join.",
 'leer-stempel': ICON+"An open empty stamp booklet with faint dashed circles for stamps, a chunky bronze rubber stamp with a forest green handle standing next to it.",
 'leer-kalender': SCENE+f"{C}, holding a large blank sage green calendar page with empty squares, looking curious.",
 'feier': SCENE+f"Three friends celebrating together, lifting a shiny golden trophy: {A}, {B}, {C}. Joyful, mid-cheer.",
 'sport-unihockey': ICON+"A floorball stick with a white plastic blade crossed with a small white perforated plastic floorball.",
 'sport-fussball': ICON+"A classic round soccer ball with black and white pentagon panels.",
 'sport-handball': ICON+"A handball with golden yellow and forest green panels.",
 'sport-volleyball': ICON+"A volleyball with white, golden yellow and sage green curved panels.",
 'sport-eishockey': ICON+"An ice hockey stick with a forest green taped blade and a black rubber puck.",
 'icon-pokal': ICON+"A shiny golden trophy cup with two handles on a forest green base.",
 'icon-megafon': ICON+"A megaphone in golden yellow with a forest green handle.",
 'icon-fernglas': ICON+"A pair of binoculars in forest green with bronze rims.",
 'icon-freunde': ICON+"Two small cute round clay character heads side by side, one sage green, one golden yellow, smiling, no bodies.",
 'icon-team': ICON+"A rounded shield in forest green with a golden yellow star in the middle.",
 'icon-kalender': ICON+"A small desk calendar block in white with a sage green top band and empty squares, a golden yellow round plus badge on its corner.",
 'icon-sprechblase': ICON+"A rounded speech bubble in sage green with three white dots.",
 'icon-pin': ICON+"A map location pin in bronze with a white dot, standing on a small sage green disc.",
 'icon-stempel': ICON+"A chunky rubber stamp with a forest green round handle and a bronze base.",
 'icon-medaille': ICON+"A round golden medal with a forest green and sage striped ribbon.",
 'murmel-pfeift': MURMEL+"Whistling loudly on two fingers of one hand in the mouth, cheeks puffed, other arm waving high, standing on tiptoe.",
 'murmel-jubelt': MURMEL+"Standing upright cheering with both arms up, mouth wide open, front view.",
 'murmel-fragt': MURMEL+"Kind comforting expression, holding out a folded cream towel and a green drinking bottle, soft closed-mouth smile.",
 'murmel-schlaeft': MURMEL+"Asleep, curled up on the ground on a small cream blanket, eyes closed, sweatband slipped over one eye.",
 'murmel-medaille': MURMEL+"Proudly holding a big bronze medal on a green ribbon towards the viewer with both hands, big happy smile.",
}
# icon-medaille entstand mit gemini-3.1-flash-image (generateContent), ein älteres Symbol als Vorlage
def run(name):
    path=f'{OUT}/{name}.png'
    if os.path.exists(path): return name,'skip'
    body=json.dumps({"model":"gemini-2.5-flash-image","prompt":STYLE+J[name],"n":1,"response_format":"b64_json"})
    for attempt in range(2):
        r=subprocess.run(['curl','-sS','-m','180','https://generativelanguage.googleapis.com/v1beta/openai/images/generations','-H','Authorization: Bearer proxy-injected','-H','Content-Type: application/json','--data-binary','@-'],input=body,capture_output=True,text=True)
        try:
            d=json.loads(r.stdout); d=d[0] if isinstance(d,list) else d
            b=d['data'][0]['b64_json']; open(path,'wb').write(base64.b64decode(b)); return name,'ok'
        except Exception as e:
            err=r.stdout[:200]
            if '402' in err or '429' not in err and attempt: return name,'ERR '+err
    return name,'ERR '+r.stdout[:200]
names=sys.argv[1:] or list(J)
with ThreadPoolExecutor(4) as ex:
    for n,s in ex.map(run,names): print(n,s,flush=True)
