let instanceCount = 0;
const mounted = new WeakMap();

/** Render a family dataset; species points expose data-species-id for application tooltips. */
export function renderPhylogram(container, dataset, options = {}) {
  if (!container || !dataset || !dataset.baum || !Array.isArray(dataset.gruppen)) {
    throw new TypeError('A container and a valid family dataset are required.');
  }
  mounted.get(container)?.destroy();
  const document = container.ownerDocument;
  const d = structuredClone(dataset), ns = 'http://www.w3.org/2000/svg';
  // Die Voreinstellungen erhalten die bisherige Mohoidae-Darstellung.
  const darstellung={inselbeschriftung:'bogen',inselUeberstand:20,zeitschritt:2,punktLinienOffset:2.12,punktLinienFallback:3.15,achsenFarbe:'#8293c4',gattungsTextVersatz:true,...d.darstellung};
  const svg = document.createElementNS(ns, 'svg');
  const prefix = 'phylogram-' + (++instanceCount) + '-';
  svg.setAttribute('viewBox', '0 70 1200 785');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', d.label || 'Stammbaum');
  if (/^#[0-9a-f]{6}$/i.test(darstellung.achsenFarbe)) svg.style.setProperty('--phylogram-axis-color',darstellung.achsenFarbe);
  container.classList.add('phylogram-view');
  container.replaceChildren(svg);
  let resizeObserver = null;
  let fitFrame = 0, destroyed = false;
  const artwork = document.createElementNS(ns, 'g');
  artwork.setAttribute('class', 'phylogram-artwork');
  svg.appendChild(artwork);
  const cx=600, cy=605, r=425, outer=486.25, artenRadius=438.125;
  const erweiterung=0.40, startWinkel=Math.PI+erweiterung, endWinkel=-erweiterung;
  const winkelUmfang=startWinkel-endWinkel;
  const element=(name,attrs,parent=artwork)=>{const el=document.createElementNS(ns,name);for(const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);parent.appendChild(el);return el};
  const polar=(radius,angle)=>({x:cx+radius*Math.cos(angle),y:cy-radius*Math.sin(angle)});
  const path=(v,attrs={})=>element('path',{d:v,fill:'none',...attrs});
  const point=(p)=>`${p.x.toFixed(2)} ${p.y.toFixed(2)}`;
  function arc(radius,a,b,attrs={}) {const p=polar(radius,a),q=polar(radius,b),gross=a-b>Math.PI?1:0;return path(`M ${point(p)} A ${radius} ${radius} 0 ${gross} 1 ${point(q)}`,attrs)}
  function band(inner,outer,a,b,attrs={}) {let p=polar(outer,a),q=polar(outer,b),s=polar(inner,b),t=polar(inner,a),gross=a-b>Math.PI?1:0;const innen=inner===0?`L ${cx} ${cy}`:`L ${point(s)} A ${inner} ${inner} 0 ${gross} 0 ${point(t)}`;return path(`M ${point(p)} A ${outer} ${outer} 0 ${gross} 1 ${point(q)} ${innen} Z`,attrs)}
  function label(x,y,text,attrs={}){let el=element('text',{x,y,class:'svg-text',...attrs});el.textContent=text;return el}
  let beschriftungId=0;
  function bogenLabel(radius, start, ende, text, attrs={}) {
    const id=`${prefix}beschriftung-${++beschriftungId}`;
    const p=polar(radius,start),q=polar(radius,ende);
    path(`M ${point(p)} A ${radius} ${radius} 0 ${start-ende>Math.PI?1:0} 1 ${point(q)}`,{id,stroke:'none'});
    const zeile=element('text',{'text-anchor':'middle','dominant-baseline':'middle',...attrs});
    const textPfad=element('textPath',{href:`#${id}`,startOffset:'50%'},zeile);
    textPfad.textContent=text;
    return zeile;
  }
  // Ereignisbänder und Zeitlinien sind unabhängig voneinander positioniert.
  band(0,r,startWinkel,endWinkel,{fill:'#12173a'});
  d.ereignisse.forEach(e=>{
    const mitte=r*(d.alter-e.alter)/d.alter;
    const breite=r*(e.breite ?? 0.65)/d.alter;
    const innen=Math.max(0,mitte-breite/2), aussen=Math.min(r,mitte+breite/2);
    if(aussen>innen) {
      // Der Abschluss liegt auf einer zur Grundlinie parallelen Geraden.
      // Innen- und Außenkante setzen ihren jeweiligen Kreisbogen bis dorthin fort.
      const tiefe=Math.min(darstellung.inselUeberstand,innen*0.95);
      const aussenStart=startWinkel+Math.asin(tiefe/aussen);
      const innenStart=startWinkel+Math.asin(tiefe/innen);
      const pa=polar(aussen,aussenStart), pb=polar(aussen,endWinkel);
      const pc=polar(innen,endWinkel), pd=polar(innen,innenStart);
      const grossA=aussenStart-endWinkel>Math.PI?1:0;
      const grossI=innenStart-endWinkel>Math.PI?1:0;
      path(`M ${point(pa)} A ${aussen} ${aussen} 0 ${grossA} 1 ${point(pb)} L ${point(pc)} A ${innen} ${innen} 0 ${grossI} 0 ${point(pd)} Z`,{fill:e.farbe ?? '#292f5b',class:'inselflaeche'});
    }
  });
  d.skala.forEach(time=>{
    const radius=r*(d.alter-time)/d.alter;
    if(radius>0 && time%darstellung.zeitschritt===0) arc(radius,startWinkel,endWinkel,{stroke:'#536090','stroke-width':'0.7',opacity:'0.8',class:'zeitkreis'});
  });
  // Die Gruppenflächen liegen über den Zeitkreisen und unter den Stammbaumlinien.
  const gruppenHintergrund=element('g',{});
  const hoverVerlaeufe=element('defs',{});
  let hoverVerlaufIndex=0;
  function hoverFarbe(farbe,innen,aussen,nurPunktiert){
    if(!nurPunktiert) return farbe;
    const id=`${prefix}hover-verlauf-${++hoverVerlaufIndex}`;
    const gradient=element('radialGradient',{id,gradientUnits:'userSpaceOnUse',cx,cy,r:aussen},hoverVerlaeufe);
    element('stop',{offset:`${100*innen/aussen}%`,'stop-color':farbe,'stop-opacity':'0'},gradient);
    element('stop',{offset:'100%','stop-color':farbe,'stop-opacity':'1'},gradient);
    return `url(#${id})`;
  }
  const abschlussLinie=path('',{stroke:'#536090','stroke-width':'2'});
  // Beschriftungen folgen der Schräge der jeweiligen radialen Abschlusslinie.
  const achsenNeigung=erweiterung*180/Math.PI;
  function achsenLabel(x,y,inhalt,links,attrs={}){
    label(x,y,inhalt,{...attrs,transform:`rotate(${links?-achsenNeigung:achsenNeigung} ${x} ${y})`});
  }
  const skalaAbstand=16*Math.cos(erweiterung);
  const skalaNormal={x:-Math.sin(erweiterung),y:Math.cos(erweiterung)};
  const skalaRichtung={x:Math.cos(erweiterung),y:Math.sin(erweiterung)};
  function skalaTextPosition(p){return {x:p.x+skalaNormal.x*skalaAbstand,y:p.y+skalaNormal.y*skalaAbstand};}
  for(const time of d.skala){
    const rr=r*(d.alter-time)/d.alter, p=polar(rr,endWinkel);
    if(rr>0 && time%darstellung.zeitschritt===0) arc(rr,endWinkel,endWinkel-7/rr,{stroke:'#536090','stroke-width':'0.7'});
    if(time%darstellung.zeitschritt===0){
      const textPos=skalaTextPosition(p);
      achsenLabel(textPos.x,textPos.y,String(time),false,{class:'svg-text axis','text-anchor':'middle'});
    }
  }
  const skalaEnde=polar(r,endWinkel), linksEnde=polar(r+(darstellung.inselbeschriftung==='achse'?56.25:63.25),startWinkel);
  const einheitPos=skalaTextPosition({x:skalaEnde.x+8*skalaRichtung.x,y:skalaEnde.y+8*skalaRichtung.y});
  achsenLabel(einheitPos.x,einheitPos.y,'Millionen Jahre',false,{class:'svg-text axis-title','text-anchor':'start'});
  achsenLabel(linksEnde.x,linksEnde.y+16,'Entstehung von',true,{class:'svg-text axis-title','text-anchor':'start'});
  d.ereignisse.forEach(e=>{
    if(darstellung.inselbeschriftung==='achse'){
      const mitte=r*(d.alter-e.alter)/d.alter,halbbreite=r*(e.breite ?? 0.65)/d.alter/2;
      const innen=Math.max(0,mitte-halbbreite),aussen=Math.min(r,mitte+halbbreite);
      if(innen<=0 || aussen<=innen)return;
      const tiefe=Math.min(16*Math.cos(erweiterung),innen*0.95);
      const a=polar(aussen,startWinkel+Math.asin(tiefe/aussen));
      const b=polar(innen,startWinkel+Math.asin(tiefe/innen));
      achsenLabel((a.x+b.x)/2,(a.y+b.y)/2,e.name,true,{class:'svg-text axis','text-anchor':'middle'});
    }else{
      const radius=r*(d.alter-e.alter)/d.alter;
      if(radius<=0 || radius>=r)return;
      const tiefe=Math.min(14,radius*0.95);
      const bandStart=startWinkel+Math.asin(tiefe/radius);
      const text=bogenLabel(radius,bandStart,endWinkel,e.name,{class:'svg-text inselname','text-anchor':'start',dy:'0.35em'});
      text.querySelector('textPath').setAttribute('startOffset','0');
    }
  });
  // Jedes Segment erhält mindestens Platz für seinen Gattungsnamen.
  // Der übrige Platz wird nach Artenzahl verteilt; innerhalb einer Gattung
  // sind die Arten gleichmäßig, aber zwischen Gattungen unterschiedlich eng.
  // Der Innenrand folgt dem jüngsten gemeinsamen Knoten der im Baum vorhandenen Taxa.
  // Gattungen ohne verortete Taxa verwenden den rein gestalterischen Endpunkt ihrer Punktlinien.
  function gattungsBeginn(gen){
    const gesucht=new Set(gen.arten.filter(art=>!art.ungeklaert).map(art=>art.name));
    if(!gesucht.size){
      const hawaii=d.ereignisse.find(ereignis=>ereignis.name==='Hawaii');
      return hawaii ? hawaii.alter+(hawaii.breite ?? 0.65)/2+0.12 : 1.15;
    }
    function suche(knoten,elternAlter){
      if(!knoten.kinder) return {anzahl:gesucht.has(knoten.id)?1:0, alter:gesucht.has(knoten.id)?elternAlter:null};
      const resultate=knoten.kinder.map(kind=>suche(kind,knoten.alter));
      const anzahl=resultate.reduce((sum,resultat)=>sum+resultat.anzahl,0);
      const unterKnoten=resultate.find(resultat=>resultat.anzahl===gesucht.size);
      return {anzahl,alter:anzahl===gesucht.size ? (unterKnoten?.alter ?? knoten.alter) : null};
    }
    return suche(d.baum,d.alter).alter ?? d.alter;
  }
  const gattungen=d.gruppen.flatMap(gruppe=>gruppe.gattungen);
  // Bei mehrfachen Abschnitten steht der Name nur auf dem artenreichsten.
  const beschrifteteSegmente=new Map();
  for(const gen of gattungen){
    const bisher=beschrifteteSegmente.get(gen.name);
    if(!bisher || gen.arten.length>bisher.arten.length) beschrifteteSegmente.set(gen.name,gen);
  }
  const bogenUmfang=winkelUmfang*(r+41.25);
  const messflaeche=document.createElement('canvas');
  const schrift=messflaeche.getContext('2d');
  schrift.font='400 10px Rubik, Arial, sans-serif';
  // Mindestbreite: längerer Wert aus Beschriftung und Platz für alle Punkte.
  // Der Faktor gleicht den kleineren Radius aus, auf dem die Punkte liegen.
  const punktAbstand=16;
  const minBreiten=gattungen.map(gen=>Math.max(
    beschrifteteSegmente.get(gen.name)===gen ? schrift.measureText(gen.name).width+14 : 0,
    gen.arten.length*punktAbstand*(r+41.25)/artenRadius
  ));
  const basisSumme=minBreiten.reduce((sum,wert)=>sum+wert,0);
  const artSumme=gattungen.reduce((sum,gen)=>sum+gen.arten.length,0);
  const rest=Math.max(0,bogenUmfang-basisSumme);
  const faktor=Math.min(1,bogenUmfang/basisSumme);
  const all=[];
  const gattungsSegmente=[];
  let gattungsIndex=0, winkel=startWinkel;
  for(const group of d.gruppen){
    for(const gen of group.gattungen){
      const breite=(minBreiten[gattungsIndex]*faktor+rest*gen.arten.length/artSumme)/(r+41.25);
      const start=winkel, ende=winkel-breite;
      gen.arten.forEach((art,i)=>all.push({...art,genus:gen,group,angle:start-breite*(i+.5)/gen.arten.length}));
      const beginn=gattungsBeginn(gen);
      const innenRadius=r*Math.max(0,Math.min(1,(d.alter-beginn)/d.alter));
      const gattungsFarbe=gattungen.filter(g=>g.name===gen.name).every(g=>g.arten.every(art=>art.status==='ausgestorben'||art.status==='sp')) ? '#FF5100' : '#9A9DC9';
      const verlaufInnen=gattungsFarbe==='#FF5100' ? Math.max(0,innenRadius-20) : innenRadius;
      const hintergrund=band(verlaufInnen,r+26.25,start,ende,{fill:hoverFarbe(gattungsFarbe,verlaufInnen,r+26.25,gen.arten.every(art=>art.ungeklaert)),opacity:'0',class:'gattungsHervorhebung'});
      gruppenHintergrund.appendChild(hintergrund);
      const flaeche=band(r+26.25,r+56.25,start,ende,{fill:gattungsFarbe,class:'gattungsflaeche',tabindex:'0',role:'button','aria-label':`Gattung ${gen.name} hervorheben`});
      gattungsSegmente.push({flaeche,hintergrund,start,ende,innenRadius:verlaufInnen,beginn,index:gattungsIndex,gattung:gen});
      if(beschrifteteSegmente.get(gen.name)===gen) bogenLabel(r+41.25,start,ende,gen.name,{class:'svg-text genus',...(darstellung.gattungsTextVersatz?{dy:'0.35em'}:{})});
      winkel=ende; gattungsIndex++;
    }
  }
  // Baumstruktur und Abspaltungszeiten stammen aus der Abbildung, nicht aus einer künstlichen Aufteilung.
  const zweigStil={stroke:'#a3b0de','stroke-width':'1.75','stroke-linecap':'round',class:'stammbaumlinie'};
  const artenLinien=[];
  const positionen=new Map(all.map(art=>[art.name,art]));
  const knotenWinkel=new WeakMap();
  function zeichneKnoten(knoten){
    if(!knoten.kinder){
      const art=positionen.get(knoten.id);
      if(!art) throw new Error(`Fehlende Art: ${knoten.id}`);
      knotenWinkel.set(knoten,art.angle);
      return {angle:art.angle,radius:artenRadius,art};
    }
    const kinder=knoten.kinder.map(zeichneKnoten).sort((a,b)=>b.angle-a.angle);
    const radius=r*(d.alter-knoten.alter)/d.alter;
    const winkel=(kinder[0].angle+kinder[kinder.length-1].angle)/2;
    knotenWinkel.set(knoten,winkel);
    if(kinder.length>1) arc(radius,kinder[0].angle,kinder[kinder.length-1].angle,zweigStil);
    kinder.forEach(kind=>{
      const von=polar(radius,kind.angle),bis=polar(kind.radius,kind.angle);
      if(kind.art){
        const linie=path('',zweigStil);
        const status=kind.art.status;
        artenLinien.push({linie,von,winkel:kind.angle,punktRadius:status==='sp'?4.75:4});
      } else path(`M ${point(von)} L ${point(bis)}`,zweigStil);
    });
    return {angle:winkel,radius};
  }
  const wurzel=zeichneKnoten(d.baum), wurzelPunkt=polar(wurzel.radius,wurzel.angle);
  const ursprungsLinie=path('',zweigStil);
  // Nicht zugeordnete Arten: freie, nach innen verblassende Punktlinien.
  const verlaufDefs=element('defs',{});
  const hawaii=d.ereignisse.find(ereignis=>ereignis.name==='Hawaii');
  // Rein gestalterisch: Die Punktlinien reichen weiter nach innen als das Hawaii-Band.
  const punktLinienEnde=hawaii ? hawaii.alter+(hawaii.breite ?? 0.65)/2+darstellung.punktLinienOffset : darstellung.punktLinienFallback;
  all.filter(art=>art.ungeklaert).forEach((art,index)=>{
    const innen=polar(r*(d.alter-punktLinienEnde)/d.alter,art.angle), aussen=polar(artenRadius,art.angle);
    const id=`${prefix}unbekannte-art-${index}`;
    const verlauf=element('linearGradient',{id,gradientUnits:'userSpaceOnUse',x1:aussen.x,y1:aussen.y,x2:innen.x,y2:innen.y},verlaufDefs);
    element('stop',{offset:'0%','stop-color':'#a3b0de','stop-opacity':'1'},verlauf);
    element('stop',{offset:'100%','stop-color':'#a3b0de','stop-opacity':'0'},verlauf);
    const linie=path('',{stroke:`url(#${id})`,'stroke-width':'1.75','stroke-linecap':'round','stroke-dasharray':'0.1 5',class:'stammbaumlinie'});
    artenLinien.push({linie,von:innen,winkel:art.angle,punktRadius:art.status==='sp'?4.75:4});
  });
  function aktualisiereLinienabstand(){
    const matrix=svg.getScreenCTM();
    const skalierung=matrix ? Math.hypot(matrix.a,matrix.b) : 1;
    const ursprungsStart=polar(5+0.875+4/skalierung,wurzel.angle);
    ursprungsLinie.setAttribute('d',`M ${point(ursprungsStart)} L ${point(wurzelPunkt)}`);
    // Abschlusslinie endet an der Außenkante der Gattungssegmente.
    const links=polar(r+56.25,startWinkel),rechts=polar(r+56.25,endWinkel);
    abschlussLinie.setAttribute('d',`M ${point(links)} L ${cx} ${cy} L ${point(rechts)}`);
    // Echte Zwischenräume: Die Farbflächen enden vor den Segmentgrenzen.
    // Innen je 2 px, an der Abschlusslinie 4 px plus halbe Linienstärke.
    gattungsSegmente.forEach(({flaeche,start,ende,index})=>{
      const innen=r+26.25, aussen=r+56.25;
      const links=(index===0 ? 4/skalierung+1 : 2/skalierung);
      const rechts=(index===gattungsSegmente.length-1 ? 4/skalierung+1 : 2/skalierung);
      const aussenStart=polar(aussen,start-links/aussen), aussenEnde=polar(aussen,ende+rechts/aussen);
      const innenEnde=polar(innen,ende+rechts/innen), innenStart=polar(innen,start-links/innen);
      const grosserAussenbogen=start-links/aussen-(ende+rechts/aussen)>Math.PI?1:0;
      const grosserInnenbogen=start-links/innen-(ende+rechts/innen)>Math.PI?1:0;
      flaeche.setAttribute('d',`M ${point(aussenStart)} A ${aussen} ${aussen} 0 ${grosserAussenbogen} 1 ${point(aussenEnde)} L ${point(innenEnde)} A ${innen} ${innen} 0 ${grosserInnenbogen} 0 ${point(innenStart)} Z`);
    });
    // Abstand wird ab der sichtbaren Außenkante des jeweiligen Punkts gemessen.
    artenLinien.forEach(({linie,von,winkel,punktRadius})=>{
      const endRadius=artenRadius-punktRadius-0.875-4/skalierung;
      const bis=polar(endRadius,winkel);
      linie.setAttribute('d',`M ${point(von)} L ${point(bis)}`);
    });
  }
  // Resize handling is installed after drawing, so measurement includes all labels.
  const artenPunkte=all.map(s=>{
    const p=polar(artenRadius,s.angle);
    const lebend=s.status==='lebend', sp=s.status==='sp';
    const kreis=element('circle',{cx:p.x,cy:p.y,r:4,fill:sp?'none':lebend?'#a3b0de':'#ff5100',stroke:sp?'#ff5100':'none','stroke-width':sp?'1.5':'0',class:'artpunkt artenpunkt',tabindex:'0',role:'img','aria-label':sp ? `${s.name}, unbestimmte Form` : `${s.name}, ${lebend?'lebend':'ausgestorben'}`});
    if (s.speciesId) kreis.setAttribute('data-species-id', s.speciesId);
    kreis.setAttribute('data-species-name', s.name);
    if (!options.onSpeciesEnter) { const titel=element('title',{},kreis); titel.textContent=s.name; }
    if (s.speciesId && options.onSpeciesEnter) {
      let pointerInside = false, focused = false, active = false;
      const update = () => {
        const next = pointerInside || focused;
        if (destroyed || next === active) return;
        active = next;
        if (active) options.onSpeciesEnter?.(s.speciesId);
        else options.onSpeciesLeave?.(s.speciesId);
      };
      kreis.addEventListener('pointerenter', () => { pointerInside = true; update(); });
      kreis.addEventListener('pointerleave', () => { pointerInside = false; update(); });
      kreis.addEventListener('focus', () => { focused = true; update(); });
      kreis.addEventListener('blur', () => { focused = false; update(); });
    }
    return {kreis,gattung:s.genus};
  });
  function gattungsWinkel(gattung){
    const arten=gattung.arten.filter(art=>!art.ungeklaert).map(art=>art.name);
    if(arten.length===1) return positionen.get(arten[0])?.angle;
    const gesucht=new Set(arten);
    function suche(knoten){
      if(!knoten.kinder) return {anzahl:gesucht.has(knoten.id)?1:0,treffer:null};
      const kinder=knoten.kinder.map(suche);
      const anzahl=kinder.reduce((sum,kind)=>sum+kind.anzahl,0);
      const tiefer=kinder.find(kind=>kind.treffer)?.treffer;
      return {anzahl,treffer:tiefer || (anzahl===gesucht.size?knoten:null)};
    }
    const knoten=gesucht.size?suche(d.baum).treffer:null;
    return knoten ? knotenWinkel.get(knoten) : undefined;
  }
  const konturFilter=element('filter',{id:prefix+'zeitkontur-weich',x:'-50%',y:'-100%',width:'200%',height:'300%'});
  element('feGaussianBlur',{stdDeviation:'2'},konturFilter);
  element('feOffset',{dx:'1',dy:'1.5'},konturFilter);
  function zeitBeschriftung(beginn,innenRadius,linienWinkel,ende){
    if(linienWinkel==null || innenRadius<=0) return null;
    const text=String(Math.round(beginn*100)/100).replace('.',',');
    schrift.font='400 10px Rubik, Arial, sans-serif';
    const textBreite=schrift.measureText(text).width;
    // Rechte Textkante folgt der seitlichen Kante der Fläche.
    const radius=Math.max(1,innenRadius-8);
    const mitte=ende+textBreite/(2*radius);
    const halbBogen=Math.max(20,textBreite)/radius;
    const zeitLabel=bogenLabel(radius,mitte+halbBogen,mitte-halbBogen,text,{class:'svg-text axis abspaltungszeit',opacity:'0','aria-hidden':'true'});
    const weicheKontur=zeitLabel.cloneNode(true);
    weicheKontur.setAttribute('class','svg-text zeitkontur-weich');
    weicheKontur.setAttribute('filter',`url(#${prefix}zeitkontur-weich)`);
    zeitLabel.parentNode.insertBefore(weicheKontur,zeitLabel);
    return {
      zeigen(){weicheKontur.setAttribute('opacity','1');zeitLabel.setAttribute('opacity','1');},
      verbergen(){weicheKontur.setAttribute('opacity','0');zeitLabel.setAttribute('opacity','0');}
    };
  }
  // Getrennte Segmente derselben Gattung gemeinsam hervorheben.
  gattungsSegmente.forEach(segment=>{
    const {gattung,innenRadius,beginn,ende}=segment;
    segment.zeit=zeitBeschriftung(beginn,innenRadius,gattungsWinkel(gattung),ende);
    segment.zeiger=false;
    segment.fokussiert=false;
  });
  function aktualisiereGattung(name){
    const segmente=gattungsSegmente.filter(segment=>segment.gattung.name===name);
    const aktiv=segmente.some(segment=>segment.zeiger || segment.fokussiert);
    segmente.forEach(segment=>{
      segment.hintergrund.setAttribute('opacity',aktiv?'0.3':'0');
      if(aktiv) segment.zeit?.zeigen(); else segment.zeit?.verbergen();
    });
  }
  gattungsSegmente.forEach(segment=>{
    const aktualisieren=()=>aktualisiereGattung(segment.gattung.name);
    segment.flaeche.addEventListener('pointerenter',()=>{segment.zeiger=true;aktualisieren();});
    segment.flaeche.addEventListener('pointerleave',()=>{segment.zeiger=false;aktualisieren();});
    segment.flaeche.addEventListener('focus',()=>{segment.fokussiert=true;aktualisieren();});
    segment.flaeche.addEventListener('blur',()=>{segment.fokussiert=false;aktualisieren();});
  });
  element('circle',{cx,cy,r:5,fill:'#a3b0de'});
  function fitArtwork() {
    if (destroyed) return;
    // Measure drawing coordinates, not the old study canvas with its empty margins.
    // getBBox also includes text/textPath labels. Keep a small stroke safety inset.
    if (typeof artwork.getBBox === 'function') {
      try {
        const box = artwork.getBBox();
        if ([box.x, box.y, box.width, box.height].every(Number.isFinite) && box.width > 0 && box.height > 0) {
          const safety = 2;
          const viewBox = [box.x - safety, box.y - safety, box.width + safety * 2, box.height + safety * 2]
            .map(value => Math.round(value * 1000) / 1000).join(' ');
          if (svg.getAttribute('viewBox') !== viewBox) svg.setAttribute('viewBox', viewBox);
        }
      } catch {
        // A hidden/detached SVG may not have measurable bounds yet. The observer retries when shown.
      }
    }
    aktualisiereLinienabstand();
  }
  function scheduleFit() {
    if (destroyed || fitFrame) return;
    fitFrame = requestAnimationFrame(() => { fitFrame = 0; fitArtwork(); });
  }
  fitArtwork();
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(scheduleFit);
    resizeObserver.observe(svg);
  }
  // Font loading can change the visible bounds after the first render.
  document.fonts?.ready?.then(scheduleFit).catch(() => {});
  document.fonts?.addEventListener?.('loadingdone', scheduleFit);
  const handle = {
    svg,
    setSpeciesActive(speciesId) {
      for (const { kreis } of artenPunkte) {
        const active = !destroyed && speciesId != null && kreis.getAttribute('data-species-id') === speciesId;
        if (active) kreis.classList.add('is-species-active');
        else kreis.classList.remove('is-species-active');
      }
    },
    getSpeciesAnchor(speciesId) {
      if (destroyed) return null;
      const point = artenPunkte.find(({ kreis }) => kreis.getAttribute('data-species-id') === speciesId)?.kreis;
      if (!point) return null;
      const rect = point.getBoundingClientRect();
      if (![rect.x ?? rect.left, rect.y ?? rect.top, rect.width, rect.height].every(Number.isFinite)) return null;
      return { x: (rect.x ?? rect.left) + rect.width / 2, y: (rect.y ?? rect.top) + rect.height / 2 };
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(fitFrame);
      resizeObserver?.disconnect();
      document.fonts?.removeEventListener?.('loadingdone', scheduleFit);
      svg.remove();
      if (mounted.get(container) === handle) {
        mounted.delete(container);
        container.classList.remove('phylogram-view');
      }
    }
  };
  mounted.set(container, handle);
  return handle;
}
