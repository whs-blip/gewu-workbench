const lang=new URLSearchParams(location.search).get('lang')
let saved
try{
  if(lang==='zh'||lang==='en')localStorage.setItem('bamboo.language',lang)
  saved=localStorage.getItem('bamboo.language')
}catch{}
export const isEN=lang==='en'||(lang!=='zh'&&saved==='en')
export const t=(zh,en)=>isEN?en:zh

// Translate the static shell before the collections arrive. Keep the original title mark.
export function translateUI(){
  if(!isEN)return
  document.documentElement.lang='en'
  document.title='Bamboo Atlas · A field guide in motion'
  document.querySelector('meta[name=description]').content='Walk through 23 bamboo landscapes on six continents, observe local wildlife and read a field guide alongside historical sources.'
  const labels={
    '可漫游的三维竹林，拖动环视，使用 W A S D 行走':'3D grove. Drag to look around or turn with Q and E. Walk with W A S D.',
    '朝向':'Heading','查阅竹境纲目 (B)':'Open field guide (B)','竹境纲目':'Field Guide','世界地图 (M)':'World map (M)','世界地图':'World map',
    '开启声音':'Sound on','音效与音乐设置':'Audio settings','全屏':'Full screen','· 翻阅图鉴':'· View entry','中国 · 浙江 · 安吉':'China · Zhejiang · Anji','安吉大竹海':'Anji Bamboo Sea',
    '查看此地的竹境纲目':'Read about this grove','晨光':'Dawn','随蝶漫游':'Follow the butterfly','行走':'Walk','拖动环视':'Drag to look',
    '观察竹节':'Bamboo node','静观':'Observing','关闭声音设置':'Close audio settings','声音':'Sound','环境音效':'Nature sounds','音效':'Nature','音效音量':'Nature volume',
    '背景音乐':'Music','音乐':'Music','音乐音量':'Music volume','查看音乐与录音来源':'Music and recording credits','关闭':'Close',
    '竹林观测站':'World map','数据说明':'Sources','返回竹林':'Return to grove','漫游地点':'Groves','06 洲　23 站':'6 continents · 23 sites',
    '地名、动物或竹属':'Place, animal or bamboo','世界竹林地图':'World bamboo map','正在载入地球影像':'Loading Earth imagery…','地心视图':'Earth',
    '拖动旋转　·　滚轮或双指缩放':'Drag to rotate · Scroll or pinch to zoom','馆藏标本':'Specimens','预测分布':'Predicted range',
    '放大':'Zoom in','缩小':'Zoom out','全球视图':'Reset globe','分卷查阅':'Sections','目录':'Index','合上竹境纲目':'Close field guide',
    '搜索全书或学名':'Search names or keywords','按大洲筛选地志':'Filter sites by continent','清除':'Clear','← 格物门户':'← Gewu Portal','返回格物工坊门户':'Back to Gewu Workbench','展陈解剖':'Dossier','创作解剖与 SIGGRAPH 展陈申报范本':'Design notes & SIGGRAPH 2027 dossier'
  }
  const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT)
  while(walker.nextNode()){
    const node=walker.currentNode,key=node.data.trim()
    if(labels[key])node.data=node.data.replace(key,labels[key])
  }
  for(const el of document.querySelectorAll('[title],[aria-label],[placeholder]')){
    for(const attr of ['title','aria-label','placeholder']){
      const key=el.getAttribute(attr)
      if(labels[key])el.setAttribute(attr,labels[key])
    }
  }
  const button=document.getElementById('language')
  button.textContent='中'
  button.lang='zh-CN'
  button.title='切换至中文'
  button.setAttribute('aria-label',button.title)
}
