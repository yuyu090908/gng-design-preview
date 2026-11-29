import json
STY=" Ultra-photorealistic high-end glamour nightlife editorial photograph, 85mm f/1.8, cinematic low-key lighting with deep shadows, warm crimson, violet and champagne-gold practical lights, glossy skin highlights, soft film grain, seductive premium late-night mood, luxury adult nightlife magazine aesthetic."
WIDE=" Wide 16:9 composition: subject placed on the right third, the left 45% kept as dark quiet negative space for website text."
ADULT=" Clearly adult fictional woman aged 25 to 35 with mature facial features and grown-up makeup, confident alluring expression, realistic skin texture with visible pores, anatomically correct hands with five fingers, natural eyes and teeth."
ADULTS=" Every woman is a clearly adult fictional model aged 25 to 35 with mature facial features and grown-up makeup, each with a distinctly different face, realistic skin texture with visible pores, anatomically correct hands with five fingers."
LINE=" Luxury nightlife casting-style studio portrait, waist-up, glossy black background with soft golden bokeh particles and a thin elegant gold light arc, soft frontal beauty light with warm rim light on the hair, premium retouching with realistic skin, subtle alluring smile and direct eye contact."
NEG=" No nudity, no exposed nipples or genitals, no sexual act, no explicit pose, no childlike or teenage features, no school uniform, no text, no letters, no logos, no signage, no watermark, no crown, no plastic skin, no extra fingers, no resemblance to any real person or celebrity."
W={
1:"a woman with long straight glossy black hair, East Asian, sharp elegant eyes, poised and mature, wearing a dove-grey satin wrap dress with a deep V neckline",
2:"a woman with loose dark-brown curls, East Asian, soft warm smile, wearing an ivory satin blouse unbuttoned to a low V with a black pencil skirt",
3:"a woman with an ash-brown long bob, East Asian, cool knowing gaze, wearing a black velvet off-the-shoulder dress",
4:"a woman with long honey-blonde waves, European, radiant glamorous look, wearing an emerald satin slip dress with thin straps",
5:"a woman with long burgundy hair, Southeast Asian, sultry gaze, wearing a red sequin mini dress",
6:"a woman with a platinum-ash bob, East Asian, edgy fashion-model look, wearing a silver metallic halter-neck dress",
7:"a woman with black hair in a low elegant updo with loose face-framing strands, East Asian, refined sensual look, wearing a champagne-gold lace bodycon dress",
8:"a woman with a sleek chocolate-brown high ponytail, Latina, bright confident smile, wearing a black one-shoulder mini dress",
9:"a woman with milk-tea beige shoulder-length hair, East Asian, sweet but mature look, wearing a lavender satin camisole dress",
10:"a woman with long copper-red waves, European, sultry look, wearing a navy dress with a deep plunging neckline",
11:"a woman with very long black hair, South Asian, striking dark eyes, wearing a wine-red velvet wrap dress",
12:"a woman with a greige wolf-cut hairstyle, East Asian, cool and sexy, wearing a black bustier dress with a leather jacket draped over her shoulders",
}
out={}
for i,d in W.items():
    out[f"lineup-{i:02d}"]=("3:4","Vertical 3:4 portrait of "+d+"."+LINE+ADULT+NEG)
def trio(a,b,c): return "Three different adult women standing side by side, evenly spaced, waist-up, filling the frame: on the left "+W[a]+"; in the center "+W[b]+"; on the right "+W[c]+"."+LINE+ADULTS+" Wide 16:9 composition, the three women spread across the full width."+NEG
out["lineup-trio-a"]=("16:9",trio(1,2,3))
out["lineup-trio-b"]=("16:9",trio(4,5,6))
out["lineup-trio-c"]=("16:9",trio(8,1,4))
S=lambda scene,ppl=ADULT: ("16:9",scene+STY+WIDE+ppl+NEG)
out["home-sensual"]=S("A breathtaking rooftop bar high above a glittering night metropolis inspired by Tokyo and Bangkok: a woman with long dark wavy hair in a black backless satin gown leans on the glass railing and looks back over her bare shoulder toward the camera; behind her a second woman with blonde hair in a red slip dress holds a champagne glass, slightly out of focus; city lights bokeh and wet reflective rooftop.",ADULTS)
out["lounge-portrait-s"]=("3:4","Vertical 3:4 glamour portrait of a woman with glossy chestnut hair in soft waves, East Asian, wearing an off-the-shoulder red satin gown with a high thigh slit, seated on a black velvet sofa with legs elegantly crossed, gazing directly at the camera with a confident smile, crystal chandelier glow behind her in a luxury evening lounge."+STY+ADULT+NEG)
out["lounge-welcome-s"]=("4:3","Horizontal 4:3 photograph: at the dark entrance of an ultra-luxury evening lounge, a woman with a sleek black bob wearing a fitted black dress with sheer lace sleeves turns back toward the camera and beckons invitingly with one hand, velvet curtains and warm golden light behind her."+STY+ADULT+NEG)
out["genre-soap-s"]=S("A luxurious black marble bathroom filled with soft steam and warm amber light: a woman with wet dark hair wearing a loosely tied white satin bathrobe lifts her hair with one hand and glances over her shoulder toward the camera, droplets on marble, candles and gold fixtures.")
out["genre-luxury-s"]=S("A five-star hotel suite at night with floor-to-ceiling windows over a glittering skyline: a woman with long ash-blonde hair in a champagne silk slip dress and sheer black stockings with heels sits on the edge of the bed, leaning back on one hand and gazing at the camera, sheer curtains glowing.")
out["genre-casual-s"]=S("A stylish compact hotel room washed in red and pink neon light from the window: a woman with a pink-brown long bob in a black mini dress leans against the door, holding her high heels in one hand with a playful smile toward the camera.")
out["domestic-s"]=S("A high-floor window overlooking Tokyo at night with the city lights reflected in the glass: a woman with long black hair in a deep-red satin robe-style wrap dress stands by the window and turns back toward the camera with a soft knowing smile, her reflection visible in the glass.")
out["theme-encounter-s"]=S("A dim intimate cocktail bar counter lit by amber lamps: an adult man in a dark suit and a woman with caramel-highlighted wavy hair in an off-the-shoulder black dress lean close together, foreheads almost touching, her hand resting on his near two cocktail glasses, a charged romantic moment.", " Both are clearly adults aged 25 to 40 with mature features."+" Realistic skin, anatomically correct hands.")
out["theme-wellness-s"]=S("A deep red satin chaise in a dark luxurious room: a woman with sleek dark-auburn hair in a black satin corset-top evening dress reclines elegantly holding a crystal glass of amber liqueur, a playful confident smile toward the camera, small gold glass bottles on a side table.")
H={
"page-area":"a vintage world map spread across a dark desk with a brass compass and a perfume bottle; a woman with dark wavy hair in a fitted wine-red dress perches on the desk edge, legs crossed in stiletto heels, looking at the camera",
"page-guide":"a lamp-lit private library with leather books; a woman with honey-brown hair in an emerald satin dress lounges on a velvet sofa holding a champagne coupe and smiling at the camera",
"page-faq":"a dark lounge with tall backlit bookshelves; a woman with a sleek black ponytail in a black halter dress leans against the shelves, one hand on a book, glancing sideways at the camera",
"page-search":"a penthouse window overlooking a glittering night city; a woman with platinum-blonde hair in a silver satin dress looks through vintage opera glasses toward the city, then glances back",
"page-about":"a dark writing desk with a fountain pen, wax seal and red ribbon; a woman with copper-brown hair in a black velvet plunging-neck dress holds a sealed envelope near her red lips, looking at the camera",
"page-experience":"a luxury hotel corridor at night with a vintage travel trunk; a woman with dark-brown curly hair in a short gold sequin dress sits on the trunk with legs crossed, a travel ticket in hand, smiling at the camera",
"page-contact":"an elegant dark lounge with a vintage gold telephone; a woman with long black hair in a cobalt-blue satin slip dress holds the receiver to her ear and smiles playfully at the camera",
"page-404":"a misty narrow cobblestone alley at night with warm lanterns; a woman with long auburn hair in a black trench coat over a red dress, walking away in heels, looks back over her shoulder at the camera",
}
for k,v in H.items(): out[k+"-s"]=S(v[0].upper()+v[1:]+".")
C={
"thailand":"a Bangkok rooftop sky bar with the river and skyscrapers glowing below; a woman with long dark wavy hair in a gold halter mini dress",
"korea":"a narrow Seoul nightlife alley with glowing warm lights and wet pavement; a woman with a sleek light-brown bob in a black leather mini skirt and cropped satin top",
"taiwan":"a Taipei rooftop at night with the illuminated tall tower in the distance; a woman with long chestnut hair in a red qipao-inspired satin mini dress with a side slit",
"vietnam":"a Saigon riverside rooftop bar with lanterns; a woman with long straight black hair in a white silk slip dress with a high slit",
"philippines":"a tropical resort infinity pool bar at night with palm trees and glowing water in Manila Bay; a woman with dark wet wavy hair in an elegant black one-piece swimsuit with a sheer sarong, sitting on the pool edge",
"cambodia":"a stylish Phnom Penh rooftop lounge with warm lanterns and the river at night; a woman with long caramel-highlighted hair in an emerald silk wrap dress",
"indonesia":"a Bali beach club at night with torches, a glowing pool and the ocean; a woman with sun-kissed long brown hair in a white crochet beach dress over a bikini, holding a cocktail",
"singapore":"a Marina Bay rooftop infinity pool at night with the skyline lights; a woman with a sleek black high ponytail in a metallic gold swimsuit with a sheer cover-up, leaning on the pool edge",
"malaysia":"a Kuala Lumpur sky bar with the twin towers glowing; a woman with long dark-auburn hair in a sapphire-blue sequin gown with a thigh slit",
"germany":"a Berlin underground techno club with red strobe haze and industrial concrete; a woman with platinum-blonde short hair in a black latex-look bodycon mini dress and leather jacket",
"myanmar":"an elegant Yangon colonial-style hotel bar at night with warm lamps and the golden pagoda glowing far away; a woman with long glossy black hair in a deep-purple satin evening gown",
"mongolia":"a modern Ulaanbaatar lounge with a wall of windows showing the city lights; a woman with long straight dark hair in a black velvet bodycon dress with a faux-fur stole",
"laos":"a riverside lounge on the Mekong at dusk with lanterns; a woman with long wavy dark hair in a terracotta silk slip dress, holding a glass of wine",
"uzbekistan":"a luxury Tashkent hotel bar with turquoise mosaic tiles and warm gold light; a woman with long dark-brown waves in a teal satin off-the-shoulder gown",
}
for k,v in C.items(): out["country-"+k+"-s"]=S(v[0].upper()+v[1:]+", looking at the camera with an alluring smile.")
out["community-s"]=S("A rooftop terrace party at night above a glittering city: a group of stylish adult friends toast champagne, centered on two glamorous women (one with long red hair in a black slip dress, one with a sleek dark bob in a gold mini dress) laughing toward the camera, two men in dark suits partly visible.", " Everyone is a clearly adult fictional person aged 25 to 40 with mature features, realistic skin, anatomically correct hands.")
json.dump(out,open('/home/claude/scripts/prompts51.json','w'),ensure_ascii=False,indent=0)
print(len(out), max(len(v[1]) for v in out.values()))
