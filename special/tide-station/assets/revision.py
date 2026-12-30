# Guanlan II. Brass, baked enamel, fired porcelain and leather.
def sweep(m,points,width,steps=9):
    bm=bmesh.new();frames=[];axis=V((0,1,0))
    pts=[V(p) for p in points]
    for j,p in enumerate(pts):
        t=(pts[min(j+1,len(pts)-1)]-pts[max(0,j-1)]).normalized()
        if abs(axis.dot(t))>.985: axis=V((1,0,0)) if abs(t.x)<.9 else V((0,0,1))
        normal=axis.cross(t).normalized();axis=t.cross(normal).normalized()
        r=width[j] if isinstance(width,list) else width
        frames.append([bm.verts.new(p+(cos(k*tau/steps)*axis+sin(k*tau/steps)*normal)*r) for k in range(steps)])
    for a,b in zip(frames,frames[1:]):
        for k in range(steps):bm.faces.new((a[k],a[k-1],b[k-1],b[k]))
    bm.faces.new(frames[0]);bm.faces.new(frames[-1][::-1])
    place(m,finish(bm),(0,0,0))
def tube(m,ctrl,r,n=17,sides=10):
    def at(u):
        a,b,c,d=map(V,ctrl);v=1-u
        return a*v**3+b*3*u*v*v+c*3*u*u*v+d*u**3
    sweep(m,[at(i/n) for i in range(n+1)],r,sides)
def arc(m,x,y,z,r,R,d,a,b,n=12):
    step=(b-a)/n
    for i in range(n):
        place(m,wedge(r,R,d,step*.502,min(.0015,d*.15)),(x,y,z),(0,0,a+step*(i+.5)))
def chain(x,y,z,size,count):
    for i in range(count):
        place('steel' if i%7 else 'bronze',profile(tuple((size+size*.235*cos(tau*k/6),size*.235*sin(tau*k/6)) for k in range(6)),14,True),(x,y-i*size*1.55,z),(0,pi/2*(i%2)+.14,0))
def gear(x,y,z,r,n):
    for rad,m in [(1,'steel'),(.85,'brass'),(.31,'steel')]:ring(m,x,y,z,r*rad,r*(.107 if rad==1 else .05),n=56)
    for i in range(9):
        a=tau*i/9
        box('steel',x+r*.59*cos(a),y+r*.59*sin(a),z,r*.74,r*.095,r*.14,.015,(0,0,a))
        drum('brass',x+r*.877*cos(a),y+r*.877*sin(a),z+r*.105,.035,.079,n=6)
    for i in range(n):
        a=tau*i/n;box('iron',x+r*1.1*cos(a),y+r*1.1*sin(a),z,.184*r,2.8*r/n,r*.16,.014,(0,0,a))
    for ll in range(3):drum(['iron','brass','steel'][ll],x,y,z+.052*ll,r*(.32-.068*ll),.175,n=24 if ll<2 else 8)
# Riveted arched spandrels, hoist gear and lift sheaves
part('station')
for s in [-1,1]:
    for z in [-6.75,-9.52]:
        x=s*8.38
        for i in range(3):box('iron',x,.18+.21*i,z,2.5-.3*i,.196,1.64)
    for i in range(8):
        y=3.6+.29*i
        box('steel',s*3.05,y,-11.78,.75,.088,.29)
        for u in [-.25,.25]:drum('brass',s*3.05+u,y,-11.61,.037,.066,n=6)
    for j in range(3): 
        x=s*(2.16+.098*j)
        drum('steel',x,1.8,-11.91,.037,4.6,'y',12)
    chain(s*2.37,6.62,-11.70,.092,42)
    for j in range(3):
        x=s*(2.4+j*.15)
        tube('iron' if j!=1 else 'copper',[(x,5.28,-11.47),(s*(3.4+j*.3),3.05+j*.4,-10.72),(s*5.1,4+j*.15,-11.7),(s*8.91,6.97,-9.83)],.015+j*.005,34)
    # Loop clamps on the long valve feed.
    for j in range(5):
        x=s*(3.51+.114*j);drum('bronze' if j==2 else 'steel',x,1.13,-11.3,.053,3.4,'y',14)
        for y in [.42,1.82]: drum('brass',x,y,-11.3,.065,.08,'y',10)
    gear(s*3.05,4.56,-11.43,.71,36)
    gear(s*3.84,5.26,-11.36,.28,19)
    # Ceiling bundles
    for j in range(4):
        tube('iron' if j!=2 else 'bronze',[(s*7,6.9,-5),(s*5,3.92+j*.24,-4),(s*2.95,4.01+j*.24,-6),(s*.21,7.32,-12)],.016+.005*j,29,8)
    for j in range(9):
        z=-12+j*1.55
        box('iron',s*9.58,1.19,z,1.56,.18,1.53)
        drum('steel',s*8.88,1.77,z,.052,1.17,'y',10)
        for h in [1.68,2.32]:drum('steel',s*8.88,h,z,.04,1.6,n=10)
    # Polished bronze inserts and transverse vault ribs
    for j in range(5):
        if s==1:arch(0,2.54,-13.4-3.31*j,2.46,2.55,.17,'steel',21)
        if s==1:arch(0,2.54,-13.51-3.31*j,2.45,2.49,.06,'brass',21)
    for i in range(3):
        x=s*(3.94+.16*i)
        tube('steel',[(x,2.65,-11.27),(x,3.2+i*.12,-11.2),(s*3.5,3.2+i*.16,-11.17),(s*3.26,3.2+i*.16,-11.17)],.05,11)
# Entire mezzanine and maintenance ladder on the left side
# End of the catwalk stops clear of the second leaf's centre-line.
for y in [1.42,1.55,2.12,2.63]:box('steel',-7.74,y,-9.95,2.38,.065,.078)
box('iron',-7.76,1.47,-10.61,2.44,.135,1.26)
for i in range(6):
    x=-8.91+i*.471
    rod('steel',(x,1.35,-9.96),(x,2.68,-9.96),.034,8)
    if i%2:rod('steel',(x,.58,-11.91),(x,1.4,-9.99),.065,8)
for x in [-7.5,-6.94]:rod('copper',(x,1.47,-10.41),(x,6.85,-10.41),.046)
for i in range(19):rod('steel',(-7.51,1.59+i*.282,-10.41),(-6.93,1.59+i*.282,-10.41),.032,8)
lamp(-7.91,2.89,-10.63,.62);rod('steel',(-7.91,3.2,-10.63),(-7.91,5.75,-10.63),.023)
# Intake pressure manifolds on right hand bank
for i in range(3):
    x=6.73+.58*i
    drum('steel',x,1.76,-10.55,.224,4.25,'y',24)
    for y in [.41,1.01,1.91,2.15,3.35]:
        drum('bronze',x,y,-10.55,.259,.1,'y',14)
    tube('steel',[(x,3.87,-10.55),(x,4.4,-10.55),(x,4.49,-11.28),(x,4.49,-11.99)],.223,16,16)
    wheel(x,1.51,-10.16,.225)
# Route the foreground service loops above the entire six-field flip board.
for x,y in [(-1.82,4.58),(1.63,4.70),(-6.11,4.73)]:
    tube('iron',[(x,y+1.7,-4.46),(x*1.16,y-1.28,-4.26),(.69*x,y-1.78,-7.33),(x*.44,6.9,-9)],.031,22)
for x in [-2.25,2.25]:
    for y in [4.27,4.59,4.88]:
        drum('brass',x,y,-11.585,.026,.06,n=6)
box('iron',0,5.14,-11.44,5.3,.09,.67)
box('brass',0,5.108,-11.098,5.29,.038,.021)
for x in [-2.4,-1.278,-.181,.401,1.06,1.719,2.41]:
    box('bronze',x,4.52,-11.512,.026,.96,.086,.008)
# Lantern galleries, lamps and pulley shrouds
for x in [-7.88,7.44]:
    chain(x,6.0,-7.58,.108,17 if x>0 else 24)
    lamp(x,2.66 if x>0 else 1.48,-7.58,1.04)
for s in [-1,1]:
    for x,y,z in [(s*2.1,6.3,-3.46),(s*6.24,7.81,-6.9)]:
        chain(x,y,z,.093,16)
    for j in range(2):
        z=-.1+j*.22
        tube('iron',[(-8.6,.75,z),(-7.2,.08,z),(-5,.13,z),(-2.33,.94,z)],.031,24)
    box('brass',s*2.03,.57,.178,.6,.082,.11)
    for i in range(5):
        box('steel',s*2.03,.11,.47+i*.091,.72,.036,.037,.005)
# incised geometric wave tracery around cast-iron gate insignia
for i in range(3):
    part('gate'+str(i))
    for s in [-1,1]:
        for j in range(3):
            tube('brass',[(s*.54,1.98+j*.08,.266),(s*1.19,2.68+j*.069,.266),(s*1.35,1.37+j*.078,.266),(s*2.33,1.88+j*.089,.266)],.016,23)
        box('steel',s*2.29,2.52,.19,.17,3.24,.18)
        for y in [1.9,2.12,3.68,3.89]:drum('brass',s*2.29,y,.32,.041,.062,n=6)
    ring('steel',0,2.05,.42,.621,.051,n=80)
    ring('brass',0,2.05,.472,.578,.006,n=80)
    ring('brass',0,2.05,.472,.653,.006,n=80)
    for k in range(32):
        a=k*pi/16
        if k%4!=2:box('gold',.616*cos(a),2.05+.616*sin(a),.473,.094 if k%4==0 else .04,.014,.015,.002,(0,0,a))
    box('bronze',0,.902,.044,4.93,.084,.44,.014)
# Rotary voicecoil drive. Replace prototypes at their original animation pivots.
for k in list(batches):
    if k.split('__')[0] in ('body','slide','cell','resonator','gyro','raft','hoop'):batches.pop(k)
part('body')
for material,profileData in [
 ('steel',[(.062,-.72),(.066,-.715),(.066,-.648),(.076,-.634),(.076,-.352),(.089,-.326),(.089,-.016),(.081,.023)]),
 ('enamel',[(.092,-.347),(.101,-.336),(.101,-.282),(.095,-.276),(.095,-.157),(.105,-.145),(.105,-.058),(.101,-.05)]),
 ('iron',[(.096,-.073),(.111,-.055),(.111,-.04),(.103,-.026),(.103,.012),(.098,.026)])]:
    place(material,profile(tuple(profileData),64),(0,0,0))
for z,r,d,m in [(-.702,.074,.02,'gold'),(-.674,.073,.014,'iron'),(-.641,.094,.036,'brass'),(-.615,.096,.012,'iron'),(-.393,.1,.011,'gold'),(-.361,.112,.036,'steel'),(-.337,.112,.012,'gold'),(-.292,.107,.012,'bronze'),(-.271,.106,.017,'gold'),(-.134,.109,.008,'brass'),(-.058,.114,.02,'gold'),(-.013,.11,.028,'brass'),(.01,.105,.022,'iron'),(.026,.102,.022,'gold'),(.038,.095,.012,'steel')]:
    drum(m,0,0,z,r,d,n=64)
for j in range(11):
    z=-.614+j*.021
    drum('copper',0,0,z,.082,.012,n=40)
    if j%3==0:drum('aqua',0,0,z+.009,.081,.004,n=40)
for z in [-.66,-.652,-.685,-.489,-.456,-.412,-.4,-.37,-.284,-.264,-.147,-.092,-.081,-.041,.001,.035]:
    ring('gold',0,0,z,.076 if z<-.64 else .093 if z<-.39 else .107,.0024,n=48)
for i in range(40):
    a=tau*i/40
    for z,r in [(-.68,.068),(-.323,.103),(-.034,.109)]:
        box('steel' if z<-.35 else 'gold',r*cos(a),r*sin(a),z,.006,.004,.031 if not i%5 else .022,.0006,(0,0,a))
for j in range(8):
    a=pi/8+j*pi*.25
    for z,r,l,m in [(-.49,.094,.274,'iron'),(-.204,.101,.153,'steel')]:
        box(m,cos(a)*r,sin(a)*r,z,.014,.028,l,.004,(0,0,a))
        box('gold',cos(a)*(r+.007),sin(a)*(r+.007),z,.002,.004,l*.86,.0008,(0,0,a))
# sprung rails and side-mounted graduated glass reserve
for s in [-1,1]:
    x=.043*s
    drum('silver',x,.112,-.212,.008,.264)
    for z in [-.315,-.155,-.101]:box('gold',x,.109,z,.037,.038,.018,.004)
    for i in range(6):drum('copper',s*.092,-.053,-.292+.021*i,.009,.025,'x',6)
    tube('bronze',[(s*.034,-.092,-.308),(s*.076,-.172,-.243),(s*.04,-.097,-.12),(s*.031,-.11,-.035)],.009)
for z in [-.292,-.037]:
    drum('gold',-.121,.036,z,.037,.033)
    drum('steel',-.121,.036,z+.012,.038,.007)
    box('steel',-.091,.035,z,.071,.056,.026,.004)
drum('glass',-.121,.036,-.166,.029,.233)
for y in [.012,.061]:
    drum('gold',-.144,y,-.166,.003,.239,n=10)
for i in range(19):
    box('ivory',-.151,.036,-.263+.0108*i,.002,.019 if i%5==0 else .009,.0015,.0003)
for i in range(6):
    ring('gold',-.121,.036,-.269+.0395*i,.029,.0016,n=24)
# Escapement, pressure gauge and oil cap
for m,r,d,y in [('iron',.058,.038,.108),('brass',.056,.019,.132),('gold',.052,.009,.144)]:drum(m,0,y,-.113,r,d,'y',48)
tube('copper',[(.06,.089,-.054),(.178,.207,-.059),(.164,-.144,-.339),(.079,-.045,-.331)],.009,32)
tube('iron',[(-.104,-.035,-.064),(-.152,-.146,-.092),(-.149,-.116,-.269),(-.093,-.05,-.328)],.012,36)
tube('gold',[(-.116,-.03,-.065),(-.149,-.128,-.11),(-.139,-.113,-.269),(-.093,-.05,-.328)],.004,28)
# Walnut and leather handgrip, hammer guard and magazine 
box('iron',0,-.104,-.18,.124,.078,.28,.021)
box('brass',0,-.142,-.101,.105,.019,.125,.007)
for s in [-1,1]:
    box('timber',s*.029,-.21,-.059,.034,.164,.087,.016,(-.29,0,0))
    for y in [-.273,-.163]:drum('gold',s*.045,y,-.059-(y+.21)*.3,.012,.008,'x',8)
for j in range(10):box('leather',0,-.156-.012*j,-.08+.0036*j,.091,.01,.1,.004,(-.29,0,0))
box('bronze',0,-.292,-.032,.096,.028,.111,.009,(-.29,0,0))
tube('brass',[(0,-.111,-.246),(0,-.2,-.264),(0,-.215,-.21),(0,-.185,-.12)],.01,24)
tube('steel',[(0,-.128,-.189),(0,-.17,-.185),(0,-.179,-.163),(0,-.173,-.15)],.009)
# segmented recessed indicator with upper shield
bolts(0,0,.048,.086,20,.004,'gold')
box('bronze',0,.005,.049,.164,.084,.021,.012)
box('steel',0,.005,.061,.149,.072,.009,.006)
box('gold',0,.053,.059,.155,.008,.036,.003)
for x in [-.069,.069]:
    for y in [-.024,.035]:drum('gold',x,y,.066,.004,.004,n=7)
for i in range(7):box('aqua',-.03+.01*i,-.054,.046,.005,.009,.006,.001)
part('cell')
drum('aqua',-.121,.036,-.16,.022,.206,n=40)
part('slide')
box('enamel',0,.098,-.246,.074,.046,.147,.009)
for i in range(10):box('gold',0,.119,-.294+i*.011,.06,.008,.002,.001)
for s in [-1,1]:
    sweep('copper',[(.043*s+.012*cos(i*.45),.11+.012*sin(i*.45),-.306+i*.00068) for i in range(164)],.0022,7)
for j in range(3):
    part('resonator'+str(j));r=[.138,.119,.1][j];m=['gold','enamel','brass'][j]
    for z,d,R,mm in [(0,.034,r,m),(.018,.007,r+.003,'steel'),(-.018,.006,r+.003,'gold')]:
        place(mm,profile(((R-.015,-d/2),(R,-d/2),(R+.002,-d*.25),(R+.002,d*.27),(R,d/2),(R-.015,d/2)),68,True),(0,0,z))
    ring('aqua',0,0,0,r+.002,.0039,n=64)
    for i in range(12-j*2):
        a=tau*i/(12-j*2);X,Y=cos(a),sin(a)
        box('steel',X*(r-.012),Y*(r-.012),0,.038,.021,.047,.004,(0,0,a))
        box('gold',X*(r+.006),Y*(r+.006),0,.005,.016,.036,.001,(0,0,a))
        drum('gold',X*r,Y*r,.025,.006,.007,n=6)
        if i%2==0:rod('brass',(.076*X,.076*Y,0),((r-.018)*X,(r-.018)*Y,0),.007)
# Grip assembly: articulated curved leather oversleeve with seam binding
part('gauntlet')
for i in range(4):
    y=-.18-i*.029;z=.012*i-.085
    tube('leather',[(.061,y,z),(.017,y,z-.103),(-.094,y,z-.083),(-.056,y,z+.009)],.019,19,14)
    tube('copper',[(.039,y-.012,z-.018),(.014,y-.012,z-.093),(-.086,y-.012,z-.077),(-.062,y-.012,z-.008)],.0016)
tube('leather',[(.024,-.214,.01),(-.081,-.221,-.011),(-.061,-.13,-.063),(-.09,-.097,-.121)],.027,18,14)
sweep('leather',[(.084,-.198,-.081),(.061,-.217,-.029),(.049,-.223,.021),(.068,-.238,.079),(.116,-.297,.141),(.136,-.338,.218)],[.037,.066,.067,.055,.077,.088],22)
for i in range(4):drum('iron' if i<3 else 'brass',.087+i*.008,-.264-i*.006,.092+i*.009,.077,.012,(.49,.43,0))
# Eight separately fractureable staves around the gold core
part('gyro')
ring('gold',0,0,0,.352,.023,n=56);ring('steel',0,0,.021,.371,.015,n=56)
for i in range(8):
    a=i*pi/4
    arc('enamel',0,0,0,.333,.412,.059,a+.04,a+.66,5)
    arc('aqua',0,0,.032,.389,.4,.011,a+.057,a+.616,6)
    box('brass',.368*cos(a),.368*sin(a),0,.131,.06,.124,.013,(0,0,a))
    drum('iron',.368*cos(a),.368*sin(a),.067,.023,.013,n=6)
part('shard')
arc('gold',0,-.382,0,.342,.4,.036,pi*.42,pi*.58,5)
box('steel',0,0,0,.086,.108,.091,.013)
drum('brass',0,0,.053,.024,.028,n=6)
part('raft')
for i in range(5):
    y=-.148+(i%2)*.187;z=.175*(i//2)-.172
    drum('timber',.082*sin(i*12),y,z,.129,1.23+.27*cos(i*1.6),'x',12)
    for s in [-1,1]:
        for j in range(7):
            a=j*tau/7
            rod('timber',(s*.472,y+.078*cos(a),z+.078*sin(a)),(s*(.578+random.random()*.25),y+.102*cos(a),z+.102*sin(a)),.023,6)
part('hoop')
for x in [-.433,.341]:
    box('steel',x,0,0,.092,.52,.652,.022)
    for y in [-.19,0,.18]:drum('gold',x,y,.331,.022,.029,n=6)
    for k in range(3):ring('timber',x+.065+.024*k,0,0,.312,.013,'x',22)
part('buoy')
for s in [-1,1]:
    tube('copper',[(.21*s,-.2,0),(.526*s,.148,0),(.28*s,.39,0),(.095*s,.48,0)],.016)
    drum('brass',s*.257,.049,0,.04,.27,'y',10)
    for i in range(4):drum('ivory',s*.257,.058*i,0,.062,.026,'y',16)
# Tabletop lock, cast surround, chart cabinet, tension wheel and loose hardware
part('cabinet')
for z,w,h,m in [(-.14,7.06,3.1,'iron'),(-.07,7.0,3.04,'bronze'),(.008,6.92,2.98,'steel'),(.042,6.83,2.87,'enamel'),(.075,6.76,2.82,'iron')]:
    box(m,0,0,z,w,h,.12,.052)
for x in [-3.34,3.34]:
    for y in [-1.38,1.38]:
        drum('gold',x,y,.149,.042,.042,n=16)
        box('iron',x,y,.173,.062,.009,.005,.002,(0,0,x*y))
part('dial')
for z,r,d,m in [(.01,.35,.063,'iron'),(.048,.322,.054,'gold'),(.08,.307,.054,'steel'),(.138,.28,.125,'brass'),(.214,.249,.054,'gold'),(.239,.228,.04,'enamel')]:drum(m,0,0,z,r,d,n=56)
for i in range(48):
    a=tau*i/48
    drum('gold',.279*cos(a),.279*sin(a),.132,.014,.11,n=6)
box('ivory',0,.174,.262,.026,.124,.011,.004)
ring('gold',0,0,.264,.117,.007);drum('brass',0,0,.264,.058,.027,n=8)
part('clasp')
box('bronze',0,0,0,.38,.31,.054,.03)
for i in range(3):drum('gold',0,0,.082+.026*i,.081-.016*i,.041,n=8)
for x in [-.137,.137]:drum('steel',x,0,.046,.029,.052,n=6)
part('stud')
drum('steel',0,0,0,.082,.065);drum('gold',0,0,.035,.064,.042,n=28)
box('iron',0,0,.056,.113,.013,.008,.003,(0,0,.53))
part('cradle')
for y,w,m in [(.012,.24,'iron'),(.029,.223,'gold'),(.041,.208,'enamel')]:box(m,0,y,0,w,.018,.154,.005)
for x in [-.074,.074]:
    drum('gold',x,.102,0,.018,.135,'y')
    for y in [.061,.139]:drum('bronze',x,y,0,.026,.019,'y')
arc('brass',0,.226,0,.102,.132,.065,pi,2*pi,27)
part('canal')
box('steel',0,-.28,-.11,6.9,3.73,.225,.064)
box('enamel',0,-.32,.017,6.72,3.46,.086,.037)
for x in [-3.37,3.37]:
    box('bronze',x,-.26,.168,.13,3.7,.41)
    for y in [-2.08,1.52]:box('gold',x,y,.272,.182,.168,.33)
for y in [-2.125,1.562]:
    box('brass',0,y,.168,6.893,.084,.41)
    for i in range(17):drum('steel',-3+i*.375,y,.383,.03,.04,n=6)
for s in [-1,1]:
    x=s*1.45
    for j in range(6):
        box('steel',x,-.93+j*.264,.36,.38,.252,.548,.032)
    for i in range(3):
        X=x+s*(.312+i*.16)
        drum('gold' if i==1 else 'steel',X,-.024,.322,.067,2.77,'y',16)
        for y in [-1.21,-.73,.8,1.15]:drum('bronze',X,y,.322,.092,.08,'y')
    chain(1.139*s,1.412,.597,.053,31)
    for i in range(3):
        tube('copper' if i==2 else 'bronze',[(x,.144*i,.223),(s*3,.865+.13*i,.353),(s*2.7,-1.08,.213),(s*3.47,-.16+.11*i,.2)],.034,29)
    gear(2.52*s,.659,.386,.457,28)
    gear(2.916*s,.015,.347,.202,15)
    wheel(2.443*s,-.47,.47,.268)
    box('enamel',x,-.039,.601,.278,2.156,.151,.033)
    for offset in [-.107,.107]:box('brass',x+offset,-.07,.674,.019,2.168,.03)
    for y in [-.918,-.74,.574,.782]:drum('gold',x,y,.692,.046,.054,n=6)
arch(0,-.214,.398,1.245,1.627,.375,'steel',23)
for r in [1.242,1.59]:
    arc('gold',0,-.214,.623,r,r+.04,.067,0,pi,44)
for i in range(21):
    a=pi*(i+.5)/21;drum('brass',1.412*cos(a),-.214+1.412*sin(a),.605,.051,.086,n=6)
box('bronze',0,1.199,.641,.458,.47,.182)
part('door')
for j in range(12):box('steel',(j-5.5)*.174,0,.056,.169,1.632,.137,.015)
for y in [-.768,.416,-.32]:
    box('brass',0,y,.141,2.07,.094,.122)
    for x in [-.89,-.45,0,.45,.89]:drum('iron',x,y,.213,.037,.036,n=6)
part('station')
for j in range(5):
    for i in range(-9,10):
        box('darkstone',i*1.17+(j%2)*.58,8.11+j*.45,-13,1.165,.442,.918,.014)
for s in [-1,1]:
    for j in range(18):
        box('darkstone',s*10.135,.12+j*.47,-12.73,1.22,.464,1.1,.015)
    for x in [1.64,4.66,7.84]:
        box('iron',x*s,7.74,-11.95,2.46,1.492,.27)
        box('glass',x*s,7.74,-11.77,2.16,1.148,.031)
        for j in range(11):
            box('brass' if j%5==0 else 'steel',x*s+(j-5)*.209,7.74,-11.68,.039,1.24,.067)
        for y in [7.3,7.74,8.18]:box('steel',x*s,y,-11.652,2.28,.044,.061)
    for j in range(6):
        z=-10-j*.52
        drum('iron',s*3.14,8.43,z,.11,5.62,'x')
box('darkstone',0,9.17,-12.5,22,.48,6)
for i in range(30):
    box('steel',-10.1+i*.693,7.06,-11.61,.133,1.41,.14)
for y in [6.51,7.26,7.75]:box('steel',0,y,-11.6,21,.046,.092)
box('iron',0,6.44,-12.04,21,.093,1.11)
# embossed brass rim on the rear chart and top dial
part('body')
for z in [-.13,-.09]:
    drum('gold',-.052,-.202,z,.01,.019,'x',8)
ring('gold',0,.151,-.113,.048,.003,'y',44)
for i in range(17):
    a=pi*2*i/17;drum('iron',.053*cos(a),.149,-.113+.053*sin(a),.0021,.004,'y',7)
part('cradle')
for x in [-.074,.074]:
    drum('brass',x,.145,0,.013,.164,'y')
    drum('gold',x,.191,0,.022,.016,'y')
part('body')
for side in [-1,1]:
    for y,z in [(-.271,-.061),(-.163,-.096)]:
        drum('gold',side*.048,y,z,.009,.012,'x',8)
    for i in range(4):
        box('brass',side*.044,-.154-i*.039,-.078+.012*i,.012,.008,.096,.001,(-.29,0,0))
