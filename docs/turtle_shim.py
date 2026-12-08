"""A small headless turtle subset, rendered as SVG after a program finishes."""
import math, html
_paths=[]
_bg='white'
class Turtle:
    def __init__(self,*args,**kwargs):
        self._x=0.; self._y=0.; self._angle=0.; self._pen=True; self._pencolor='black'; self._fillcolor='black'; self._width=1; self._filling=False; self._fill=[]
    def _line(self,x,y):
        x=float(x);y=float(y)
        if self._pen: _paths.append(('line',self._x,self._y,x,y,self._pencolor,self._width))
        self._x=x;self._y=y
        if self._filling:self._fill.append((x,y))
    def forward(self,d):
        a=math.radians(self._angle);self._line(self._x+float(d)*math.cos(a),self._y+float(d)*math.sin(a))
    fd=forward
    def backward(self,d):self.forward(-float(d))
    back=backward;bk=backward
    def left(self,a):self._angle=(self._angle+float(a))%360
    lt=left
    def right(self,a):self._angle=(self._angle-float(a))%360
    rt=right
    def goto(self,x,y=None):
        if y is None:x,y=x
        self._line(x,y)
    setpos=goto;setposition=goto
    def setx(self,x):self.goto(x,self._y)
    def sety(self,y):self.goto(self._x,y)
    def home(self):self.goto(0,0);self.setheading(0)
    def setheading(self,a):self._angle=float(a)%360
    seth=setheading
    def heading(self):return self._angle
    def position(self):return (self._x,self._y)
    pos=position
    def xcor(self):return self._x
    def ycor(self):return self._y
    def penup(self):self._pen=False
    pu=penup;up=penup
    def pendown(self):self._pen=True
    pd=pendown;down=pendown
    def isdown(self):return self._pen
    def pensize(self,w=None):
        if w is None:return self._width
        self._width=float(w)
    width=pensize
    def pencolor(self,c=None):
        if c is None:return self._pencolor
        self._pencolor=str(c)
    def fillcolor(self,c=None):
        if c is None:return self._fillcolor
        self._fillcolor=str(c)
    def color(self,*args):
        if not args:return (self._pencolor,self._fillcolor)
        self._pencolor=str(args[0]);self._fillcolor=str(args[-1])
    def begin_fill(self):self._filling=True;self._fill=[(self._x,self._y)]
    def end_fill(self):
        if self._filling and len(self._fill)>2:_paths.append(('polygon',self._fill[:],self._fillcolor))
        self._filling=False
    def circle(self,radius,extent=None,steps=None):
        radius=float(radius);extent=360 if extent is None else float(extent)
        if radius==0:return
        steps=int(steps or max(4,math.ceil(abs(extent)/5)))
        theta=extent/steps * (1 if radius>0 else -1)
        length=2*abs(radius)*math.sin(math.radians(abs(extent)/steps)/2)
        self.left(theta/2)
        for _ in range(steps):self.forward(length);self.left(theta)
        self.right(theta/2)
    def dot(self,size=5,color=None):_paths.append(('dot',self._x,self._y,float(size),str(color or self._pencolor)))
    def write(self,text,move=False,align='left',font=('Arial',8,'normal')):_paths.append(('text',self._x,self._y,str(text),self._pencolor,int(font[1])))
    def distance(self,x,y=None):
        if y is None:x,y=x
        return math.hypot(self._x-x,self._y-y)
    def towards(self,x,y=None):
        if y is None:x,y=x
        return math.degrees(math.atan2(y-self._y,x-self._x))%360
    def speed(self,*args):return 0
    def shape(self,*args):pass
    def hideturtle(self):pass
    ht=hideturtle
    def showturtle(self):pass
    st=showturtle
    def clear(self):_paths.clear()
    def reset(self):self.clear();self.__init__()
class _Screen:
    def bgcolor(self,c=None):return bgcolor(c)
    def tracer(self,*args):pass
    def update(self):pass
    def exitonclick(self):pass
    def mainloop(self):pass
    def setup(self,*args,**kwargs):pass
    def screensize(self,*args,**kwargs):pass
    def title(self,*args):pass
    def setworldcoordinates(self,*args):raise NotImplementedError('setworldcoordinates не поддерживается')
def Screen():return _Screen()
def bgcolor(c=None):
    global _bg
    if c is None:return _bg
    _bg=str(c)
def tracer(*args):pass
def update():pass
def done():pass
def exitonclick():pass
def mainloop():pass
def setup(*args,**kwargs):pass
def screensize(*args,**kwargs):pass
def title(*args):pass
def colormode(*args):pass
_default=Turtle()
for _name in ('forward','fd','backward','back','bk','left','lt','right','rt','goto','setpos','setposition','setx','sety','home','setheading','seth','heading','position','pos','xcor','ycor','penup','pu','up','pendown','pd','down','isdown','pensize','width','pencolor','fillcolor','color','begin_fill','end_fill','circle','dot','write','distance','towards','speed','shape','hideturtle','ht','showturtle','st','clear','reset'):
    globals()[_name]=getattr(_default,_name)
def _svg():
    esc=lambda v:html.escape(str(v),quote=True)
    parts=['<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="-400 -300 800 600"><rect x="-400" y="-300" width="800" height="600" fill="'+esc(_bg)+'"/>']
    for p in _paths:
        if p[0]=='line':parts.append('<line x1="%s" y1="%s" x2="%s" y2="%s" stroke="%s" stroke-width="%s" />'%(p[1],-p[2],p[3],-p[4],esc(p[5]),p[6]))
        elif p[0]=='polygon':parts.append('<polygon points="%s" fill="%s" />'%(' '.join('%s,%s'%(x,-y) for x,y in p[1]),esc(p[2])))
        elif p[0]=='dot':parts.append('<circle cx="%s" cy="%s" r="%s" fill="%s" />'%(p[1],-p[2],p[3]/2,esc(p[4])))
        elif p[0]=='text':parts.append('<text x="%s" y="%s" fill="%s" font-size="%s">%s</text>'%(p[1],-p[2],esc(p[4]),p[5],esc(p[3])))
    return ''.join(parts)+'</svg>'

