/** Překlad kategorií a sportovních parametrů. Klíče zůstávají nezávislé na jazyce. */
const categories={"Moto":"Motorcycle","Kolo":"Cycling","Pěší":"Walking / hiking","Běh":"Running","Běžky":"Cross-country skiing","Lyže":"Skiing","Plavání":"Swimming","Voda":"Water sports","Fitness":"Fitness","Multisport":"Multisport","Auto":"Car","Golf":"Golf","Tenis":"Tennis","Fotbal":"Football","Basketbal":"Basketball","Lezení":"Climbing","Brusle":"Skating","Jízda na koni":"Horse riding"};
const labels={"Heart rate":"Tepová frekvence","Cadence":"Kadence","Distance":"Vzdálenost","Temperature":"Teplota","Air temperature":"Teplota vzduchu","Water temperature":"Teplota vody","Power":"Výkon","Fractional cadence":"Zlomková kadence","Cycle length":"Délka cyklu"};
export const categoryLabel=(name,t)=>name?t(name,categories[name]||name):t("Bez kategorie","No category");
export const unknownSportKey=k=>/(?:^|:)fit:unknown_\d+(?:$|:)/.test(k);
export function sportLabel(key,label,t){
    if(!/(?:^|:)(fit|gpx):/.test(key))return label;
    const match=String(label).match(/^(.*?)( · (?:FIT|GPX)(?: · .*|$))/);
    if(!match)return label;
    const cs=labels[match[1]]||match[1].replace(/^Unknown field (\d+)$/,"Neznámý parametr $1");
    return t(cs,match[1])+match[2];
}
// Přesunuté parametry již nejsou DBC. Staré volby lze použít jen tam,
// kde současný záznam skutečně nabízí jednoznačný sportovní parametr.
export function legacySportKey(k){return k.replace(/(^|:|graph-)(fit|gpx):/,"$1dbc:");}
export function upgradedSportKey(k,keys){
    if(keys.includes(k)||!/(?:^|:)dbc:/.test(k))return k;
    const matches=keys.filter(candidate=>legacySportKey(candidate)===k);
    return matches.length===1?matches[0]:k;
}
