from full import *
import glob
html="""<!doctype html><html lang=ru><meta charset=utf-8><title>Sona · Шесть сеансов Focus</title><meta name=viewport content="width=device-width, initial-scale=1"><style>
*{box-sizing:border-box}body{background:radial-gradient(ellipse at 82% 0,#252046,transparent 490px),#0b0b14;color:#f3f2ff;font:16px/1.56 system-ui;margin:auto;padding:42px 5%;max-width:1050px}header{color:#beb2ff;letter-spacing:.18em;font-size:13px;font-weight:bold}h1{font-size:clamp(2rem,5.6vw,3.6rem);font-weight:500;letter-spacing:-.05em;line-height:1.08;margin:.55em 0}h2{font-size:24px;font-weight:500;letter-spacing:-.025em;margin:44px 0 8px}p{color:#c4c1d4;max-width:76ch}b{color:white}section{background:#161622;border:1px solid #ffffff15;border-radius:19px;padding:24px;margin:20px 0}.row{display:flex;gap:0;margin:8px 0;height:32px;align-items:center;font-variant-numeric:tabular-nums}.row span{width:7%;font-size:13px;color:#ada9c3}.line{display:flex;flex:1;height:100%;align-items:center;background:#ffffff04;border-radius:7px;overflow:hidden}button{padding:0;height:100%;border:1px solid #161622;border-radius:5px;cursor:pointer}button:hover,button:focus-visible,button.on{outline:2px solid white;outline-offset:-3px}.c0{background:#ffd69d}.c1{background:#ac99fb}.c2{background:#63d2c3}.legend{display:flex;flex-wrap:wrap;gap:14px;color:#dad7eb;font-size:14px;margin-bottom:23px}i{display:inline-block;border-radius:50%;height:10px;width:10px;margin-right:6px}.axis{margin-left:7%;display:flex;justify-content:space-between;color:#a4a0b4;font-size:12px}output{display:block;min-height:48px;color:#e3dbff;font-size:14px;margin-top:1.4em}table{border-collapse:collapse;width:100%;font-size:14px;font-variant-numeric:tabular-nums}td,th{padding:10px 5px;border-bottom:1px solid #ffffff12;text-align:right}th{color:#a8a5bc;font-weight:500}td:first-child,th:first-child{text-align:left}small{color:#aba9c2;display:block;margin:14px 0}.box{overflow:auto}summary{cursor:pointer;color:#cbbfff}@media(max-width:590px){section{padding:13px}.row span{width:10%}.axis{margin-left:10%}.legend{gap:10px;font-size:12px}td,th{font-size:12px}body{padding-top:27px}}
</style><header>SONA　 /　 ЗВУКОВОЙ АНАЛИЗ</header>
<h1>Как меняется Focus</h1>
<p>В шести запусках за вступлением следуют две основные звуковые фактуры. Одна может держаться пять минут или почти полчаса. Даже когда характер музыки похож, последовательность и длительность участков различаются.</p>
<section><div class=legend><span><i class=c0></i>Вход</span><span><i class=c1></i>Глубина</span><span><i class=c2></i>Движение</span></div>"""
def timecode(t):return f'{t//60}:{t%60:02d}'
def rows(i):
 return np.vstack([np.load(f) for f in sorted(glob.glob('scratch/long/full%d-*.npy'%i))])
for i in range(1,7):
 z=rows(i)
 x=gaussian_filter1d(z[:,10:],1.7,axis=0)
 states=median_filter(np.linalg.norm(x[:,None,:]-C[None,:,:],axis=-1).argmin(1),size=5)
 groups=median_filter(np.array([1,0,0,2,2,1])[states],size=7)
 r=np.r_[0,np.where(np.diff(groups)!=0)[0]+1,len(z)]
 html+=f'<div class=row><span>0{i}</span><div class=line>'
 for k,j in zip(r,r[1:]):
  label=['Вход','Глубина','Движение'][groups[k]]
  title=f'Запуск {i} · {label} · {timecode(k*8)} – {timecode(j*8)} · длительность {timecode((j-k)*8)}'
  html+=f'<button aria-label="{title}" title="{title}" class=c{groups[k]} style="width:{(j-k)/694*100:.4f}%"></button>'
 html+='</div></div>'
html+='''<div class=axis><span>0 мин</span><span>23</span><span>46</span><span>69</span><span>92</span></div><output>Нажмите на цветной участок, чтобы узнать время и длительность.</output></section>
<p>В первом запуске после часа ещё несколько раз меняется фактура. Во втором уже в начале слышен длинный участок одного типа, примерно с 3-й до 33-й минуты. На карте показано время декодированного аудио по полным восьмисекундным окнам. В третьем запуске начало включает около 24 секунд тишины.</p>
<h2>Что вошло в плеер</h2>
<p>В Sona первая смена после вступления происходит примерно на третьей минуте. Дальше движок удерживает одну фактуру 5, 10 или 15 минут. Эти интервалы часто встречаются в записях. Внутри фазы каждые 50 секунд начинается шестисекундный переход. В 25-минутном примере «Движение» начинается около 8-й минуты, «Глубина» возвращается на 18-й.</p>
<p>Для Focus отобраны 40 фрагментов по 56 секунд. Совмещена фаза пульсации, измерены все 1 600 стыков, включая переходы от вступления. Для каждой пары рассчитана огибающая громкости. 47 пар с остаточным отклонением мощности свыше 2,5 дБ исключены. Последние 15 отрывков временно исключаются из выбора. Со временем записи повторяются.</p>
<h2>Чем отличаются девять режимов</h2>
<div class=box><table><thead><tr><th>Режим</th><th>Аудио, мин</th><th>Низкие, %</th><th>2 Гц, %</th><th>Стерео</th></tr></thead><tbody>'''
data=list(csv.reader(open('Focus-long/analysis.csv',encoding='utf-8-sig'),delimiter=';'))[1:]
for name in dict.fromkeys(modes):
 z=np.vstack([rows(i+1) for i,m in enumerate(modes) if m==name])
 v=np.median(z[z[:,2]>-65],axis=0)
 dur=sum(float(r[4]) for r in data if r[1]==name)/60
 html+=f'<tr><td>{name}</td><td>{dur:.1f}</td><td>{100*v[3]:.1f}</td><td>{100*v[6]:.1f}</td><td>{v[4]:.2f}</td></tr>'
html+='''</tbody></table></div>
<p>У Focus и Deeper Focus особенно заметна пульсация примерно дважды в секунду. У Dynamic Focus низких частот больше, но выраженность именно этой пульсации гораздо слабее. В Relax и Sleep сильнее различаются левый и правый каналы.</p>
<details><summary>Как читать измерения</summary><p>Для анализа записи приведены к 4 кГц. Низкие частоты — доля мощности моносигнала ниже 142 Гц в пределах полосы до 2 кГц. Колонка «2 Гц» показывает модуль коэффициента Фурье огибающей относительно её среднего уровня, в процентах. Стерео — отношение RMS разности каналов к RMS их суммы. В таблице приведены медианы восьмисекундных окон выше −65 дБ. Показатели описывают свойства звука. По ним нельзя судить об эффективности музыки для концентрации.</p>
<p>Для карты спектры ниже 800 Гц сгруппированы по сходству. Шесть групп сведены к трём фактурам со сглаживанием коротких изменений. Названия условные. Границы могут отличаться на десятки секунд. Анализ стыков сравнивает мощность в окнах 250 мс с суммой мощностей двух отдельно затухающих и нарастающих сигналов.</p></details>
<h2>Границы сравнения</h2><p>14 параллельных запусков, 16 файлов, суммарно 15 ч 12 мин 34 с после исключения перекрытий. Два захвата Focus закончились одновременно примерно на 93-й минуте. Остальные охватили по 61 минуте по часам. В файлах есть пропуски. Данных о том, что происходит на третьем и четвёртом часу, нет.</p>
<p>Для личного сравнения использован стереовыход Endel. Исходные дорожки инструментов, правила адаптации и внутренний алгоритм неизвестны. Для публикации потребуются права на звуки или их замена.</p>
<script>document.querySelectorAll('button').forEach(b=>b.onclick=()=>{document.querySelector('.on')?.classList.remove('on');b.classList.add('on');document.querySelector('output').textContent=b.title})</script></html>'''
Path('analysis/Sona-Analysis.html').write_text(html)
