from compare import *
import csv,json
root=Path('web/studio')
names="Focus|Dynamic Focus|Deeper Focus|Study|8D Odyssey|Spatial Orbit|Relax|Recovery|Hibernation|Wiggly Wisdom|Nature Elements|Colored Noises|Sleep|Rainy Outside|Wind Down|AI Lullaby|Deep Work|Attention Boost|Focus Timer|Anxiety Relief|Arousal|ASMR|Baby Sleep|Binaural Beats|Brain Massage|Chores|Create|Self Care|Read|Power Nap|Meditate|Wake Up|Tinnitus Relief".split('|')
def save(y,path,title):
 x=y.copy()
 x[:7200]*=np.linspace(0,1,7200)[:,None]
 x[-16800:]*=np.linspace(1,0,16800)[:,None]
 x*=min(.79/abs(x).max(),.078/np.sqrt((x*x).mean()))
 sp.run(['ffmpeg','-y','-v','error','-f','f32le','-ar','48000','-ac','2','-i','-','-c:a','libmp3lame','-b:a','224k','-metadata','artist=Endel','-metadata','title='+title,path],input=x.tobytes(),check=True)
groups=[];rows=[];clips=[]
for i,name in enumerate(names):
 slug=name.replace(' ','-')
 files=sorted(f for f in Path('Endel-Modes/raw').glob('*.webm') if label(f)==slug) if i not in (16,17) else list(Path('Endel-Scenarios/raw').glob('take-*-'+slug+'.webm'))
 takes=[];ws=[]
 for f in files:
  num=int(f.stem[-2:]) if i<16 else 1
  y=load(f)
  if name=='Colored Noises' and num==1:y=y[:-288000]
  l=(y[:len(y)//4800*4800].reshape(-1,4800,2)**2).mean(axis=(1,2))
  act=np.where(l>1e-7)[0]
  if len(act)<70:print('omit',f,len(act));continue
  start=0 if i>=16 else 7
  while start < min(len(l)-75,60) and l[start]<1e-7:start+=1
  y=y[start*4800:(act[-1]+2)*4800]
  tag='Вход' if num==1 else 'Перезагрузка' if num==4 else 'Смена варианта'
  if name=='Relax' and num==3:tag='Повторный пуск'
  if name=='Spatial Orbit' and num>=7:tag=['Повторный вход','Перезагрузка','Смена варианта'][num-7]
  if name=='Colored Noises':tag=['Центр · старт','Розовый','Белый','Серый','Синий','Фиолетовый','Внизу слева','Зелёный','Коричневый','Центр'][num-1]
  if name=='Nature Elements' and num>=7:tag=['Повторный вход','Дождь','Солнце','Лист','Поток воды','Огонь','Месяц','Гроза','Круги на воде','Ветер'][num-7]
  if i>=16:tag='Сценарий' if name not in ['Create','Focus Timer'] else 'Сценарий · Focus'
  w=waves(y[96000:864000]);similar=[str(j) for j,r in ws if np.median(sim(w,r))>=.3];ws.append((num,w))
  filename=f'{slug}-{num:02}.mp3'
  save(y,root/'audio'/filename,name+' '+str(num))
  if i<16 and not takes:
   p=max(0,(len(y)-384000)//2);a=y[p:p+384000].copy();a*=.058/np.sqrt((a*a).mean());a*=min(1,.85/abs(a).max());a[:12000]*=np.linspace(0,1,12000)[:,None];a[-12000:]*=np.linspace(1,0,12000)[:,None];clips.append(a)
  t=dict(file=filename,n=num,label=tag,seconds=round(len(y)/48000,1),similar=', '.join(similar))
  rows.append([name,*t.values()]);takes.append(t)
  print(name,num,t['seconds'],len(act)/10,similar,flush=True)
 assert takes,name
 groups.append(dict(name=name,scenario=i>=16,takes=takes))
(root/'library.js').write_text('const groups='+json.dumps(groups,ensure_ascii=False)+';\n')
save(np.concatenate(clips),'Endel-16.mp3','16 modes')
with open(root/'catalog.csv','w',encoding='utf-8-sig') as h:
 c=csv.writer(h,delimiter=';');c.writerow(['Название','Файл','Номер','Запуск или значок','Секунды','Похож на №']);c.writerows(rows)
print(len(rows),sum(r[4] for r in rows))
import shutil
extra=[]
for row in list(csv.reader(open('web/takes/catalog.csv',encoding='utf-8-sig'),delimiter=';'))[1:]:
 f,title,_,duration,note,match=row[:6]
 shutil.copyfile(Path('web/takes')/f,root/'audio'/f)
 t=dict(file=f,n=len(extra)+9,label=title.split()[-1]+' · '+note,seconds=round(float(duration),1),similar=match)
 extra.append(t)
 with open(root/'catalog.csv','a',encoding='utf-8') as h:csv.writer(h,delimiter=';').writerow(['Focus',*t.values()])
groups[0]['takes'].extend(extra)
(root/'library.js').write_text('const groups='+json.dumps(groups,ensure_ascii=False)+';\n')
