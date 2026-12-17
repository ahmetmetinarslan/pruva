"""Build stylized vessels, harbor machinery, and mooring sailors in Blender 5.3 and export GLBs."""
import math
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import bpy
import importlib
import blender_utils
importlib.reload(blender_utils)
from blender_utils import (
    clear_scene,
    ensure_collection,
    init_palette,
    make_box,
    make_cylinder,
    make_empty,
    make_hull,
    export_glb,
    render_preview,
)

OUT_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, "../../public/assets/models"))
PREVIEW_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, "../../previews"))
os.makedirs(PREVIEW_DIR, exist_ok=True)


def build_tugboat() -> str:
    clear_scene()
    pal = init_palette()
    col = ensure_collection("Tugboat")
    root = make_empty("TugboatRoot", (0, 0, 0), col)

    # Bow points -Y in Blender (+Z in Three.js)
    make_hull(
        "Tug_Hull",
        length=7.2,
        beam=3.2,
        draft=0.95,
        freeboard=1.1,
        col=col,
        mat_antifoul=pal["hull_antifoul"],
        mat_waterline=pal["waterline_band"],
        mat_hull=pal["tug_red"],
        mat_deck=pal["deck_gray"],
        taper_bow=0.22,
        taper_stern=0.78,
        sheer_bow=0.35,
        parent=root,
    )
    # Chunky bow bumper + side tire fenders
    make_box("Tug_BowBumper", (1.6, 0.7, 0.75), (0, -3.55, 0.95), pal["rubber_fender"], col, bevel=0.14, parent=root)
    for side in (-1, 1):
        for y in (-1.4, 0.4, 2.0):
            make_cylinder(f"Tug_Tire_{side}_{y}", 0.36, 0.36, 0.24, (side * 1.65, y, 0.65), pal["rubber_fender"], col, 12, 0.04, rot=(0, math.pi / 2, 0), parent=root)

    # Wheelhouse cabin
    make_box("Tug_CabinLower", (2.1, 2.4, 1.35), (0, 0.25, 1.72), pal["tug_cream"], col, bevel=0.06, parent=root)
    make_box("Tug_Bridge", (1.9, 1.9, 1.15), (0, -0.05, 2.9), pal["tug_cream"], col, bevel=0.06, parent=root)
    make_box("Tug_Windows", (1.96, 1.65, 0.55), (0, -0.18, 3.0), pal["glass_cabin"], col, bevel=0.02, parent=root)
    make_box("Tug_Roof", (2.15, 2.15, 0.22), (0, -0.05, 3.55), pal["tug_red"], col, bevel=0.05, parent=root)

    # Funnel & mast
    make_cylinder("Tug_Funnel", 0.36, 0.28, 1.45, (0, 1.35, 2.65), pal["equipment_yellow"], col, 12, 0.03, parent=root)
    make_cylinder("Tug_FunnelTop", 0.31, 0.31, 0.32, (0, 1.35, 3.35), pal["steel_dark"], col, 12, 0.02, parent=root)
    make_cylinder("Tug_Mast", 0.07, 0.05, 1.3, (0, -0.1, 4.2), pal["steel_light"], col, 8, parent=root)
    make_box("Tug_Beacon", (0.24, 0.24, 0.24), (0, -0.1, 4.9), pal["beacon_glow"], col, 0.03, parent=root)
    # Tow bit at stern (+Y)
    make_cylinder("Tug_TowBit", 0.18, 0.22, 0.65, (0, 2.35, 1.35), pal["brass"], col, 10, 0.02, parent=root)

    out = os.path.join(OUT_DIR, "tugboat.glb")
    blender_utils.dress_unit(root, col)
    export_glb([root], out)
    render_preview(os.path.join(PREVIEW_DIR, "preview_tugboat.png"), cam_loc=(9.5, -10.5, 6.0), target=(0, 0, 1.5))
    return "tugboat.glb"


def build_coaster() -> str:
    clear_scene()
    pal = init_palette()
    col = ensure_collection("ShipCoaster")
    root = make_empty("ShipCoasterRoot", (0, 0, 0), col)

    make_hull(
        "Coaster_Hull",
        length=12.6,
        beam=4.4,
        draft=1.1,
        freeboard=1.45,
        col=col,
        mat_antifoul=pal["hull_antifoul"],
        mat_waterline=pal["waterline_band"],
        mat_hull=pal["coaster_blue"],
        mat_deck=pal["deck_gray"],
        taper_bow=0.14,
        taper_stern=0.72,
        sheer_bow=0.52,
        parent=root,
    )
    # Stern wheelhouse (+Y)
    make_box("Coaster_Super", (3.2, 2.8, 2.0), (0, 3.8, 2.45), pal["tug_cream"], col, bevel=0.07, parent=root)
    make_box("Coaster_Bridge", (3.5, 1.9, 1.1), (0, 3.45, 3.85), pal["tug_cream"], col, bevel=0.06, parent=root)
    make_box("Coaster_Win", (3.56, 1.4, 0.5), (0, 3.25, 3.95), pal["glass_cabin"], col, bevel=0.02, parent=root)
    make_cylinder("Coaster_Funnel", 0.34, 0.28, 1.5, (0, 4.7, 4.4), pal["cargo_red"], col, 12, 0.03, parent=root)

    # Cargo hold coaming + 3 removable crate cargo units (named Cargo_0..2)
    make_box("Coaster_HatchRim", (2.9, 5.2, 0.45), (0, -0.8, 1.65), pal["steel_dark"], col, bevel=0.04, parent=root)
    for i, cy in enumerate([-2.3, -0.8, 0.7]):
        make_box(f"Cargo_{i}", (2.2, 1.3, 1.1), (0, cy, 2.35), pal["wood_crate"], col, bevel=0.05, parent=root)

    out = os.path.join(OUT_DIR, "ship_coaster.glb")
    blender_utils.dress_unit(root, col)
    export_glb([root], out)
    return "ship_coaster.glb"


def build_bulk() -> str:
    clear_scene()
    pal = init_palette()
    col = ensure_collection("ShipBulk")
    root = make_empty("ShipBulkRoot", (0, 0, 0), col)

    make_hull(
        "Bulk_Hull",
        length=16.5,
        beam=5.4,
        draft=1.4,
        freeboard=1.8,
        col=col,
        mat_antifoul=pal["hull_antifoul"],
        mat_waterline=pal["waterline_band"],
        mat_hull=pal["bulk_ochre"],
        mat_deck=pal["deck_gray"],
        taper_bow=0.16,
        taper_stern=0.78,
        sheer_bow=0.45,
        parent=root,
    )
    make_box("Bulk_Super", (4.0, 3.2, 2.6), (0, 5.2, 3.05), pal["tug_cream"], col, bevel=0.08, parent=root)
    make_box("Bulk_Bridge", (4.6, 2.0, 1.2), (0, 4.9, 4.75), pal["tug_cream"], col, bevel=0.06, parent=root)
    make_box("Bulk_Win", (4.66, 1.5, 0.55), (0, 4.65, 4.85), pal["glass_cabin"], col, bevel=0.02, parent=root)
    make_cylinder("Bulk_Funnel", 0.45, 0.36, 1.8, (0, 6.2, 5.2), pal["equipment_yellow"], col, 12, 0.03, parent=root)

    # 2 Bulk cargo holds with removable bulk ore mounds (Cargo_0..4)
    for h_y in (-3.2, 0.8):
        make_box(f"Bulk_Hold_{h_y}", (3.8, 3.4, 0.65), (0, h_y, 2.05), pal["steel_dark"], col, bevel=0.05, parent=root)
    for i, (cx, cy) in enumerate([(-0.6, -3.5), (0.6, -2.8), (0.0, 0.3), (-0.7, 1.2), (0.7, 1.2)]):
        make_cylinder(f"Cargo_{i}", 1.15, 0.35, 1.05, (cx, cy, 2.55), pal["bulk_cargo"], col, 10, 0.08, parent=root)

    out = os.path.join(OUT_DIR, "ship_bulk.glb")
    blender_utils.dress_unit(root, col)
    export_glb([root], out)
    return "ship_bulk.glb"


def build_container() -> str:
    clear_scene()
    pal = init_palette()
    col = ensure_collection("ShipContainer")
    root = make_empty("ShipContainerRoot", (0, 0, 0), col)

    make_hull(
        "Container_Hull",
        length=18.0,
        beam=5.6,
        draft=1.45,
        freeboard=1.95,
        col=col,
        mat_antifoul=pal["hull_antifoul"],
        mat_waterline=pal["waterline_band"],
        mat_hull=pal["container_teal"],
        mat_deck=pal["deck_gray"],
        taper_bow=0.14,
        taper_stern=0.82,
        sheer_bow=0.55,
        parent=root,
    )
    # Tall aft bridge tower
    make_box("Cont_Super", (4.2, 2.8, 3.2), (0, 6.0, 3.5), pal["tug_cream"], col, bevel=0.08, parent=root)
    make_box("Cont_Bridge", (5.2, 1.8, 1.15), (0, 5.7, 5.45), pal["tug_cream"], col, bevel=0.06, parent=root)
    make_box("Cont_Win", (5.26, 1.4, 0.55), (0, 5.45, 5.55), pal["glass_cabin"], col, bevel=0.02, parent=root)
    make_cylinder("Cont_Funnel", 0.42, 0.34, 1.8, (0, 6.9, 5.7), pal["cargo_red"], col, 12, 0.03, parent=root)

    # 6 colorful shipping containers (Cargo_0..5)
    c_mats = [pal["cargo_red"], pal["cargo_mustard"], pal["cargo_teal"], pal["cargo_cream"], pal["cargo_red"], pal["cargo_teal"]]
    positions = [
        (-1.2, -3.4, 2.6),
        (1.2, -3.4, 2.6),
        (-1.2, 0.5, 2.6),
        (1.2, 0.5, 2.6),
        (-1.2, .5, 4.05),
        (1.2, .5, 4.05),
    ]
    for i, (cx, cy, cz) in enumerate(positions):
        make_box(f"Cargo_{i}", (2.1, 3.5, 1.4), (cx, cy, cz), c_mats[i], col, bevel=0.04, parent=root)

    out = os.path.join(OUT_DIR, "ship_container.glb")
    blender_utils.dress_unit(root, col)
    export_glb([root], out)
    render_preview(os.path.join(PREVIEW_DIR, "preview_container_ship.png"), cam_loc=(15.0, -18.0, 10.0), target=(0, 0, 2.2))
    return "ship_container.glb"


def build_tanker() -> str:
    clear_scene()
    pal = init_palette()
    col = ensure_collection("ShipTanker")
    root = make_empty("ShipTankerRoot", (0, 0, 0), col)

    make_hull(
        "Tanker_Hull",
        length=16.8,
        beam=5.3,
        draft=1.35,
        freeboard=1.75,
        col=col,
        mat_antifoul=pal["hull_antifoul"],
        mat_waterline=pal["waterline_band"],
        mat_hull=pal["tanker_slate"],
        mat_deck=pal["cargo_red"],
        taper_bow=0.18,
        taper_stern=0.80,
        sheer_bow=0.45,
        parent=root,
    )
    make_box("Tanker_Super", (4.0, 2.8, 2.6), (0, 5.4, 3.0), pal["tug_cream"], col, bevel=0.08, parent=root)
    make_box("Tanker_Bridge", (4.6, 1.8, 1.15), (0, 5.1, 4.65), pal["tug_cream"], col, bevel=0.06, parent=root)
    make_box("Tanker_Win", (4.66, 1.4, 0.52), (0, 4.9, 4.75), pal["glass_cabin"], col, bevel=0.02, parent=root)
    make_cylinder("Tanker_Funnel", 0.42, 0.34, 1.6, (0, 6.3, 5.0), pal["fuel_orange"], col, 12, 0.03, parent=root)
    # Central deck pipeline + 4 drum cargo pallets (Cargo_0..3)
    make_cylinder("Tanker_Pipe", 0.22, 0.22, 8.2, (0, -0.5, 2.05), pal["steel_light"], col, 10, 0.02, rot=(math.pi / 2, 0, 0), parent=root)
    for i, (cx, cy) in enumerate([(-1.25, -2.5), (1.25, -2.5), (-1.25, 1.2), (1.25, 1.2)]):
        make_cylinder(f"Cargo_{i}", 0.72, 0.72, 1.35, (cx, cy, 2.45), pal["fuel_orange"], col, 12, 0.03, parent=root)

    out = os.path.join(OUT_DIR, "ship_tanker.glb")
    blender_utils.dress_unit(root, col)
    export_glb([root], out)
    return "ship_tanker.glb"


def build_naval():
    """Fictional visiting corvette, with a clean forward deck and aft landing circle."""
    clear_scene()
    pal = init_palette()
    col = ensure_collection("NavalVisit")
    root = make_empty("NavalRoot", (0, 0, 0), col)
    grey = blender_utils.get_or_create_material("SeaGrey", "#7897A5", .5)
    make_hull("Naval_Hull", 17.8, 4.8, 1.25, 1.58, col, pal["hull_antifoul"],
              pal["waterline_band"], grey, pal["tanker_slate"], .09, .92, .68, root)
    make_box("BridgeBase", (3.8, 6.2, 1.65), (0, .4, 2.28), grey, col, .28, parent=root)
    make_box("Pilothouse", (3.4, 2.6, 1.35), (0, -1.4, 3.6), grey, col, .20, parent=root)
    make_box("Naval_Win", (3.44, 2.35, .54), (0, -1.52, 3.93), pal["glass_cabin"], col, .08, parent=root)
    make_cylinder("Tower", .86, .28, 3.85, (0,.64,4.8), grey, col, 8, .06, parent=root)
    deck = blender_utils.Details("LandingDeck", col, root)
    deck.piece((0,.64,6.92),(.88,.88,.9),"ivory","stone")
    for side in (-1, 1):
        deck.piece((side*.94,2.42,3.53),(.9,1.25,1.35),"shadow",.82)
        deck.piece((side*1.75,.38,2.47),(.53,2.1,.5),"tile","stone")
    for i in range(20):
        a = i * math.pi / 10
        deck.rod((1.4*math.cos(a),5.76+1.4*math.sin(a),1.69),
                 (1.4*math.cos(a+.314),5.76+1.4*math.sin(a+.314),1.69),.055,"ivory")
    for x in (-.45,.45):
        deck.piece((x,5.76,1.69),(.16,1.5,.07),"gold")
    deck.piece((0,5.76,1.69),(1,.16,.07),"gold")
    deck.finish()
    blender_utils.dress_unit(root,col)
    export_glb([root], os.path.join(OUT_DIR, "ship_naval.glb"))
    return "ship_naval.glb"


def build_fuel_barge() -> str:
    clear_scene()
    pal = init_palette()
    col = ensure_collection("FuelBarge")
    root = make_empty("FuelBargeRoot", (0, 0, 0), col)

    make_hull(
        "Barge_Hull",
        length=6.6,
        beam=3.1,
        draft=0.75,
        freeboard=0.95,
        col=col,
        mat_antifoul=pal["hull_antifoul"],
        mat_waterline=pal["waterline_band"],
        mat_hull=pal["fuel_orange"],
        mat_deck=pal["deck_gray"],
        taper_bow=0.45,
        taper_stern=0.85,
        sheer_bow=0.18,
        parent=root,
    )
    make_cylinder("Barge_Tank1", 0.72, 0.72, 2.4, (-0.7, -0.4, 1.55), pal["beacon_white"], col, 14, 0.03, rot=(math.pi / 2, 0, 0), parent=root)
    make_cylinder("Barge_Tank2", 0.72, 0.72, 2.4, (0.7, -0.4, 1.55), pal["beacon_white"], col, 14, 0.03, rot=(math.pi / 2, 0, 0), parent=root)
    make_box("Barge_Cab", (1.6, 1.3, 1.4), (0, 1.8, 1.65), pal["tug_cream"], col, bevel=0.05, parent=root)
    make_box("Barge_Win", (1.64, 1.0, 0.45), (0, 1.6, 1.95), pal["glass_cabin"], col, bevel=0.02, parent=root)
    make_cylinder("Barge_Nozzle", 0.14, 0.12, 1.3, (0, -2.0, 1.55), pal["steel_dark"], col, 8, 0.01, rot=(math.radians(55), 0, 0), parent=root)

    out = os.path.join(OUT_DIR, "fuel_barge.glb")
    blender_utils.dress_unit(root, col)
    export_glb([root], out)
    return "fuel_barge.glb"


def build_crane() -> str:
    clear_scene()
    pal = init_palette()
    col = ensure_collection("Crane")
    root = make_empty("CraneRoot", (0, 0, 0), col)

    # Portal gantry base (Z=0 at quay deck)
    for lx in (-1.3, 1.3):
        for ly in (-1.3, 1.3):
            make_box(f"Crane_Leg_{lx}_{ly}", (0.45, 0.45, 2.8), (lx, ly, 1.4), pal["steel_dark"], col, bevel=0.03, parent=root)
    make_box("Crane_Platform", (3.2, 3.2, 0.45), (0, 0, 2.9), pal["equipment_yellow"], col, bevel=0.05, parent=root)

    # Rotating turret pivot at (0, 0, 3.15)
    turret = make_empty("CraneTurret", (0, 0, 3.15), col, parent=root)
    make_box("Crane_House", (2.1, 2.8, 1.65), (0, 0.35, 0.95), pal["equipment_yellow"], col, bevel=0.06, parent=turret)
    make_box("Crane_Counterweight", (2.2, 1.1, 1.25), (0, 1.75, 0.75), pal["hazard_stripe"], col, bevel=0.05, parent=turret)
    make_box("Crane_Cab", (1.05, 1.25, 1.4), (-1.15, -0.55, 1.0), pal["glass_cabin"], col, bevel=0.04, parent=turret)

    # Articulated Boom pivot at (0, -0.9, 1.3) inside turret (points forward -Y / glTF +Z)
    boom = make_empty("CraneBoom", (0, -0.9, 1.3), col, parent=turret)
    make_box("Crane_BoomArm", (0.58, 8.2, 0.52), (0, -4.0, 2.4), pal["equipment_yellow"], col, bevel=0.04, rot=(math.radians(-30), 0, 0), parent=boom)
    make_box("Crane_BoomTip", (0.7, 0.7, 0.5), (0, -7.5, 4.45), pal["hazard_stripe"], col, bevel=0.03, parent=boom)

    # Hook & cable hanging from boom tip
    hook = make_empty("CraneHook", (0, -7.5, 4.2), col, parent=boom)
    make_cylinder("Crane_Cable", 0.04, 0.04, 3.2, (0, 0, -1.6), pal["steel_light"], col, 8, 0.0, parent=hook)
    make_box("Crane_Spreader", (1.6, 0.8, 0.35), (0, 0, -3.25), pal["equipment_yellow"], col, bevel=0.03, parent=hook)

    out = os.path.join(OUT_DIR, "crane.glb")
    blender_utils.dress_unit(root, col)
    export_glb([root], out)
    render_preview(os.path.join(PREVIEW_DIR, "preview_crane.png"), cam_loc=(9.0, -11.0, 7.5), target=(0, -2.0, 3.5))
    return "crane.glb"


def build_excavator() -> str:
    clear_scene()
    pal = init_palette()
    col = ensure_collection("Excavator")
    root = make_empty("ExcavatorRoot", (0, 0, 0), col)

    # Wheels
    for sx in (-0.92, 0.92):
        for sy in (-1.05, 1.05):
            make_cylinder(f"Exc_Wheel_{sx}_{sy}", 0.52, 0.52, 0.42, (sx, sy, 0.52), pal["rubber_fender"], col, 14, 0.04, rot=(0, math.pi / 2, 0), parent=root)
    make_box("Exc_Chassis", (1.65, 2.7, 0.65), (0, 0.1, 0.78), pal["steel_dark"], col, bevel=0.05, parent=root)
    make_box("Exc_Engine", (1.5, 1.4, 1.05), (0, 0.75, 1.5), pal["equipment_yellow"], col, bevel=0.06, parent=root)
    make_box("Exc_Cab", (1.25, 1.15, 1.25), (0, -0.35, 1.65), pal["glass_cabin"], col, bevel=0.05, parent=root)

    # Loader arm & bucket facing -Y (glTF +Z)
    arm = make_empty("LoaderArm", (0, -0.7, 1.15), col, parent=root)
    for sx in (-0.7, 0.7):
        make_box(f"Exc_Arm_{sx}", (0.2, 1.85, 0.25), (sx, -0.85, -0.15), pal["equipment_yellow"], col, bevel=0.03, rot=(math.radians(20), 0, 0), parent=arm)
    make_box("Exc_Bucket", (1.85, 0.95, 0.85), (0, -1.9, -0.5), pal["steel_dark"], col, bevel=0.04, parent=arm)

    out = os.path.join(OUT_DIR, "excavator.glb")
    blender_utils.dress_unit(root, col)
    export_glb([root], out)
    return "excavator.glb"


def build_truck() -> str:
    clear_scene()
    pal = init_palette()
    col = ensure_collection("Truck")
    root = make_empty("TruckRoot", (0, 0, 0), col)

    for sx in (-0.95, 0.95):
        for sy in (-1.45, 0.65, 1.65):
            make_cylinder(f"Truck_Wheel_{sx}_{sy}", 0.45, 0.45, 0.34, (sx, sy, 0.45), pal["rubber_fender"], col, 14, 0.03, rot=(0, math.pi / 2, 0), parent=root)
    make_box("Truck_Frame", (1.6, 4.2, 0.36), (0, 0.1, 0.62), pal["steel_dark"], col, bevel=0.03, parent=root)
    # Cab at front (-Y)
    make_box("Truck_Cab", (1.82, 1.45, 1.55), (0, -1.3, 1.48), pal["tug_red"], col, bevel=0.07, parent=root)
    make_box("Truck_Windshield", (1.64, 0.25, 0.62), (0, -1.98, 1.72), pal["glass_cabin"], col, bevel=0.02, parent=root)
    # Cargo bed (+Y)
    make_box("Truck_Bed", (1.92, 2.55, 0.95), (0, 0.92, 1.25), pal["cargo_cream"], col, bevel=0.04, parent=root)
    make_box("Truck_CargoLoad", (1.65, 2.1, 0.72), (0, 0.92, 1.75), pal["wood_crate"], col, bevel=0.04, parent=root)

    out = os.path.join(OUT_DIR, "truck.glb")
    blender_utils.dress_unit(root, col)
    export_glb([root], out)
    return "truck.glb"


def build_sailor() -> str:
    clear_scene()
    pal = init_palette()
    col = ensure_collection("Sailor")
    root = make_empty("SailorRoot", (0, 0, 0), col)

    # Chunky stylized sailor (height ~1.8m so clearly readable from RTS camera)
    make_cylinder("Sailor_LegL", 0.16, 0.18, 0.72, (-0.20, 0, 0.36), pal["sailor_navy"], col, 10, 0.02, parent=root)
    make_cylinder("Sailor_LegR", 0.16, 0.18, 0.72, (0.20, 0, 0.36), pal["sailor_navy"], col, 10, 0.02, parent=root)

    torso = make_empty("Torso", (0, 0, 0.72), col, parent=root)
    make_cylinder("Sailor_Jacket", 0.34, 0.28, 0.72, (0, 0, 0.36), pal["sailor_oilskin"], col, 12, 0.04, parent=torso)
    make_cylinder("Sailor_Head", 0.24, 0.22, 0.38, (0, 0, 0.88), pal["sailor_skin"], col, 12, 0.06, parent=torso)
    make_cylinder("Sailor_Cap", 0.28, 0.22, 0.18, (0, 0.02, 1.12), pal["sailor_navy"], col, 12, 0.03, parent=torso)
    make_box("Sailor_CapBrim", (0.34, 0.24, 0.06), (0, -0.22, 1.04), pal["sailor_navy"], col, 0.02, parent=torso)

    arm_l = make_empty("LeftArm", (-0.38, 0, 0.60), col, parent=torso)
    make_cylinder("Sailor_ArmLMesh", 0.11, 0.10, 0.55, (0, 0, -0.25), pal["sailor_oilskin"], col, 10, 0.02, parent=arm_l)

    arm_r = make_empty("RightArm", (0.38, 0, 0.60), col, parent=torso)
    make_cylinder("Sailor_ArmRMesh", 0.11, 0.10, 0.55, (0, 0, -0.25), pal["sailor_oilskin"], col, 10, 0.02, parent=arm_r)
    make_cylinder("Sailor_RopeCoil", 0.18, 0.18, 0.10, (0, -0.05, -0.52), pal["rope_hemp"], col, 10, 0.02, parent=arm_r)

    out = os.path.join(OUT_DIR, "sailor.glb")
    blender_utils.dress_unit(root, col)
    export_glb([root], out)
    return "sailor.glb"


def build_all() -> dict:
    exported = [
        build_tugboat(),
        build_coaster(),
        build_bulk(),
        build_container(),
        build_tanker(),
        build_naval(),
        build_fuel_barge(),
        build_crane(),
        build_excavator(),
        build_truck(),
        build_sailor(),
    ]
    return {"exported": exported}


result = build_all()

