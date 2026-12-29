// Local product preview. The figures and categories come from screenshots/mobile_dashboard.jpg.
export function phoneDisplay() {
  const canvas = document.createElement('canvas')
  canvas.width = 900
  canvas.height = 2004
  const ctx = canvas.getContext('2d')!
  ctx.scale(2.5,2.5)
  const gold = '#926016', ink = '#10263e', muted = '#445972'
  function label(text:string,x:number,y:number,size:number,color=ink,weight=500,right=false) {
    ctx.font = weight+' '+size+'px "Segoe UI", Arial, sans-serif'
    ctx.textAlign = right?'right':'left'
    ctx.fillStyle = color
    ctx.fillText(text,x,y)
  }
  function rect(x:number,y:number,w:number,h:number,r:number,fill:string|CanvasGradient) {
    ctx.beginPath()
    ctx.roundRect(x,y,w,h,r)
    ctx.fillStyle = fill
    ctx.fill()
  }
  rect(0,0,360,802,0,'#f8fafc')
  label('20:15',27,24,12)
  label('LTE',305,24,11)
  label('centfluence',22,79,23,gold,650)
  label('29 June',337,78,13,muted,500,true)
  label('Good evening',22,126,15,muted)
  label('Financial Summary',22,162,30,ink,650)
  const fill=ctx.createLinearGradient(18,190,340,400)
  fill.addColorStop(0,'#ffe9af')
  fill.addColorStop(1,'#efb456')
  rect(16,188,328,223,22,fill)
  label('Total monthly spending',36,224,16,muted)
  label('₹5,800.20',34,279,45,ink,700)
  rect(36,300,285,1,0,'#71480a44')
  ;[['Income','₹3K','#006047'],['Savings','−₹3.3K','#a32239'],['Payments','10',gold]].forEach(([name,value,color],i)=>{
    label(name,36+i*98,334,13,muted)
    label(value,36+i*98,369,21,color,700)
  })
  rect(15,431,330,321,20,'#ffffff')
  label('Spending breakdown',22,464,21,ink,600)
  const items:[string,string,number,string][]=[
    ['Home Improvement','₹2.1K',36.2,gold],['Education','₹1.3K',22.4,'#416ab5'],
    ['Entertainment','₹1.0K',17.3,'#07836e'],['Food','₹941',16.2,'#d96538'],
    ['Travel','₹400',6.9,'#7253ad']
  ]
  items.forEach(([name,amount,share,color],i)=>{
    const top=508+i*53
    label(name,22,top,16,ink,600)
    label(amount,337,top,16,ink,650,true)
    rect(22,top+12,315,9,4,'#e4ebf2')
    rect(22,top+12,315*share/100,9,4,color)
  })
  rect(122,783,116,4,2,'#16263b')
  return canvas
}
