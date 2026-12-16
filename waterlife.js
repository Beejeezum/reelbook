// Regional discovery entries are independent of the 12 illustrated profile IDs.
// Never assign a checklist index to a saved catch's numeric species field.
const waterlifeSources={
 biscayne:'https://www.nps.gov/bisc/learn/nature/fish.htm',
 animals:'https://www.nps.gov/bisc/learn/nature/animals.htm',
 mammals:'https://www.nps.gov/bisc/learn/nature/mammals.htm',
 mollusks:'https://www.nps.gov/bisc/learn/nature/mollusks.htm',
 snakehead:'https://myfwc.com/wildlifehabitats/profiles/freshwater/snakehead/',
 clown:'https://myfwc.com/wildlifehabitats/profiles/freshwater/clown-knifefish/',
 hoplo:'https://myfwc.com/wildlifehabitats/profiles/freshwater/brown-hoplo/',
 lionfish:'https://myfwc.com/fishing/saltwater/recreational/lionfish/',
 manowar:'https://oceanservice.noaa.gov/facts/portuguese-man-o-war.html',
 shellfish:'https://www.nps.gov/subjects/fishing/shellfishing.htm'
};
const freshGenera=new Set('Amia Ameiurus Notropis Cyprinella Pimephales Ctenopharyngodon Clarias Ictalurus Hemichromis Oreochromis Parachromis Cichlasoma Mayaheros Amphilophus Cichla Tilapia Astronotus Lepisosteus Belonesox Gambusia Heterandria Poecilia Jordanella Fundulus Lucania Floridichthys Cyprinodon Enneacanthus Lepomis Micropterus Pomoxis Erimyzon'.split(' '));
const waterlife=biscayneFishRecords.map(([group,rawName,scientific],i)=>({
 id:'bisc-'+i,name:rawName.replace(/\s*\*/g,'').trim(),scientific,group,kind:'fish',
 freshwater:freshGenera.has(scientific.split(' ')[0]),introduced:rawName.includes('*'),
 source:waterlifeSources.biscayne,sourceLabel:'NPS Biscayne fish checklist',
 note:'Reported in Biscayne National Park, including some connected canals. This record does not establish presence at your location. Source names may be outdated; duplicate names, hybrids and group entries are retained.'
}));
waterlife.push(...[
 ['snakehead','Snakehead (bullseye / presumed goldline)','Channa spp.','Snakeheads','Long dorsal fin; flattened head; tail eyespot. Compare native bowfin.'],
 ['clown','Clown Knifefish','Chitala ornata','Knifefishes','Silver, flat body; long lower fin; dark ringed spots along the rear flank. Young fish may have bars.'],
 ['hoplo','Brown Hoplo','Hoplosternum littorale','Armored catfishes','Rows of bony plates on each side; chin barbels; dark body.']
].map(([key,name,scientific,group,marks])=>({id:key,name,scientific,group,marks,kind:'fish',freshwater:true,introduced:true,source:waterlifeSources[key],sourceLabel:'FWC species profile',note:'South Florida freshwater addition. Compare the source profile; a visual suggestion does not establish species, retention rules or food safety.'})));
const wildlifeEntries=[
 ['manatee','Manatee','Mammals','Broad paddle tail; rounded body; no dorsal fin.','Observe from a distance. Do not approach, touch or feed.',waterlifeSources.animals],
 ['dolphin','Bottlenose dolphin','Mammals','Curved dorsal fin; horizontal tail flukes; surfaces to breathe.','Do not feed, follow or approach.',waterlifeSources.mammals],
 ['turtle','Sea turtle','Reptiles','Shell and paddle-like flippers; surfaces to breathe.','Observe without chasing, touching or blocking its path.',waterlifeSources.animals],
 ['crocodile','American crocodile','Reptiles','Long tapered snout; armored back; tail moves side to side.','Keep well back from the animal and shoreline. Never feed.',waterlifeSources.animals],
 ['jellyfish','Jellyfish','Jellies & relatives','Pulsing bell; trailing tentacles may be hard to see.','Do not touch. A photograph cannot establish whether it will sting.',waterlifeSources.animals],
 ['manowar','Portuguese man-of-war','Jellies & relatives','Blue-purple floating bladder with a crest and trailing tentacles.','Do not touch, including stranded animals. A siphonophore colony, rather than a true jellyfish.',waterlifeSources.manowar],
 ['crab','Crabs','Crustaceans','Broad hard body; paired claws; legs extend sideways.','Compare species before handling; claws can pinch. Harvest rules depend on species and place.',waterlifeSources.shellfish],
 ['shrimp','Shrimp','Crustaceans','Slender segmented body; long antennae; fan-shaped tail.','A group-level match only. Check collection and bait rules.',waterlifeSources.animals],
 ['lobster','Spiny lobster','Crustaceans','Long thick antennae; spiny body; lacks the large claws of a Maine lobster.','Check species, season, measurement and local collection restrictions.',waterlifeSources.animals],
 ['octopus','Caribbean reef octopus','Mollusks','Eight arms; rounded mantle; can change color and texture.','Observe in place. Do not reach into a hole or grab an animal.',waterlifeSources.mollusks],
 ['squid','Caribbean reef squid','Mollusks','Long mantle; side fins; arms grouped at the head.','Compare from a distance; this is a broad visual suggestion.',waterlifeSources.mollusks],
 ['seahare','Sea hares','Mollusks','Soft crawling body with folded side flaps and ear-like projections.','Do not touch or remove from the water.',waterlifeSources.mollusks],
 ['seaslug','Sea slugs & nudibranchs','Mollusks','Small soft crawling animals; some have frilled backs or bright markings.','Species-level identification may require a specialist. Observe in place.',waterlifeSources.mollusks],
 ['conch','Conchs & marine snails','Mollusks','Single coiled shell; a living animal may extend a muscular foot.','Observe in place. An empty-looking shell may still be occupied.',waterlifeSources.mollusks],
 ['bivalve','Clams, oysters & scallops','Mollusks','Two hinged shell halves; oysters may form attached clusters.','Do not infer edibility or collection permission from an ID.',waterlifeSources.shellfish]
];
waterlife.push(...wildlifeEntries.map(([id,name,group,marks,note,source])=>({id,name,group,marks,note,source,sourceLabel:'Official reference',kind:'wildlife',scientific:'Group-level discovery entry',freshwater:false})));
function waterlifeHazard(f){
 if(f.id==='manowar'||f.id==='jellyfish')return 'Keep clear of tentacles; do not touch.';
 if(f.id==='crocodile')return 'Keep your distance. Never approach or feed.';
 if(/lionfish|scorpionfish/i.test(f.name+' '+f.group))return 'Possible venomous spines. Do not handle an unidentified fish.';
 if(/ray|skate|shark|sawfish/i.test(f.group))return 'Observe from a distance. Check protected-species and safe-release guidance.';
 if(/catfish|bullhead|toadfish|stargazer|puffer|porcupine/i.test(f.group))return 'Do not handle or eat an unidentified animal. Spines, bites or toxins may be a concern.';
 return '';
}
let waterlifeQuery='',waterlifeFilter='all',waterlifeLimit=40;
function waterlifeResults(q=waterlifeQuery,filter=waterlifeFilter){
 q=q.trim().toLowerCase();
 return waterlife.filter(f=>(filter==='all'||filter==='fish'&&f.kind==='fish'||filter==='fresh'&&f.freshwater||filter==='wildlife'&&f.kind==='wildlife'||filter==='caution'&&waterlifeHazard(f))&&[f.name,f.scientific,f.group,f.marks||''].join(' ').toLowerCase().includes(q));
}
function openWaterlife(){
 pop('<div class=eyebrow>South Florida discovery</div><h2>What’s in the water?</h2><p>Fish, freshwater canal finds and other wildlife. Browse '+waterlife.filter(f=>f.kind==='fish').length+' fish checklist entries and '+wildlifeEntries.length+' wildlife groups. This is a starting checklist, not every species in South Florida.</p><label for=waterlifeSearch>Search names, groups or identifying features</label><input id=waterlifeSearch type=search placeholder="Try lionfish, snapper, crab…" value="'+esc(waterlifeQuery)+'" oninput="waterlifeQuery=this.value;waterlifeLimit=40;renderWaterlife()"><div class="filters waterlifeFilters">'+[['all','All waterlife'],['fish','Fish checklist'],['fresh','Freshwater & canals'],['wildlife','Other wildlife'],['caution','Keep clear']].map(([k,t])=>btn(t,"setWaterlifeFilter('"+k+"')",k===waterlifeFilter?'on':'outline')).join('')+'</div><p id=waterlifeCount role=status></p><div id=waterlifeResults></div><p class=fine>Fish names retain NPS source spellings. Some entries are duplicates, hybrids or species groups. A checklist record is not a photo ID, a fishing target, permission to collect, or advice to eat it. Freshwater & canals is a browsing subset; some fish also enter brackish or marine water.</p>'+link(waterlifeSources.biscayne,'NPS source checklist')+' '+btn('Download checklist CSV','downloadWaterlife()','outline'));
 renderWaterlife();
}
function setWaterlifeFilter(k){waterlifeFilter=k;waterlifeLimit=40;openWaterlife()}
function renderWaterlife(){
 const found=waterlifeResults();$('#waterlifeCount').textContent=found.length+' matching entries';
 $('#waterlifeResults').innerHTML=found.slice(0,waterlifeLimit).map(f=>'<button class=waterlifeRow onclick="waterlifeDetail(\''+f.id+'\')"><span><strong>'+esc(f.name)+'</strong><small>'+esc(f.group)+(f.introduced?' · Introduced in source':'')+'</small></span>'+ic('arrow')+'</button>').join('')+(found.length>waterlifeLimit?btn('Show more','waterlifeLimit+=40;renderWaterlife()','outline wide'):'')+(found.length?'':'<p>No checklist match. Other species are possible.</p>');
}
function waterlifeDetail(id){
 const f=waterlife.find(f=>f.id===id);if(!f)return;
 const core=fish.findIndex(c=>c.name.toLowerCase()===f.name.toLowerCase());
 const lion=/lionfish/i.test(f.name),hazard=waterlifeHazard(f);
 pop('<div class=eyebrow>'+esc(f.kind==='fish'?'Fish checklist entry':f.group)+'</div><h2>'+esc(f.name)+'</h2><p><i>'+esc(f.scientific)+'</i></p>'+(hazard?'<div class=notice>'+esc(hazard)+'</div>':'')+(lion?'<h3>Look from a distance</h3><p>Striped body, broad fan-like side fins and long separate dorsal spines. A photo may not distinguish the two invasive lionfish species.</p>':f.marks?'<h3>Features to compare</h3><p>'+esc(f.marks)+'</p>':'<p>Detailed identification marks and reference images are not yet curated for this checklist entry.</p>')+'<p>'+esc(f.note)+'</p>'+link(lion?waterlifeSources.lionfish:f.source,lion?'FWC lionfish reference':f.sourceLabel)+(core>=0?'<p>'+btn('Open illustrated fish profile','detail('+core+')','solid')+'</p>':'<p>Retention, size, collection and consumption guidance have not been verified for this entry.</p>')+btn(f.kind==='fish'?'Log this catch':'Log a sighting',"logWaterlife('"+f.id+"')",'solid')+btn('Back to waterlife','openWaterlife()','outline'));
}
function waterlifeCSV(){
 const quote=v=>'"'+String(v??'').replaceAll('"','""')+'"';
 return [['Name','Scientific name as recorded','Source group','Entry type','Source URL','Limitations'],...waterlife.map(f=>[f.name,f.scientific,f.group,f.kind,f.source,f.note])].map(row=>row.map(quote).join(',')).join('\r\n');
}
function downloadWaterlife(){
 const url=URL.createObjectURL(new Blob([waterlifeCSV()],{type:'text/csv;charset=utf-8'}));download(url,'Reelbook-South-Florida-waterlife-checklist.csv');setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function logWaterlife(id){
 const f=waterlife.find(f=>f.id===id);if(!f)return;
 entry(true);const form=$('#record');form.elements.speciesLabel.value=f.name;
 form.elements.result.value=f.kind==='fish'?'0':'3';
 $('.inside h2').textContent=f.kind==='fish'?'Log waterlife catch':'Log wildlife sighting';
}
