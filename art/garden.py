# Original model and product illustrations. Run in Blender 4.3 with Cycles.
import bpy,random,math,sys,os
from math import cos,sin,pi,radians,sqrt
from mathutils import Vector
random.seed(22)
R=random.uniform
mode=sys.argv[-2]
width=int(sys.argv[-1])
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.render.engine='CYCLES'
s.cycles.samples=48 if width<1000 else 92
s.cycles.use_denoising=False
s.cycles.max_bounces=4
s.cycles.diffuse_bounces=2
s.world=bpy.data.worlds.new('air')
s.world.use_nodes=True
s.world.node_tree.nodes['Background'].inputs[0].default_value=(.87,.92,1,1)
s.world.node_tree.nodes['Background'].inputs[1].default_value=.75
s.render.film_transparent=True
s.render.image_settings.file_format='PNG'
s.render.image_settings.color_mode='RGBA'
s.render.resolution_percentage=100
s.view_settings.view_transform='Khronos PBR Neutral'
s.view_settings.exposure=-.58
mats={}
def mat(color):
 if color in mats:return mats[color]
 m=bpy.data.materials.new(color);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF')
 p.inputs['Base Color'].default_value=tuple((int(color[i:i+2],16)/255)**2.2 for i in [0,2,4])+(1,)
 p.inputs['Roughness'].default_value=.23 if color=='352126' else .76
 p.inputs['Specular IOR Level'].default_value=.34
 if color in ['fff5dd','8dcd48','98cf49','48aa46','229862','f8e5c0','ff9c26','feb642']:
  t=m.node_tree.nodes.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=76;t.inputs['Detail'].default_value=2
  b=m.node_tree.nodes.new('ShaderNodeBump');b.inputs['Strength'].default_value=.19;b.inputs['Distance'].default_value=.013
  m.node_tree.links.new(t.outputs['Fac'],b.inputs['Height']);m.node_tree.links.new(b.outputs['Normal'],p.inputs['Normal'])
 mats[color]=m;return m
def add(ob,xyz,col=None,rot=(0,0,0),parent=None):
 ob.parent=parent;ob.location=xyz;ob.rotation_euler=tuple(map(radians,rot))
 if col:ob.data.materials.append(mat(col))
 return ob
def group(pos,rot=(0,0,0),size=1,parent=None):
 ob=bpy.data.objects.new('group',None);s.collection.objects.link(ob);ob.scale=(size,)*3
 return add(ob,pos,None,rot,parent)
def ball(pos,size,col,rot=(0,0,0),par=None):
 if isinstance(size,(float,int)):size=(size,)*3
 big=max(size)>.7
 bpy.ops.mesh.primitive_uv_sphere_add(segments=48 if big else 20,ring_count=32 if big else 14)
 o=bpy.context.object;o.scale=size;o["form"]="sphere"
 for f in o.data.polygons:f.use_smooth=True
 return add(o,pos,col,rot,par)
def box(pos,sz,col,rot=(0,0,0),par=None,b=.055):
 bpy.ops.mesh.primitive_cube_add(size=1);ob=bpy.context.object;ob.dimensions=sz;ob["form"]="box";ob["spec"]=list(sz)
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 mod=ob.modifiers.new('round','BEVEL');mod.width=b;mod.segments=5;ob.modifiers.new('normal','WEIGHTED_NORMAL')
 return add(ob,pos,col,rot,par)
def path(pts,rad,col,par=None):
 cu=bpy.data.curves.new('curve','CURVE');cu.dimensions='3D';cu.fill_mode='FULL';cu.bevel_depth=rad;cu.bevel_resolution=4;cu.resolution_u=10;cu.use_fill_caps=True
 sp=cu.splines.new('BEZIER');sp.bezier_points.add(len(pts)-1)
 for a,p in zip(sp.bezier_points,pts):a.co=p;a.handle_left_type='AUTO';a.handle_right_type='AUTO'
 ob=bpy.data.objects.new('smooth',cu);ob['form']='path';ob['spec']=str([list(pts),rad]);s.collection.objects.link(ob);return add(ob,(0,0,0),col,parent=par)
def lathe(prof,col,par,fac=1):
 v=[];f=[];n=48
 for j,(z,r) in enumerate(prof):
  for i in range(n):
   a=i*pi*2/n;v.append((cos(a)*r,sin(a)*r*fac,z))
   if j:
    b=j*n+i;c=j*n+(i+1)%n;f.append((b-n,c-n,c,b))
 me=bpy.data.meshes.new('turned');me.from_pydata(v,[],f);me.update()
 for a in me.polygons:a.use_smooth=True
 ob=bpy.data.objects.new('turned',me);ob['form']='lathe';ob['spec']=str([prof,fac]);s.collection.objects.link(ob);mod=ob.modifiers.new('soft','SUBSURF');mod.levels=1;mod.render_levels=2;return add(ob,(0,0,0),col,parent=par)
white='fff5dd';pink='ff9995';eye='352126';teal='14a591';wood='a1502b';leaf='58b53b'
def carrot(xyz,sz=1,tilt=-24,par=None):
 g=group(xyz,(0,tilt,0),sz,par)
 lathe([(-.92,0),(-.91,.09),(-.73,.16),(-.13,.34),(.24,.4),(.41,.34),(.47,.2),(.48,0)],'ff8116',g)
 for j,(x,y,z) in enumerate([(-.17,-.31,.20),(.16,-.285,-.12),(-.09,-.207,-.43)]):ball((x,y,z),(.114,.021,.023),'e55810',(0,8,25 if x>0 else -20),g)
 for i in [-1,0,1]:
  k=group((0,.05,.39),(R(-10,10),i*32,i*10),1,g)
  ball((0,0,.32),(.126,.09,.355 if i else .428),['58ad22','79c724','3a9d25'][i+1],par=k)
def flower(pos,col,sz=.8,tilt=0,par=None):
 g=group(pos,(0,tilt,0),sz,par)
 path([(0,0,-.14),(0,.05,.17),(.025,.06,.43)],.023,'459426',g)
 ball((-.08,0,.1),(.13,.04,.067),leaf,(0,32,0),g)
 h=group((0,0,.43),(R(20,63),0,R(-24,24)),1,g)
 for i in range(6):
  a=i*pi/3;ball((.115*sin(a),0,.115*cos(a)),(.071,.063,.114),col,(0,i*60,0),h)
 ball((0,-.06,0),(.096,.063,.096),'ffae00',par=h)
def mushroom(pos,sz=1,tilt=0,par=None):
 g=group(pos,(0,tilt,0),sz,par)
 ball((0,0,.21),(.17,.17,.3),white,par=g)
 lathe([(.35,0),(.34,.3),(.38,.43),(.52,.39),(.79,.2),(.8,0)],'ff4e28',g)
 for i in range(7):
  a=2*pi*i/7;ball((.324*cos(a),.324*sin(a),.581),(.072,.057,.075),white,(0,0,i*360/7),g)
 ball((-.035,-.07,.778),(.095,.099,.031),white,par=g)
def rabbit():
 g=group((-.45,-.14,.23),(0,0,-9),1.06)
 for i in [-1,1]:
  ball((i*.53,-.34,.34),(.47,.52,.34),white,(0,0,i*18),g)
 ball((0,.02,.93),(.91,.72,.93),white,par=g)
 ball((0,-.03,.69),(.9,.735,.625),'24a999',par=g)
 box((0,-.663,.99),(1.1,.18,.66),teal,par=g,b=.085)
 box((0,-.761,.89),(.55,.064,.32),'128c83',par=g,b=.03)
 for i in [-1,1]:
  box((i*.46,-.6,1.37),(.208,.14,.55),teal,(-31,0,0),g)
  ball((i*.44,-.75,1.235),(.089,.044,.089),'ffb22e',par=g)
 h=group((0,-.07,2.16),(12,-6,0),1,g)
 for i in [-1,1]:
  u=group((i*.5,0,.56),(0,i*15,0),1,h)
  ball((0,0,.72),(.34,.302,.987),white,par=u)
  ball((0,-.219,.79),(.196,.106,.713),'ffaaa2',par=u)
 ball((0,0,0),(1.247,.993,1.036),white,par=h)
 for i in [-1,1]:
  ball((i*.477,-.902,.018),(.116,.081,.158),eye,par=h)
  ball((i*.477-.027,-.977,.074),.035,'ffffff',par=h)
  ball((i*.704,-.8,-.19),(.179,.046,.10),pink,(0,0,30*i),h)
  path([(0,-1.001,-.14),(i*.056,-.991,-.227),(i*.134,-.97,-.213),(i*.159,-.964,-.18)],.021,eye,h)
 ball((0,-1,-.097),(.083,.046,.052),'613532',par=h)
 carrot((-.78,-.85,1.19),1.06,-40,g)
 ball((-1.04,-1.097,1.01),(.31,.35,.37),white,(10,-46,0),g)
 ball((.967,-.514,1.279),(.285,.327,.53),white,(20,39,-12),g)
def basket(pos,sz,ang=0,par=None):
 g=group(pos,(0,0,ang),sz,par)
 lathe([(0,0),(0,.5),(.05,.62),(.67,.8),(.71,.72),(.15,.5),(.14,0)],'af5625',g)
 for i in range(5):
  bpy.ops.mesh.primitive_torus_add(major_radius=.595+.043*i,minor_radius=.087)
  add(bpy.context.object,(0,0,.084+.141*i),'ffb642' if i%2==0 else 'e98c28',parent=g)
 path([(-.73,0,.6),(-.51,0,1.38),(0,0,1.61),(.51,0,1.38),(.73,0,.6)],.064,'ad5124',g)
 for i in [-1,0,1]:carrot((.385*i,-.15 if i else .1,.86 if i else .985),.78,22*i-6,g)
def scene():
 lathe([(-1.38,0),(-1.33,2.26),(-1,3.4),(-.60,4.135),(-.2,4.26),(0,4.19),(.14,0)],'b36a38',None,.705)
 lathe([(-.54,0),(-.49,3.83),(-.42,4.28),(-.225,4.48),(.025,4.45),(.176,4.18),(.285,3.36),(.28,0)],'98cf49',None,.713)
 for i in range(37):
  a=R(-2.48,-.72);r=R(.072,.16)
  ball((3.77*cos(a),2.69*sin(a),R(-.8,-.47)),(r,r,.73*r),random.choice(['e69046','8a442a','f3ac5a']))
 rabbit()
 for i in range(5):
  x=-3.62+i*.56
  box((x,1.07,.63),(.426,.147,1.13),'ffe5a5',(0,-4+i*2,0),b=.067)
 for z in [.56,.98]:box((-2.49,1.19,z),(2.84,.15,.155),'cf8442')
 path([(2.13,1.16,.1),(2.29,1.23,1.04),(2.19,1.24,2.52)],.255,wood)
 path([(2.2,1.18,1.13),(1.88,1.08,1.5),(1.5,.98,2.02)],.127,wood)
 for x,y,z,r,c in [(2.14,1.25,2.6,1.32,'48aa46'),(1.33,1.18,2.27,.9,'73bf39'),(3,1.36,2.21,1.03,'62bb36'),(2.11,.9,3.05,.986,'8dcd48'),(2.41,.66,2.1,.934,'6abe36'),(2.94,.75,2.68,.769,'8dcd48')]:
  ball((x,y,z),(r,r*.93,r),c)
 for x,y,z in [(1.54,.086,3.11),(2.73,-.14,2.33),(3.423,.15,2.77),(2.04,-.27,2.05)]:
  ball((x,y,z),.199,'ff4b29')
  ball((x+.092,y,z+.202),(.14,.08,.064),'178245',(0,-32,0))
 for x,y,z,r in [(-3.63,.423,.42,.63),(-2.13,.77,.56,.7),(-2.86,.54,.47,.48),(-1.6,1.53,.55,.77),(1.204,1.24,.54,.57),(2.71,.74,.6,.685),(3.4,.33,.56,.64),(3.91,.3,.29,.35)]:
  ball((x,y,z),(r,r,r),random.choice(['48aa46','229862','79be27']))
 for i in range(45):
  a=R(-pi,pi);d=R(.72, .92)
  x=4.26*d*cos(a);y=2.94*d*sin(a)
  if y>0 or abs(x)<1.16:continue
  for j in range(3):
   ball((x+.1*(j-1),y,.28),(.082,.073,R(.13,.26)),'65b324' if j%2 else '83c423',(0,(j-1)*36,0))
 for i in range(56):
  a=R(-pi,pi);d=R(.46, .95)
  x=4.21*d*cos(a);y=2.91*d*sin(a)
  if y>0 or abs(x)<.9:continue
  ball((x,y,.26 if d<.85 else .207),(R(.05,.11),.06,.037),random.choice(['ffdf35','fee9aa','bbdf3a','bde951']))
 for x,y,z,t,c in [(-3.44,-.65,1.64,-17,white),(-2.95,-.91,.91,19,'ff6988'),(-2.86,-1.84,1.05,-4,white),(-1.72,-1.93,.78,-8,'ffa700'),(-2.03,-1.85,.57,10,white),(3.37,-1.03,1.48,16,white),(3.63,-.81,.64,36,'ff9112'),(2.77,-1.44,.7,18,'fffcd0'),(.692,-2.25,1.23,14,white),(1.126,-2.14,.764,10,'ff7666'),(1.14,.08,1,-11,'ffcc13'),(-1.88,.02,1.4,-5,white)]:
  flower((x,y,.24),c,z,t)
 for i in range(6):
  a=-1.25+R(-.13,.13);y=-1.17-.265*i
  ball((-.56+i*.119,y,.256 if i<5 else .201),(.435-.024*i,.161,.092),'f4d9a6',(0,0,8*(-1)**i))
 mushroom((-2.61,-.58,.223),1.415,-15)
 mushroom((-2.13,-1.02,.232),.83,13)
 basket((1.95,-1.01,.26),1.033,13)
def light(p,energy,size,col):
 d=bpy.data.lights.new('light','AREA');d.energy=energy;d.shape='DISK';d.size=size;d.color=col
 l=bpy.data.objects.new('light',d);s.collection.objects.link(l);l.location=p;l.rotation_euler=(Vector((0,0,1))-l.location).to_track_quat('-Z','Y').to_euler()
light((-4.7,-5,9),1100,5,(1,.87,.72));light((3,4.5,7),1320,4.2,(1,.94,.73));light((5,-6,4),480,5,(.78,.92,1))
target=1.24;scale=9.48
if mode=='map':
 import ast,json
 scene()
 bpy.context.view_layer.update()
 rows=[]
 for ob in s.objects:
  if ob.type not in ['CURVE','MESH'] or not ob.data.materials:continue
  form=ob.get('form','ring')
  if form=='sphere' and max(ob.scale)<.115 and ob.parent==None:continue
  spec=ob.get('spec',[])
  if form=='ring':spec=[max(v.co.x for v in ob.data.vertices)-.087,.087]
  if type(spec)==str:spec=ast.literal_eval(spec)
  rows.append([form,ob.data.materials[0].name,[round(x,5) for row in ob.matrix_world for x in row],list(spec)])
 with open(os.path.join(os.path.dirname(__file__),'../src/garden/map.json'),'w') as out:json.dump(rows,out,separators=(',',':'))
 print('saved',len(rows))
 sys.exit()
elif mode=='bloom':
 flower((-.05,0,-.18),'fff9ed',2,-8)
 flower((.35,-.24,-.14),'ff7782',1.42,20)
 ball((0,0,-.069),(.41,.36,.25),'65ad2e')
 target=.375;scale=1.99
elif mode=='island':scene()
elif mode=='pick':
 carrot((0,0,0),1,38);target=.08;scale=2.35
elif mode=='basket':
 basket((0,0,0),1,15);target=.866;scale=2.28
elif mode=='compare':
 mushroom((-.31,.3,0),1.6,-13);mushroom((.38,-.16,0),1,17);target=.61;scale=2.27
elif mode=='pip':
 rabbit();target=2.57;scale=5.05
elif mode=='bee':
 ball((0,0,0),(.723,.56,.55),'ffb21a')
 for x in [.04,.39]:
  r=.564*sqrt(1-(x/.72)**2);ball((x,0,0),(.115,r+.02,r+.02),'5c3324')
 for i in [-1,1]:
  ball((-.141,-.44*i,.1),.051,eye)
  ball((.126,.313*i,.664),(.18,.249,.473),white,(-i*30,18,0))
 target=.21;scale=2.36
else:raise Exception(mode)
bpy.ops.object.camera_add();cam=bpy.context.object;cam.data.type='ORTHO';cam.data.ortho_scale=scale;cam.location=(0,-20,target+7.1);cam.rotation_euler=(Vector((0,0,target))-cam.location).to_track_quat('-Z','Y').to_euler();s.camera=cam
s.render.resolution_x=width;s.render.resolution_y=round(width*(.81 if mode=='island' else 1))
s.render.filepath='/tmp/'+mode+'.png'
bpy.ops.render.render(write_still=True)
