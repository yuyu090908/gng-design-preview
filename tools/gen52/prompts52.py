import json
STY=" Ultra-photorealistic high-end glamour nightlife editorial photograph, 85mm f/1.8, cinematic low-key lighting with deep shadows, warm crimson, violet and champagne-gold practical lights, glossy skin highlights, soft film grain, seductive premium late-night mood, luxury adult nightlife magazine aesthetic."
WIDE=" Wide 16:9 composition: subject placed on the right third, the left 45% kept as dark quiet negative space for website text."
CARD=" Horizontal 4:3 composition with the woman's face and upper body in the center-upper area, rich background atmosphere, suitable as a small website card thumbnail."
ADULT=" Clearly adult fictional woman aged 25 to 35 with mature facial features and grown-up makeup, a unique face unlike any previous model, confident alluring expression, realistic skin texture with visible pores, anatomically correct hands with five fingers, natural eyes and teeth."
NEG=" No nudity, no exposed nipples or genitals, no sexual act, no explicit pose, no childlike or teenage features, no school uniform, no text, no letters, no logos, no signage, no readable screens, no watermark, no plastic skin, no extra fingers, no resemblance to any real person or celebrity."
out={}
W=lambda s: ("16:9", s+STY+WIDE+ADULT+NEG)
C=lambda s: ("4:3", s+STY+CARD+ADULT+NEG)
out["new-arrivals"]=W("A rain-slicked neon street at night just after rain: a woman with long glossy chestnut hair in a shimmering champagne sequin mini dress steps out of a black taxi, one heel on the wet pavement, and glances back over her shoulder at the camera, neon reflections and bokeh everywhere.")
out["overseas-night"]=W("A luxurious first-class airport lounge at night with floor-to-ceiling windows showing runway lights and a parked jet: a woman with a sleek dark-brown bob wearing an open beige trench coat over a black satin slip dress turns from the window with a glass of champagne and a knowing smile.")
out["cat-misc"]=W("An intimate jazz bar at night with a grand piano lit by a warm spotlight: a woman with long wavy black hair in a deep-emerald velvet off-the-shoulder dress sits at the bar counter, chin resting on her hand, smiling at the camera.")
out["page-guide"]=W("A cozy dark library lounge: a woman with honey-blonde hair in a loose low bun wearing a black silk blouse with an open neckline lounges on a velvet sofa, an open leather notebook and a folded city map on her lap, looking up at the camera with a warm smile.")
out["page-policy"]=W("An elegant dark executive desk with a brass lamp: a woman with sleek auburn hair and stylish thin-framed glasses in a fitted black blazer dress with a deep V neckline signs a document with a fountain pen, glancing up at the camera.")
G={
"domestic":"a narrow Kyoto stone alley at night lit by paper lanterns; a woman with a chic black bob in a modern wine-red satin wrap dress",
"genre-soap":"a Japanese modern spa bathroom with a cypress-wood bath and soft steam; a woman with damp dark hair in a loosely tied ivory satin robe smiling through the steam",
"genre-luxury":"a plush five-star hotel corridor at night; a woman with long platinum-blonde waves in a black backless gown holding a room key card, looking back over her shoulder",
"genre-casual":"a mirrored elevator washed in pink and blue neon; a woman with a high glossy black ponytail in a red bodycon mini dress leaning against the mirror wall",
"genre-lounge":"a glittering champagne tower in a luxury lounge; a woman with caramel-blonde curls in a gold sequin gown raising a coupe glass in a toast",
"theme-encounter":"inside a luxury car at night with city lights streaking past; an adult couple laughing together, the woman with long dark-red hair in a black satin dress in the passenger seat",
"theme-wellness":"a hotel bar counter with amber lighting; a woman with sleek copper hair in a black halter dress holding a ruby-red cocktail to her lips",
"theme-guide":"a stylish night cafe with warm bulbs; a woman with shoulder-length ash-brown hair in a cream knit off-shoulder top and a leather mini skirt, softly lit by her phone held low (screen not visible)",
}
for k,v in G.items(): out["card-"+k]=C(v[0].upper()+v[1:]+", looking at the camera with an alluring smile.")
R={
"japan":"the Dotonbori canal in Osaka at night with glowing reflections (no readable signs); a woman with long straight black hair in a white satin slip dress on the riverside",
"thailand":"a dinner cruise on the Chao Phraya river at night with temples glowing on the bank; a woman with long dark wavy hair in a fuchsia silk dress at the deck rail",
"korea":"a terrace overlooking the Han River bridges glowing at night; a woman with a soft brown layered cut in a black off-shoulder mini dress",
"taiwan":"the red-lantern stone stairs of Jiufen at night; a woman with long chestnut hair in a teal satin qipao-inspired dress with a side slit",
"vietnam":"a rooftop bar above the Hanoi old quarter at night; a woman with long black hair in a gold silk slip dress",
"philippines":"a Cebu beach bar with torches and the sea at night; a woman with sun-kissed wavy hair in a white linen cover-up over a black bikini, holding a coconut cocktail",
"cambodia":"lively Pub Street in Siem Reap at night with warm string lights (no readable signs); a woman with dark wavy hair in a coral wrap mini dress",
"indonesia":"a Jakarta sky bar with the glittering city below; a woman with sleek black hair in a silver sequin halter dress",
"singapore":"the Clarke Quay riverside at night with colorful reflections; a woman with a glossy dark bob in an emerald satin mini dress",
"malaysia":"a colonial-style hotel bar in Penang with ceiling fans and warm lamps; a woman with long brown waves in an ivory lace bodycon dress",
"germany":"the Hamburg harbor at night with cranes and city lights reflecting on the water; a woman with short platinum hair in a black leather jacket over a red slip dress",
"myanmar":"a Mandalay hotel terrace at dusk with lanterns and distant pagodas; a woman with long glossy black hair in a sapphire satin gown",
"mongolia":"a luxurious modern lounge with a felt-yurt inspired interior and warm firelight; a woman with long straight dark hair in a burgundy velvet dress with a faux-fur wrap",
"laos":"the Luang Prabang night market glowing with lanterns; a woman with long wavy dark hair in a mustard silk wrap dress",
"uzbekistan":"the illuminated Registan of Samarkand at night in the background; a woman with long dark-brown hair in a deep-violet satin gown with an open back, looking over her shoulder",
}
for k,v in R.items(): out["card-region-"+k]=C(v[0].upper()+v[1:]+", looking at the camera with an alluring smile.")
json.dump(out,open('prompts52.json','w'),ensure_ascii=False,indent=0)
keys=list(out); reqs=[]
for i,k in enumerate(keys):
    for c in (0,1): reqs.append({"index":i*2+c,"params":{"model":"gpt_image_2_6","prompt":out[k][1],"aspect_ratio":out[k][0]}})
b={"keys":keys}
for n in range(0,len(reqs),12): b[f"b{n//12}"]={"requests":reqs[n:n+12]}
json.dump(b,open('batch52.json','w'),separators=(',',':'))
print(len(keys),len(reqs),[k for k in b if k!='keys'])
