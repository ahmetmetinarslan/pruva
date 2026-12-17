"""Shared Stylized PBR material palette, geometry helpers, and glTF export utilities for Pruva (Blender 5.3)."""
import math
import os
import bpy
import bmesh
from mathutils import Vector, Euler


def srgb_to_linear(c: float) -> float:
    if c <= 0.04045:
        return c / 12.92
    return ((c + 0.055) / 1.055) ** 2.4


def hex_rgba(hex_str: str) -> tuple[float, float, float, float]:
    h = hex_str.lstrip("#")
    r = srgb_to_linear(int(h[0:2], 16) / 255.0)
    g = srgb_to_linear(int(h[2:4], 16) / 255.0)
    b = srgb_to_linear(int(h[4:6], 16) / 255.0)
    return (r, g, b, 1.0)


def clear_scene() -> None:
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for col in list(bpy.data.collections):
        bpy.data.collections.remove(col)
    for mesh in list(bpy.data.meshes):
        bpy.data.meshes.remove(mesh)
    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat)
    for cam in list(bpy.data.cameras):
        bpy.data.cameras.remove(cam)
    for light in list(bpy.data.lights):
        bpy.data.lights.remove(light)


def get_or_create_material(
    name: str,
    hex_color: str,
    roughness: float = 0.55,
    metallic: float = 0.0,
    emission_hex: str | None = None,
    emission_strength: float = 0.0,
    coat_weight: float = 0.0,
) -> bpy.types.Material:
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_rgba(hex_color)
    bsdf.inputs["Roughness"].default_value = max(0.06, min(0.95, roughness))
    bsdf.inputs["Metallic"].default_value = 1.0 if metallic >= 0.5 else 0.0
    if "Coat Weight" in bsdf.inputs and coat_weight > 0.0:
        bsdf.inputs["Coat Weight"].default_value = coat_weight
        bsdf.inputs["Coat Roughness"].default_value = 0.18
    if emission_hex and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = hex_rgba(emission_hex)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def init_palette() -> dict[str, bpy.types.Material]:
    """Art-directed Stylized PBR material family for Pruva (calibrated to pbr.md ranges)."""
    return {
        # Harbor masonry & timber
        "concrete_deck": get_or_create_material("ConcreteDeck", "#C4BBA6", roughness=0.82),
        "concrete_coping": get_or_create_material("ConcreteCoping", "#D8D0BE", roughness=0.78),
        "concrete_wet": get_or_create_material("ConcreteWet", "#7F7B70", roughness=0.28),
        "stone_breakwater": get_or_create_material("StoneBreakwater", "#858177", roughness=0.88),
        "stone_dark": get_or_create_material("StoneDark", "#5D5A52", roughness=0.86),
        "wood_timber": get_or_create_material("WoodTimber", "#7A5436", roughness=0.76),
        "wood_crate": get_or_create_material("WoodCrate", "#A67749", roughness=0.72),
        "rubber_fender": get_or_create_material("RubberFender", "#2D3136", roughness=0.78),
        # Architecture
        "plaster_cream": get_or_create_material("PlasterCream", "#E4DAC3", roughness=0.78),
        "terracotta": get_or_create_material("Terracotta", "#B45538", roughness=0.72),
        "warehouse_wall": get_or_create_material("WarehouseWall", "#9EA6AB", roughness=0.68),
        "warehouse_roof": get_or_create_material("WarehouseRoof", "#3A5468", roughness=0.58),
        "beacon_white": get_or_create_material("BeaconWhite", "#EAE4D5", roughness=0.62),
        "beacon_red": get_or_create_material("BeaconRed", "#D44D3A", roughness=0.54),
        # Metals & machinery
        "steel_dark": get_or_create_material("SteelDark", "#333D47", roughness=0.45, metallic=1.0),
        "steel_light": get_or_create_material("SteelLight", "#B8C0C6", roughness=0.32, metallic=1.0),
        "brass": get_or_create_material("Brass", "#E2B55A", roughness=0.24, metallic=1.0),
        "equipment_yellow": get_or_create_material("EquipmentYellow", "#E29F2B", roughness=0.42, coat_weight=0.25),
        "hazard_stripe": get_or_create_material("HazardStripe", "#2F3438", roughness=0.58),
        "glass_cabin": get_or_create_material(
            "GlassCabin", "#16445C", roughness=0.24, emission_hex="#3789A1", emission_strength=0.13, coat_weight=0.6
        ),
        "beacon_glow": get_or_create_material(
            "BeaconGlow", "#FFF1C9", roughness=0.18, emission_hex="#FFD578", emission_strength=3.2
        ),
        "nav_green": get_or_create_material(
            "NavGreen", "#34D399", roughness=0.35, emission_hex="#34D399", emission_strength=1.4
        ),
        "nav_red": get_or_create_material(
            "NavRed", "#EF4444", roughness=0.35, emission_hex="#EF4444", emission_strength=1.4
        ),
        # Vessels & hulls
        "hull_antifoul": get_or_create_material("HullAntifoul", "#8E3329", roughness=0.58),
        "waterline_band": get_or_create_material("WaterlineBand", "#2F453B", roughness=0.28),
        "tug_red": get_or_create_material("TugRed", "#C84333", roughness=0.44, coat_weight=0.3),
        "tug_cream": get_or_create_material("TugCream", "#E8DFC8", roughness=0.52),
        "coaster_blue": get_or_create_material("CoasterBlue", "#2E6A8E", roughness=0.48),
        "bulk_ochre": get_or_create_material("BulkOchre", "#5D6B54", roughness=0.56),
        "bulk_cargo": get_or_create_material("BulkCargo", "#9C7B52", roughness=0.86),
        "container_teal": get_or_create_material("ContainerTeal", "#244F6E", roughness=0.46),
        "tanker_slate": get_or_create_material("TankerSlate", "#384654", roughness=0.48),
        "fuel_orange": get_or_create_material("FuelOrange", "#E57627", roughness=0.42, coat_weight=0.25),
        "deck_gray": get_or_create_material("DeckGray", "#576169", roughness=0.72),
        "cargo_red": get_or_create_material("CargoRed", "#B84737", roughness=0.58),
        "cargo_teal": get_or_create_material("CargoTeal", "#2D7D82", roughness=0.56),
        "cargo_mustard": get_or_create_material("CargoMustard", "#D9982B", roughness=0.58),
        "cargo_cream": get_or_create_material("CargoCream", "#DFD6C1", roughness=0.64),
        # Sailors
        "sailor_oilskin": get_or_create_material("SailorOilskin", "#E6A82E", roughness=0.56),
        "sailor_navy": get_or_create_material("SailorNavy", "#233C57", roughness=0.68),
        "sailor_skin": get_or_create_material("SailorSkin", "#D4A383", roughness=0.62),
        "rope_hemp": get_or_create_material("RopeHemp", "#C9AC77", roughness=0.85),
        "locked_ghost": get_or_create_material("LockedGhost", "#8EA1AD", roughness=0.78),
    }


def ensure_collection(name: str, parent: bpy.types.Collection | None = None) -> bpy.types.Collection:
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    col = bpy.data.collections.new(name)
    if parent is None:
        bpy.context.scene.collection.children.link(col)
    else:
        parent.children.link(col)
    return col


def link_obj(obj: bpy.types.Object, col: bpy.types.Collection) -> bpy.types.Object:
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)
    return obj


def add_bevel(obj: bpy.types.Object, width: float = 0.04, segments: int = 2) -> None:
    mod = obj.modifiers.new(name="Bevel", type="BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(32.0)
    mod.harden_normals = False


def set_smooth_weighted(obj: bpy.types.Object) -> None:
    if obj.type != "MESH":
        return
    for poly in obj.data.polygons:
        poly.use_smooth = True


def make_box(
    name: str,
    size: tuple[float, float, float],
    loc: tuple[float, float, float],
    mat: bpy.types.Material,
    col: bpy.types.Collection,
    bevel: float = 0.04,
    rot: tuple[float, float, float] = (0.0, 0.0, 0.0),
    parent: bpy.types.Object | None = None,
) -> bpy.types.Object:
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= size[0]
        v.co.y *= size[1]
        v.co.z *= size[2]
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    link_obj(obj, col)
    if parent:
        obj.parent = parent
    if bevel > 0.0:
        add_bevel(obj, bevel, 2)
    set_smooth_weighted(obj)
    return obj


def make_cylinder(
    name: str,
    radius_bottom: float,
    radius_top: float,
    depth: float,
    loc: tuple[float, float, float],
    mat: bpy.types.Material,
    col: bpy.types.Collection,
    segments: int = 16,
    bevel: float = 0.02,
    rot: tuple[float, float, float] = (0.0, 0.0, 0.0),
    parent: bpy.types.Object | None = None,
) -> bpy.types.Object:
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segments,
        radius1=radius_bottom,
        radius2=radius_top,
        depth=depth,
    )
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    link_obj(obj, col)
    if parent:
        obj.parent = parent
    if bevel > 0.0:
        add_bevel(obj, bevel, 1)
    set_smooth_weighted(obj)
    return obj


def make_hull(
    name: str,
    length: float,
    beam: float,
    draft: float,
    freeboard: float,
    col: bpy.types.Collection,
    mat_antifoul: bpy.types.Material,
    mat_waterline: bpy.types.Material,
    mat_hull: bpy.types.Material,
    mat_deck: bpy.types.Material,
    taper_bow: float = 0.16,
    taper_stern: float = 0.72,
    sheer_bow: float = 0.45,
    parent: bpy.types.Object | None = None,
) -> bpy.types.Object:
    """
    Create a stylized boat/ship hull oriented with BOW facing -Y (glTF +Z) and waterline at Z=0.
    Uses clean multi-section lofting with 3 material bands (antifoul, waterline, freeboard, deck).
    """
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm = bmesh.new()

    # Y stations from stern (+length/2) to bow (-length/2)
    stations = [
        (0.50, taper_stern * 0.85, 0.25, 0.25),
        (0.41, 0.91, 0.00, 0.05),
        (0.28, 1.00, 0, 0.04),
        (0.05, 1.00, 0.00, 0.00),
        (-0.22, 0.97, 0.02, 0.12),
        (-0.34, 0.85, 0.07, 0.22),
        (-0.43, 0.61, 0.10, 0.28),
        (-0.48, 0.34, 0.21, sheer_bow * 0.9),
        (-0.50, taper_bow, 0.35, sheer_bow),
    ]


    half_b = beam * 0.5

    # Vertical profile z fractions for each station: keel, bilge, waterline-low, waterline-high, gunwale
    rings = []
    for y_frac, w_scale, z_lift, s_lift in stations:
        y = y_frac * length
        w = half_b * w_scale
        z_keel = -draft + z_lift * draft
        z_bilge = -draft * 0.45 + z_lift * draft * 0.5
        z_wl0 = -0.14
        z_wl1 = 0.18
        z_top = freeboard + s_lift

        pts = [
            Vector((0.0, y, z_keel)),
            Vector((w * 0.72, y, z_bilge)),
            Vector((w * 0.98, y, z_wl0)),
            Vector((w * 1.02, y, z_wl1)),
            Vector((w * 1.06, y, z_top)),
            Vector((-w * 1.06, y, z_top)),
            Vector((-w * 1.02, y, z_wl1)),
            Vector((-w * 0.98, y, z_wl0)),
            Vector((-w * 0.72, y, z_bilge)),
        ]
        ring_verts = [bm.verts.new(p) for p in pts]
        rings.append(ring_verts)

    # Connect rings with faces and assign material index by vertical band
    n_pts = len(rings[0])
    for i in range(len(rings) - 1):
        r0 = rings[i]
        r1 = rings[i + 1]
        for j in range(n_pts):
            jn = (j + 1) % n_pts
            # Top deck opening between idx 4 and 5 gets deck material
            v_quad = [r0[j], r0[jn], r1[jn], r1[j]]
            try:
                f = bm.faces.new(v_quad)
            except ValueError:
                continue
            if j == 4:
                f.material_index = 3  # deck
            elif j in (2, 6):
                f.material_index = 1  # waterline band
            elif j in (3, 5):
                f.material_index = 2  # upper freeboard
            else:
                f.material_index = 0  # antifoul bottom

    # Cap stern (ring 0) and bow (ring -1)
    try:
        f_stern = bm.faces.new(list(reversed(rings[0])))
        f_stern.material_index = 2
    except ValueError:
        pass
    try:
        f_bow = bm.faces.new(rings[-1])
        f_bow.material_index = 2
    except ValueError:
        pass

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat_antifoul)
    obj.data.materials.append(mat_waterline)
    obj.data.materials.append(mat_hull)
    obj.data.materials.append(mat_deck)
    link_obj(obj, col)
    if parent:
        obj.parent = parent
    add_bevel(obj, 0.085, 2)
    set_smooth_weighted(obj)
    trim = Details("Gunwale", col, parent)
    for side in (-1, 1):
        points = [(side * half_b * w * 1.06, y * length, freeboard + lift) for y,w,_,lift in stations]
        for a,b in zip(points, points[1:]):
            trim.rod(a, b, 0.083, "ivory")
            trim.rod((a[0],a[1],a[2]-0.24), (b[0],b[1],b[2]-0.24), 0.055, "gold")
    trim.finish()
    return obj


def make_empty(
    name: str,
    loc: tuple[float, float, float],
    col: bpy.types.Collection,
    parent: bpy.types.Object | None = None,
) -> bpy.types.Object:
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_type = "PLAIN_AXES"
    obj.location = loc
    link_obj(obj, col)
    if parent:
        obj.parent = parent
    return obj


def select_hierarchy(root_objs: list[bpy.types.Object]) -> None:
    bpy.ops.object.select_all(action="DESELECT")
    stack = list(root_objs)
    while stack:
        obj = stack.pop()
        obj.select_set(True)
        stack.extend(obj.children)
    if root_objs:
        bpy.context.view_layer.objects.active = root_objs[0]


def export_glb(root_objs: list[bpy.types.Object], out_path: str) -> None:
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    select_hierarchy(root_objs)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_normals=True,
        export_texcoords=True,
        export_materials="EXPORT",
    )


def render_preview(
    out_png: str,
    cam_loc: tuple[float, float, float] = (18.0, -22.0, 14.0),
    target: tuple[float, float, float] = (0.0, 0.0, 1.0),
    width: int = 960,
    height: int = 540,
) -> None:
    if bpy.app.background:
        return
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.filepath = out_png

    # Ensure world & sun lighting for inspection render
    if scene.world is None:
        scene.world = bpy.data.worlds.new("PreviewWorld")
    scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = hex_rgba("#87B9D9")
        bg.inputs[1].default_value = 0.85

    sun_data = bpy.data.lights.new("PreviewSun", type="SUN")
    sun_data.energy = 3.0
    sun_data.color = hex_rgba("#FFE7C4")[:3]
    sun_obj = bpy.data.objects.new("PreviewSun", sun_data)
    sun_obj.rotation_euler = (math.radians(52), math.radians(15), math.radians(-38))
    scene.collection.objects.link(sun_obj)

    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_data.lens = 38.0
    cam_obj = bpy.data.objects.new("PreviewCam", cam_data)
    cam_obj.location = cam_loc
    direction = Vector(target) - Vector(cam_loc)
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    bpy.ops.render.render(write_still=True)

    # Remove temporary preview camera & sun so exports stay clean
    bpy.data.objects.remove(cam_obj, do_unlink=True)
    bpy.data.cameras.remove(cam_data)
    bpy.data.objects.remove(sun_obj, do_unlink=True)
    bpy.data.lights.remove(sun_data)


# Batch repeated architectural details per moving parent for a small draw-call budget.
class Details:
    colors = dict(ivory="#FFF1CB", gold="#F3B53B", ocean="#126882", shadow="#163447",
                  leaf="#367756", pine="#174D42", clay="#CA5535", tile="#EC8750",
                  rock="#85796C", sand="#D9B47D", paint="#DF3929", sage="#789452")

    def __init__(self, name, collection, parent):
        self.bm = bmesh.new()
        self.mesh = bpy.data.meshes.new(name)
        self.obj = bpy.data.objects.new(name, self.mesh)
        collection.objects.link(self.obj)
        self.obj.parent = parent
        self.slots = {}

    def piece(self, center, size, color, shape="box", rotation=None):
        bm = self.bm
        if shape == "box":
            verts = bmesh.ops.create_cube(bm, size=1)["verts"]
        elif shape == "stone":
            verts = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.5)["verts"]
        else:
            verts = bmesh.ops.create_cone(bm, segments=10, cap_ends=True, radius1=0.5,
                                          radius2=0.5 * shape, depth=1)["verts"]
        if color not in self.slots:
            self.slots[color] = len(self.slots)
            self.mesh.materials.append(get_or_create_material("Pruva_"+color, self.colors[color], 0.66))
        for vert in verts:
            vert.co *= Vector(size)
            if rotation:
                vert.co.rotate(rotation)
            vert.co += Vector(center)
            for face in vert.link_faces:
                face.material_index = self.slots[color]

    def rod(self, start, end, radius, color):
        a, b = Vector(start), Vector(end)
        self.piece((a+b)/2, (2*radius, 2*radius, (a-b).length), color, 1,
                   (b-a).to_track_quat("Z", "Y"))

    def finish(self):
        self.bm.to_mesh(self.mesh)
        self.bm.free()


def dress_coast(col, root, tower, wh, lh):
    import random
    rng = random.Random(84)
    coast = Details("AegeanCoast", col, root)
    part = coast.piece
    for x in range(-50, 56, 6):
        part((x, 43, 0), (17, 21, rng.uniform(14, 24)), "sage" if x%4 else "leaf", "stone")
        part((x, 32, 2), (13, 11, 4), "sand", "stone")
        for y in (30, 38):
            if rng.random() < 0.43 or (y == 30 and -8 < x < 9):
                continue
            floor = 3 if y == 30 else 6
            height = rng.uniform(2.7, 6.8)
            y += rng.uniform(-1.2, 1.2)
            width = rng.uniform(4, 5.6)
            top = floor + height
            part((x,y,floor+height/2), (width,4.4,height), rng.choice(["ivory","ivory","sand"]))
            for sign in (-1,1):
                part((x,y+sign*1.22,top+0.5), (width+.55,2.85,.32),
                     "clay" if x%4 else "tile", rotation=Euler((-sign*0.44,0,0)))
            part((x+1.3,y+.8,top+1.36), (.54,.54,1.3), "ivory")
            for dx in (-1.15,1.15):
                part((x+dx,y-2.24,top-1.45), (1.14,.18,1.45), "ocean")
                part((x+dx,y-2.39,top-2.18), (1.4,.42,.18), "ivory")
        for i in range(rng.randrange(1, 4)):
            tx,ty = x+rng.uniform(-3,3),rng.uniform(25,28)
            if tx > 22: ty = max(ty, 27.3)
            h = rng.uniform(4,8)
            part((tx,ty,3), (.38,.38,4), "rock", .75)
            part((tx,ty,4+h*.43), (2.2,2.2,h), "pine" if i else "leaf", .09)
    for x in range(-9,9,3):
        part((x,30,5),(5,6,6), "leaf" if x%2 else "sage","stone")
    for i in range(55):
        t = i/54
        x = -50.5 + 16*t*t + rng.uniform(-1.8,1.8)
        z = -19 + 58*t
        part((x,-z,.3),(rng.uniform(3,6),4,rng.uniform(2,5)),rng.choice(["rock","sand"]),"stone",
             Euler((.25,.24,i)))
    for x in range(-31,32,4):
        part((x,8.5,1.69), (2,.14,.04), "ivory")
        part((x,2.34,1.8), (1.9,.4,.08), "gold")
    for x in (-32,-18,-5,19):
        for i in range(3):
            part((x+i*.6,21+i,3.4),(.45,.45,4),"rock",.8)
            part((x+i*.6,21+i,5.8),(3.2,3.4,4.5),"leaf" if i else "sage","stone")
    coast.finish()
    building = Details("HarborWindows",col,tower)
    for x in (-2.45,-1.25,0,1.25,2.45):
        building.piece((x,-2.64,10.2),(.14,.2,2.25),"ivory")
    for x in (-2.3,0,2.3):
        building.piece((x,-3.34,2.2),(1.25,.2,2.25),"ocean")
    for h in (5.3,7.3):
        building.piece((0,-2.33,h),(1.2,.22,1.15),"ocean")
    building.piece((1,0,14),(2,.13,.94),"paint")
    building.finish()
    shed=Details("AntrepoRoof",col,wh)
    for side in (-1,1):
        angle=Euler((-side*.31,0,0))
        shed.piece((0,side*2.79,6.07),(20.7,6.05,.34),"clay",rotation=angle)
        for x in range(-10,11):
            shed.piece((x,side*2.79,6.28),(.12,6,.12),"tile",rotation=angle)
    shed.piece((0,0,7.17),(20.8,.42,.35),"tile")
    for x in range(-9,10,2):
        shed.piece((x,-5.06,4.43),(1.66,.2,.87),"ocean")
    shed.finish()
    rail=Details("LanternRail",col,lh)
    for i in range(12):
        a=i*math.pi/6
        x,y=1.88*math.cos(a),1.88*math.sin(a)
        rail.rod((x,y,9.6),(x,y,10.58),.065,"shadow")
        rail.rod((x,y,10.58),(1.88*math.cos(a+.524),1.88*math.sin(a+.524),10.58),.08,"shadow")
    for h in (3,5.5,8):
        rail.piece((0,-(2.6-.116*h),h),(.68,.34,1.03),"shadow")
    rail.finish()


def dress_unit(root,col):
    detail = Details("DeckFittings",col,root)
    for obj in list(root.children):
        if obj.name.endswith(("_Win","_Windows")):
            x,y,h = obj.location
            width, depth, height = [max(v.co[i] for v in obj.data.vertices)*2 for i in range(3)]
            detail.piece((0,y,h),(width+.08,depth+.34,height+.12),"shadow")
            for i in range(5):
                detail.piece(((i/4-.5)*width,y-depth/2-.2,h),(.1,.13,height+.15),"ivory")
            detail.piece((0,y,h+.57),(width+.32,depth+.58,.19),"paint")
            detail.piece((0,y,h+.88),(.12,.12,.62),"shadow")
            detail.piece((0,y,h+1.17),(1.13,.14,.12),"ivory")
        if obj.name.startswith("Cargo_") and root.name in ("ShipContainerRoot","ShipCoasterRoot"):
            ribs = Details("CargoTrim",col,obj)
            if root.name == "ShipContainerRoot":
                for j in range(8):
                    ribs.piece((0,-1.52+.43*j,.699),(2,.085,.034),"shadow")
                for side in (-1,1):
                    for j in range(8):
                        ribs.piece((side*1.05,-1.52+.43*j,0),(.045,.065,1.26),"shadow")
            else:
                for dx in (-.7,.7):
                    ribs.piece((dx,0,0),(.12,1.34,1.13),"sand")
                ribs.piece((0,0,.56),(2.16,.12,.04),"rock")
            ribs.finish()
        if obj.name.endswith("_Super"):
            w = max(v.co.x for v in obj.data.vertices)
            for side in (-1,1):
                for j in range(4):
                    detail.piece((side*(w+.025),obj.location.y-.86+j*.56,obj.location.z),
                                 (.09,.35,.4),"shadow")
                detail.piece((side*(w+.09),obj.location.y,obj.location.z-.68),(.46,2.15,.43),"tile","stone")
        if obj.name.endswith("_Funnel"):
            detail.piece((0,obj.location.y,obj.location.z+.72),(.79,.79,.28),"shadow",1)
        if obj.name.endswith("_Hull"):
            length = -min(v.co.y for v in obj.data.vertices)*2
            top = max(v.co.z for v in obj.data.vertices)
            beam = max(v.co.x for v in obj.data.vertices)
            if length > 10:
                for side in (-1,1):
                    for i in range(7):
                        y = (-.19 + i*.075)*length
                        detail.piece((side*(beam-.05),y,top-1.02),(.17,.39,.28),"shadow")
                        detail.rod((side*beam*.96,y,top-.54),(side*beam*.96,y,top+.04),.045,"ivory")
                    detail.rod((side*beam*.96,-length*.19,top+.04),(side*beam*.96,.26*length,top+.04),.052,"ivory")
                detail.piece((0,-.385*length,top-.07),(.78,.78,.38),"shadow",1)
                detail.piece((0,-.385*length,top+.14),(.86,.86,.13),"gold",1)
                detail.piece((0,length*.39,top-.08),(beam*1.35,.54,.24),"ivory")
            for side in (-1,1):
                detail.piece((side*length*.05,-.39*length,top),(.28,.35,.62),"gold",1)
                detail.rod((side*.3,-.47*length,top+.28),(side*length*.108,-.31*length,top+.28),.065,"ivory")
                for j in range(3):
                    t=j/2
                    x=side*(.3*(1-t)+length*.108*t)
                    y=(-.47+.16*t)*length
                    detail.rod((x,y,top-.34),(x,y,top+.28),.05,"ivory")
    if root.name == "CraneRoot":
        detail.obj.parent=bpy.data.objects["CraneBoom"]
        for side in (-1,1):
            x=side*.5
            detail.rod((x,0,.1),(x,-7.55,4.35),.14,"gold")
            detail.rod((x,0,1.6),(x,-7.55,4.45),.12,"gold")
            for i in range(8):
                a,b=i/8,(i+1)/8
                detail.rod((x,-7.55*a,.1+4.25*a),(x,-7.55*b,1.6+2.85*b),.08,"gold")
    if root.name in ("TruckRoot","ExcavatorRoot"):
        for side in (-1,1):
            detail.piece((side*.58,-2.05,1.02),(.34,.15,.24),"ivory")
    if root.name == "SailorRoot":
        detail.piece((0,-.19,1.91),(.57,.46,.1),"gold")
    detail.finish()
