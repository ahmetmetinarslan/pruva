"""Articulated highway tractor and removable export container."""
import math
import sys
from pathlib import Path
import bpy
from mathutils import Euler

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here))
from blender_utils import (Details, clear_scene, ensure_collection, init_palette,
                           make_box, make_empty, export_glb)

clear_scene()
col = ensure_collection("Highway")
pal = init_palette()
root = make_empty("FreightRoot", (0, 0, 0), col)
cab = make_empty("Tractor", (0, 0, 0), col)
trailer = make_empty("Trailer", (0, 0, 0), col)
cab.parent = root
trailer.parent = root
load = make_empty("Manifest", (0, 0, 0), col)
load.parent = trailer

def box(parent, name, size, center, paint, bevel=.04):
    return make_box(name, size, center, pal[paint], col, bevel=bevel, parent=parent)

box(cab,"Sleeper",(2.55,2.75,2.95),(0,-2.65,2.23),"cargo_teal",.2)
box(cab,"Fairing",(2.45,2.16,.56),(0,-2.47,3.85),"cargo_cream",.17)
box(cab,"Panoramic",(2.28,.16,1.02),(0,-4.01,2.81),"glass_cabin",.07)
box(cab,"Bumper",(2.67,.25,.52),(0,-4.06,.86),"cargo_cream")
box(cab,"Grille",(1.7,.18,1.03),(0,-4.02,1.64),"steel_dark")
box(trailer,"Flatbed",(2.65,8,.33),(0,3.25,1.23),"steel_dark")
box(load,"ExportBox",(2.55,7.85,2.75),(0,3.25,2.77),"cargo_mustard",.08)

for parent, axles in [(cab,[-3.18,-.48,.64]),(trailer,[5.12,6.25])]:
    detail = Details("RunningGear",col,parent)
    part = detail.piece
    for side in (-1,1):
        for y in axles:
            for x,r,w,color in [(1.08,1.08,.49,"shadow"),(1.34,.7,.07,"sand"),(1.39,.36,.11,"ocean")]:
                part((side*x,y,.55),(r,r,w),color,1,Euler((0,math.pi/2,0)))
    if parent == cab:
        part((0,-1.38,.75),(1.9,5.25,.43),"shadow")
        for y in range(5):
            part((0,-4.135,1.32+y*.16),(1.5,.07,.055),"ivory")
        for side in (-1,1):
            part((side*1.29,-3,2.8),(.08,1.58,.94),"shadow")
            part((side*1.32,-2.63,2.1),(.09,2.49,.15),"gold")
            part((side*1.06,-4.2,1.08),(.39,.13,.29),"ivory")
            part((side*1.56,-3.79,2.75),(.24,.3,.68),"shadow")
            detail.rod((side*1.2,-3.65,3.18),(side*1.56,-3.79,3),.07,"shadow")
            part((side*1.2,-1.2,1.47),(.27,.28,1.8),"ivory",1)
            for step in range(2):
                part((side*1.27,-1.9,.72+step*.32),(.32,.94,.11),"sand")
        for x in [-.91,-.45,0,.45,.91]:
            part((x,-3.64,3.91),(.19,.16,.11),"gold")
    else:
        for side in [-1,1]:
            part((side*1.22,2.35,.82),(.15,3.83,.44),"ivory")
            part((side*1.07,7.29,1.09),(.47,.12,.21),"paint")
            for i in range(10):
                part((side*1.34,-.42+i*.8,1.27),(.08,.34,.13),"gold")
    detail.finish()

ribs = Details("DoorLocks",col,load)
for i in range(17):
    y = -.36+i*.45
    ribs.piece((0,y,4.17),(2.41,.08,.06),"sand")
    for side in [-1,1]:
        ribs.piece((side*1.28,y,2.79),(.07,.085,2.42),"sand")
for x in [-1.16,-.87,-.27,.27,.87,1.16]:
    ribs.rod((x,7.21,1.5),(x,7.21,4.08),.05,"shadow")
ribs.piece((0,7.24,2.77),(2.44,.09,.1),"ivory")
ribs.finish()
export_glb([root],str(here.parents[1]/"public/assets/models/highway.glb"))

