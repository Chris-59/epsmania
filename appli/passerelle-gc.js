/* Passerelle (EPS Mania) : correcteur Grammalecte dans un « worker », sur l'appareil.
   Grammalecte 2.3.0, licence GNU GPL v3, https://grammalecte.net (voir grammalecte/LISEZ-MOI.txt). */
"use strict";
const B="grammalecte/";
["graphspell/helpers.js","graphspell/str_transform.js","graphspell/char_player.js","graphspell/lexgraph_fr.js","graphspell/ibdawg.js","graphspell/spellchecker.js","text.js","graphspell/tokenizer.js","fr/conj.js","fr/mfsp.js","fr/phonet.js","fr/cregex.js","fr/gc_options.js","fr/gc_functions.js","fr/gc_rules.js","fr/gc_rules_graph.js","fr/gc_engine.js"].forEach(f=>importScripts(B+f+"?v=230"));
let pret=false,SC=null;
function simple(m){m=String(m||"");const q=m.match(/[“«]\s*([^”»]+?)\s*[”»]/);
 if(/devrait être un verbe/.test(m))return "Ce mot ne va pas ici : on attend sans doute un verbe.";
 if(/accord|pluriel|singulier|féminin|masculin/i.test(m)){const g=(m.match(/féminin|masculin/)||[""])[0],n=(m.match(/pluriel|singulier/)||[""])[0];
  if(!g&&!n)return "Vérifie l'accord de ce mot avec le mot dont il dépend.";
  return "Vérifie l'accord : ce mot devrait peut-être être au "+[g,n].filter(Boolean).join(" ")+"."}
 if(/Confusion|homonyme|probable/i.test(m))return "Attention, ce mot ressemble à un autre : vérifie le sens.";
 if(/onjugaison|personne|\bverbe/i.test(m))return "Vérifie la conjugaison de ce verbe.";
 return m}
function init(){if(pret)return;conj.init(helpers.loadFile(B+"fr/conj_data.json"));phonet.init(helpers.loadFile(B+"fr/phonet_data.json"));mfsp.init(helpers.loadFile(B+"fr/mfsp_data.json"));
 gc_engine.load("JavaScript","aHSL",B+"graphspell/_dictionaries");SC=gc_engine.getSpellChecker();
 gc_engine.setOptions(new Map([["apos",false],["typo",false],["html",false],["md",false],["esp",false],["nbsp",false]]));pret=true}
onmessage=e=>{const {id,texte}=e.data||{};try{init();const out=[];let off=0;
 for(const para of String(texte||"").split("\n")){if(para.trim()){
  const gr=[];for(const x of gc_engine.parse(para,"FR",false,null,false)||[]){gr.push([x.nStart,x.nEnd]);out.push({i:off+x.nStart,l:x.nEnd-x.nStart,msg:simple(x.sMessage),sugg:(x.aSuggestions||[]).slice(0,4),type:"gram",src:"gl"})}
  for(const x of SC.parseParagraph(para)||[]){if(gr.some(g=>g[0]<x.nEnd&&x.nStart<g[1]))continue;let sg=[];try{for(const L of SC.suggest(x.sValue,5)){sg.push(...L.filter(w=>!/[A-Z]/.test(w.slice(1))&&w.length>1));if(sg.length>=4)break}}catch(er){}out.push({i:off+x.nStart,l:x.nEnd-x.nStart,msg:"Ce mot n'est pas dans le dictionnaire.",sugg:sg.slice(0,4),type:"orth",src:"gl"})}}
  off+=para.length+1}
 postMessage({id,res:out})}catch(err){postMessage({id,err:String(err&&err.message||err)})}};
