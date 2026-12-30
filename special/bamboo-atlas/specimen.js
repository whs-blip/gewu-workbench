import {isEN,t} from './locale.js'

const names=[new Intl.DisplayNames(['zh'],{type:'region'}),new Intl.DisplayNames(['en'],{type:'region'})]
const countries=new Map()

export function countryName(code,en=isEN){
  if(!countries.has(code))countries.set(code,names.map(n=>n.of(code)))
  return countries.get(code)[+en]
}

const groups={TWB:'Temperate woody bamboos',PWB:'Paleotropical woody bamboos',NWB:'Neotropical woody bamboos'}
export const groupName=(data,clade)=>t(data.schema.clades[clade],groups[clade])

export function specimen(data,index){
  const [lon,lat,clade,name,year,id,code]=data.points[index]
  const region=t(year?year+' 年标本模拟':'标本模拟',year?'Specimen study · '+year:'Specimen study')
  return {country:countryName(code),region,name,lon,lat,clade,english:groupName(data,clade)+t(' · 竹属',' · Genus'),
    description:t('这份馆藏标本记录了采集当时的竹属和位置。画面根据竹类分组与坐标生成，不能据此判断当地今天的植被、竹株形态或林地范围。','This herbarium record documents the genus and collection site. The landscape is a simulation based on coordinates and bamboo group. It does not describe present vegetation, individual plants or forest boundaries.'),
    source:t('GBIF · 查看标本记录','GBIF · Specimen record'),url1:'https://www.gbif.org/occurrence/'+id}
}
