import {DEFAULTS,ALL_FIELDS,TATTOO_FIELDS,WARDROBE,ROBOT_OPTIONS,COLORS,HAIRSTYLES,TATTOOS,TATTOO_PLACES,BODY_TYPES,KITS,FELINE_EARS} from '../src/state.mjs';
import {writeFileSync} from 'node:fs';
const fields=Object.fromEntries([...ALL_FIELDS,...TATTOO_FIELDS].map(f=>[f.key,{min:f.min??-100,max:f.max??100}]));
const options={...Object.fromEntries(Object.entries(WARDROBE).map(([k,v])=>[k,v.items.map(([value])=>value)])),
 ...Object.fromEntries(Object.entries(ROBOT_OPTIONS).map(([k,v])=>[k,v.items.map(([value])=>value)])),
 ...Object.fromEntries(Object.entries(COLORS).map(([k,v])=>[k,v.map(([,value])=>value)])),
 bodyType:BODY_TYPES.map(([k])=>k),kit:KITS.map(([k])=>k),deformationMode:['natural','extreme'],head:['human','robot','felinid'],felineEarType:FELINE_EARS.map(([k])=>k),hairstyle:HAIRSTYLES.map(([k])=>k),
 tattoo:TATTOOS.map(([k])=>k),tattooPlace:TATTOO_PLACES.map(([k])=>k),metalType:['titanium','ceramic','brushed'],light:['studio','warm','cool']};
writeFileSync(new URL('./appearance-schema.json',import.meta.url),JSON.stringify({defaults:DEFAULTS,fields,options},null,2)+'\n');
