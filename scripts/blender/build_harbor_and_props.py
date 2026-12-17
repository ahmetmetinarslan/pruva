"""Build stylized harbor environment and channel buoys in Blender 5.3 and export GLB."""
import math
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import bpy
import bmesh
import importlib
from mathutils import Vector

import blender_utils
importlib.reload(blender_utils)
from blender_utils import (
    clear_scene,
    ensure_collection,
    init_palette,
    make_box,
    make_cylinder,
    make_empty,
    add_bevel,
    set_smooth_weighted,
    link_obj,
    export_glb,
    render_preview,
)

OUT_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, "../../public/assets/models"))
PREVIEW_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, "../../previews"))
os.makedirs(PREVIEW_DIR, exist_ok=True)


def t2b(x: float, y: float, z: float) -> tuple[float, float, float]:
    """Convert Three.js world coordinates (X, Y-up, Z) to Blender coordinates (X, -Z, Y)."""
    return (x, -z, y)


def add_fender_pilings(
    col: bpy.types.Collection,
    pal: dict,
    xs: list[float],
    z_three: float,
    parent: bpy.types.Object,
    prefix: str = "Fender",
) -> None:
    for idx, x in enumerate(xs):
        make_cylinder(
            f"{prefix}_Pile_{idx}",
            0.24,
            0.22,
            2.9,
            t2b(x, 0.35, z_three),
            pal["wood_timber"],
            col,
            segments=10,
            bevel=0.02,
            parent=parent,
        )
        make_box(
            f"{prefix}_Tire_{idx}",
            (0.56, 0.24, 0.56),
            t2b(x, 0.85, z_three + 0.14),
            pal["rubber_fender"],
            col,
            bevel=0.05,
            parent=parent,
        )


def add_bollards_for_berth(
    col: bpy.types.Collection,
    pal: dict,
    berth_idx: int,
    bx: float,
    bz: float,
    dx_list: list[float],
    dz_offset: float,
    parent: bpy.types.Object,
) -> None:
    for j, dx in enumerate(dx_list):
        x = bx + dx
        z = bz + dz_offset
        base = make_cylinder(
            f"Bollard_B{berth_idx}_{j}_Base",
            0.34,
            0.30,
            0.14,
            t2b(x, 1.67, z),
            pal["steel_dark"],
            col,
            segments=12,
            bevel=0.02,
            parent=parent,
        )
        make_cylinder(
            f"Bollard_B{berth_idx}_{j}_Post",
            0.16,
            0.19,
            0.46,
            t2b(x, 1.94, z),
            pal["brass"],
            col,
            segments=12,
            bevel=0.02,
            parent=parent,
        )
        make_cylinder(
            f"Bollard_B{berth_idx}_{j}_Cap",
            0.24,
            0.22,
            0.08,
            t2b(x, 2.18, z),
            pal["brass"],
            col,
            segments=12,
            bevel=0.02,
            parent=parent,
        )
        _ = base


def add_lamppost(col: bpy.types.Collection, pal: dict, name: str, x: float, z: float, parent: bpy.types.Object) -> None:
    make_cylinder(f"{name}_Pole", 0.14, 0.09, 4.2, t2b(x, 3.7, z), pal["steel_dark"], col, 10, 0.01, parent=parent)
    make_box(f"{name}_Arm", (0.2, 0.8, 0.14), t2b(x, 5.75, z + 0.35), pal["steel_dark"], col, 0.02, parent=parent)
    make_box(f"{name}_Lamp", (0.36, 0.42, 0.18), t2b(x, 5.62, z + 0.65), pal["beacon_glow"], col, 0.03, parent=parent)


def build_harbor() -> None:
    clear_scene()
    pal = init_palette()
    col = ensure_collection("Harbor")

    root = make_empty("HarborRoot", (0, 0, 0), col)

    # 1. Main Quay (Three.js: x in [-36, +33], z in [-26, -1.5], y top = 1.6)
    # Lower wet base in water + upper concrete deck + coping edge
    make_box("Quay_WetBase", (69.0, 24.5, 2.0), t2b(-1.5, -0.1, -13.75), pal["concrete_wet"], col, bevel=0.06, parent=root)
    make_box("Quay_Deck", (69.0, 24.5, 1.0), t2b(-1.5, 1.1, -13.75), pal["concrete_deck"], col, bevel=0.06, parent=root)
    make_box("Quay_CopingFront", (69.2, 1.1, 0.22), t2b(-1.5, 1.65, -2.05), pal["concrete_coping"], col, bevel=0.04, parent=root)

    # Road asphalt strip behind crane apron (Three.js z in [-10.5, -6.5])
    make_box("Quay_RoadLane", (64.0, 4.2, 0.06), t2b(-1.0, 1.62, -8.5), pal["stone_dark"], col, bevel=0.02, parent=root)
    # Caution yellow apron stripe
    make_box("Quay_SafetyStripe", (66.0, 0.28, 0.04), t2b(-1.5, 1.75, -2.4), pal["equipment_yellow"], col, bevel=0.01, parent=root)

    # Fender pilings along Berths 1, 2, 3
    add_fender_pilings(col, pal, [-29, -24, -19, -15, -7, -2, 3, 7, 15, 20, 25, 29], -1.45, root, "MainQuay")

    # Bollards for Berth 1 (-22), Berth 2 (0), Berth 3 (+22)
    add_bollards_for_berth(col, pal, 1, -22.0, -2.15, [-6.5, 6.5], 0.0, root)
    add_bollards_for_berth(col, pal, 2, 0.0, -2.15, [-6.5, 6.5], 0.0, root)
    add_bollards_for_berth(col, pal, 3, 22.0, -2.15, [-6.5, 6.5], 0.0, root)

    # Coastal backdrop terrain ridge behind the harbor (z in [-42, -26])
    make_box("Backdrop_Promenade", (102.0, 18.0, 3.2), t2b(4.0, 1.5, -35.0), pal["stone_breakwater"], col, bevel=0.25, parent=root)

    # 2. Harbor Master Tower (Kaptanlık Kulesi) at Three.js (-26, 1.6, -15.5)
    tower = make_empty("HarborMasterTower", t2b(-26.0, 1.6, -15.5), col, parent=root)
    make_box("Tower_Base", (7.4, 6.6, 4.2), (0, 0, 2.1), pal["plaster_cream"], col, bevel=0.08, parent=tower)
    make_box("Tower_Plinth", (7.8, 7.0, 0.8), (0, 0, 0.4), pal["stone_breakwater"], col, bevel=0.06, parent=tower)
    make_box("Tower_Shaft", (4.6, 4.6, 4.8), (0, 0, 6.4), pal["plaster_cream"], col, bevel=0.08, parent=tower)
    make_box("Tower_DeckBalcony", (6.4, 6.4, 0.45), (0, 0, 8.9), pal["concrete_coping"], col, bevel=0.05, parent=tower)
    make_box("Tower_BridgeGlass", (5.2, 5.2, 2.2), (0, 0, 10.2), pal["glass_cabin"], col, bevel=0.05, parent=tower)
    make_cylinder("Tower_Roof", 4.1, 0.4, 1.6, (0, 0, 12.1), pal["terracotta"], col, segments=4, bevel=0.05, rot=(0, 0, math.pi / 4), parent=tower)
    make_cylinder("Tower_Mast", 0.14, 0.08, 2.4, (0, 0, 13.8), pal["steel_light"], col, segments=8, parent=tower)
    make_box("Tower_RadarBar", (1.6, 0.24, 0.22), (0, 0, 14.8), pal["beacon_white"], col, bevel=0.02, parent=tower)

    # 3. Port Warehouse (Antrepo) at Three.js (+8, 1.6, -17.5)
    wh = make_empty("Warehouse", t2b(8.0, 1.6, -17.5), col, parent=root)
    make_box("WH_Body", (19.0, 10.0, 5.2), (0, 0, 2.6), pal["warehouse_wall"], col, bevel=0.08, parent=wh)
    make_box("WH_Roof", (20.0, 11.0, .4), (0, 0, 5.15), pal["warehouse_roof"], col, bevel=0.1, parent=wh)
    for b_idx, bx in enumerate([-5.5, 0.0, 5.5]):
        make_box(f"WH_BayDoor_{b_idx}", (3.4, 0.28, 3.2), (bx, -5.05, 1.65), pal["equipment_yellow"], col, bevel=0.03, parent=wh)
        make_box(f"WH_Canopy_{b_idx}", (4.2, 1.4, 0.22), (bx, -5.55, 3.45), pal["steel_dark"], col, bevel=0.03, parent=wh)

    # 4. Fuel Depot Tanks & Upgrade Nodes (Three.js -7, 1.6, -17.2)
    fuel_active = make_empty("FuelStationActive", t2b(-7.0, 1.6, -17.2), col, parent=root)
    make_box("Fuel_Pad", (10.0, 7.6, 0.35), (0, 0, 0.175), pal["concrete_coping"], col, bevel=0.04, parent=fuel_active)
    for t_idx, tx in enumerate([-2.2, 2.2]):
        make_cylinder(f"Fuel_Tank_{t_idx}", 1.65, 1.65, 4.2, (tx, 0, 2.45), pal["beacon_white"], col, segments=18, bevel=0.04, parent=fuel_active)
        make_cylinder(f"Fuel_Band_{t_idx}", 1.70, 1.70, 0.65, (tx, 0, 3.3), pal["fuel_orange"], col, segments=18, bevel=0.02, parent=fuel_active)
    make_box("Fuel_PumpHouse", (2.4, 2.2, 2.0), (0, -3.2, 1.15), pal["fuel_orange"], col, bevel=0.04, parent=fuel_active)
    make_box("Fuel_PipeRun", (0.35, 8.8, 0.35), (0, -7.8, 0.45), pal["steel_light"], col, bevel=0.03, parent=fuel_active)

    fuel_locked = make_empty("FuelStationLocked", t2b(-7.0, 1.6, -17.2), col, parent=root)
    make_box("FuelLocked_Pad", (9.6, 7.2, 0.25), (0, 0, 0.125), pal["locked_ghost"], col, bevel=0.04, parent=fuel_locked)
    make_box("FuelLocked_Crate", (2.2, 2.2, 1.1), (-1.5, 0, 0.7), pal["wood_crate"], col, bevel=0.04, parent=fuel_locked)

    # 5. Breakwater (Mendirek) + Lighthouse Hero Landmark on West side
    bw = make_empty("Breakwater", (0, 0, 0), col, parent=root)
    # West seawall leg curving from (-39, -22) out to (-28, +32)
    segments_bw = [
        (-40.0, -14.0, 9.0, 18.0, 0.08),
        (-38.0, 4.0, 8.5, 20.0, -0.14),
        (-34.0, 21.0, 8.0, 18.0, -0.26),
        (-28.0, 34.0, 9.5, 11.0, -0.12),
    ]
    for idx, (sx, sz, w, l, ang) in enumerate(segments_bw):
        make_box(f"BW_Stone_{idx}", (w, l, 3.0), t2b(sx, 0.6, sz), pal["stone_breakwater"], col, bevel=0.25, rot=(0, 0, ang), parent=bw)
        make_box(f"BW_Cap_{idx}", (w * 0.74, l * 0.94, 0.55), t2b(sx, 2.25, sz), pal["concrete_coping"], col, bevel=0.08, rot=(0, 0, ang), parent=bw)

    # Armor rocks scattered along outer breakwater edge
    for idx, (rx, rz, rsize) in enumerate([
        (-44.5, -6.0, 2.6), (-43.2, 3.0, 3.1), (-41.5, 12.0, 2.8),
        (-39.2, 22.0, 3.2), (-34.8, 31.0, 2.9), (-29.5, 39.2, 3.4), (-23.2, 37.0, 2.5),
    ]):
        make_box(f"BW_Rock_{idx}", (rsize, rsize * 0.9, rsize * 0.72), t2b(rx, 0.45, rz), pal["stone_dark"], col, bevel=0.35, rot=(0.15, -0.1, idx * 0.7), parent=bw)

    # Lighthouse at Breakwater Tip (-27.5, 2.4, +34.5)
    lh = make_empty("Lighthouse", t2b(-27.5, 2.4, 34.5), col, parent=bw)
    make_cylinder("LH_Plinth", 3.1, 2.8, 1.4, (0, 0, 0.7), pal["stone_dark"], col, segments=16, bevel=0.06, parent=lh)
    make_cylinder("LH_Band1", 2.35, 2.05, 3.0, (0, 0, 2.8), pal["beacon_white"], col, segments=16, bevel=0.03, parent=lh)
    make_cylinder("LH_Band2", 2.05, 1.75, 2.6, (0, 0, 5.5), pal["beacon_red"], col, segments=16, bevel=0.03, parent=lh)
    make_cylinder("LH_Band3", 1.75, 1.48, 2.6, (0, 0, 8.0), pal["beacon_white"], col, segments=16, bevel=0.03, parent=lh)
    make_cylinder("LH_Gallery", 1.95, 1.95, 0.45, (0, 0, 9.45), pal["steel_dark"], col, segments=16, bevel=0.04, parent=lh)
    make_cylinder("LH_Lantern", 1.15, 1.15, 1.5, (0, 0, 10.4), pal["beacon_glow"], col, segments=12, bevel=0.02, parent=lh)
    make_cylinder("LH_Dome", 1.45, 0.12, 1.3, (0, 0, 11.75), pal["beacon_red"], col, segments=16, bevel=0.03, parent=lh)

    # 6. Locked / Expandable Berth 4 (East Quay Extension: x in [33, 56], z in [-26, -1.5])
    berth4_locked = make_empty("LockedBerth4", (0, 0, 0), col, parent=root)
    make_box("B4L_Pilings", (21.0, 22.0, 0.5), t2b(44.0, 0.25, -13.75), pal["locked_ghost"], col, bevel=0.08, parent=berth4_locked)
    for px in [35.5, 41.0, 46.5, 52.0]:
        make_cylinder(f"B4L_Post_{px}", 0.26, 0.24, 2.2, t2b(px, 1.0, -2.5), pal["wood_timber"], col, 10, 0.02, parent=berth4_locked)
    make_box("B4L_Barrier", (18.0, 0.25, 0.25), t2b(43.8, 1.9, -2.5), pal["equipment_yellow"], col, 0.02, parent=berth4_locked)

    berth4_active = make_empty("Berth4Active", (0, 0, 0), col, parent=root)
    make_box("B4A_WetBase", (23.0, 24.5, 2.0), t2b(44.5, -0.1, -13.75), pal["concrete_wet"], col, bevel=0.06, parent=berth4_active)
    make_box("B4A_Deck", (23.0, 24.5, 1.0), t2b(44.5, 1.1, -13.75), pal["concrete_deck"], col, bevel=0.06, parent=berth4_active)
    make_box("B4A_Coping", (23.0, 1.1, 0.22), t2b(44.5, 1.65, -2.05), pal["concrete_coping"], col, bevel=0.04, parent=berth4_active)
    make_box("B4A_Road", (21.0, 4.2, 0.06), t2b(43.5, 1.62, -8.5), pal["stone_dark"], col, bevel=0.02, parent=berth4_active)
    make_box("B4A_Stripe", (21.0, 0.28, 0.04), t2b(44.5, 1.75, -2.4), pal["equipment_yellow"], col, bevel=0.01, parent=berth4_active)
    add_fender_pilings(col, pal, [36, 41, 46, 51], -1.45, berth4_active, "B4")
    add_bollards_for_berth(col, pal, 4, 44.0, -2.15, [-6.5, 6.5], 0.0, berth4_active)

    # 7. Locked / Expandable Berth 5 (East Pier Finger or South Pier at x in [48, 57], z in [-1.5, +24])
    # Placing Berth 5 on East Finger Pier facing West (-X) at X_pier = 52, ship berths at X = 44.5, Z = 13.5
    berth5_locked = make_empty("LockedBerth5", (0, 0, 0), col, parent=root)
    for pz in [3.0, 9.5, 16.0, 21.5]:
        make_cylinder(f"B5L_Post_{pz}", 0.26, 0.24, 2.2, t2b(50.5, 1.0, pz), pal["wood_timber"], col, 10, 0.02, parent=berth5_locked)
    make_box("B5L_Barrier", (0.25, 20.0, 0.25), t2b(50.5, 1.9, 12.2), pal["equipment_yellow"], col, 0.02, parent=berth5_locked)

    berth5_active = make_empty("Berth5Active", (0, 0, 0), col, parent=root)
    make_box("B5A_Bridge", (17, 5.8, 1.4), t2b(50,0.88,-5), pal["concrete_deck"], col, .08, parent=berth5_active)
    make_box("B5A_WetBase", (9.5, 25.5, 2.0), t2b(52.5, -0.1, 11.2), pal["concrete_wet"], col, bevel=0.06, parent=berth5_active)
    make_box("B5A_Deck", (9.5, 25.5, 1.0), t2b(52.5, 1.1, 11.2), pal["concrete_deck"], col, bevel=0.06, parent=berth5_active)
    make_box("B5A_Coping", (1.1, 25.5, 0.22), t2b(48.3, 1.65, 11.2), pal["concrete_coping"], col, bevel=0.04, parent=berth5_active)
    make_box("B5A_Stripe", (0.28, 23.0, 0.04), t2b(48.6, 1.75, 11.2), pal["equipment_yellow"], col, bevel=0.01, parent=berth5_active)
    for idx, pz in enumerate([3.0, 8.5, 14.0, 19.5]):
        make_cylinder(f"B5_Pile_{idx}", 0.24, 0.22, 2.9, t2b(47.65, 0.35, pz), pal["wood_timber"], col, 10, 0.02, parent=berth5_active)
        make_box(f"B5_Tire_{idx}", (0.24, 0.56, 0.56), t2b(47.52, 0.85, pz), pal["rubber_fender"], col, 0.05, parent=berth5_active)
    add_bollards_for_berth(col, pal, 5, 48.3, 13.0, [0.0, 0.0], -6.0, berth5_active)
    add_bollards_for_berth(col, pal, 50, 48.3, 13.0, [0.0, 0.0], 6.0, berth5_active)

    # 8. Harbor Dressing: Crates, Containers, Lamp Posts
    for lx in [-24.0, -10.0, 6.0, 22.0]:
        add_lamppost(col, pal, f"QuayLamp_{int(lx)}", lx, -11.2, root)

    # Yard container stacks behind west warehouse area
    stack_colors = [pal["cargo_red"], pal["cargo_teal"], pal["cargo_mustard"]]
    for i, (cx, cz, ch, cmat) in enumerate([
        (-15.0, -18.5, 2.6, stack_colors[0]),
        (-15.0, -15.8, 2.6, stack_colors[1]),
        (-15.0, -17.1, 5.2, stack_colors[2]),
        (-19.9, -18.5, 2.6, stack_colors[1]),
        (20.3, -19.5, 2.6, stack_colors[0]),
        (20.3, -16.8, 2.6, stack_colors[2]),
    ]):
        make_box(f"YardContainer_{i}", (4.6, 2.2, 2.4), t2b(cx, 1.6 + ch - 1.4, cz), cmat, col, bevel=0.04, parent=root)

    # Crates & barrels on quay apron
    for i, (px, pz) in enumerate([(-16.0, -12.5), (-14.7, -12.7), (1.0, -12.2), (18.0, -12.8)]):
        make_box(f"PropCrate_{i}", (1.1, 1.1, 1.0), t2b(px, 2.1, pz), pal["wood_crate"], col, bevel=0.04, rot=(0, 0, i * 0.35), parent=root)

    blender_utils.dress_coast(col, root, tower, wh, lh)
    # Export GLB
    out_glb = os.path.join(OUT_DIR, "harbor_base.glb")
    export_glb([root], out_glb)

    # Render inspection view
    render_preview(
        os.path.join(PREVIEW_DIR, "preview_harbor.png"),
        cam_loc=(32.0, -56.0, 34.0),
        target=(0.0, 0.0, 2.0),
    )

    # Also build channel buoy model (green & red variants in buoy_green.glb & buoy_red.glb)
    for tag, mat_key in [("green", "nav_green"), ("red", "nav_red")]:
        clear_scene()
        pal = init_palette()
        bcol = ensure_collection("Buoy")
        broot = make_empty(f"Buoy_{tag}", (0, 0, 0), bcol)
        make_cylinder("Buoy_Float", 1.05, 0.95, 0.75, (0, 0, 0.05), pal["steel_dark"], bcol, 14, 0.04, parent=broot)
        make_cylinder("Buoy_Tower", 0.52, 0.28, 1.55, (0, 0, 1.15), pal[mat_key], bcol, 10, 0.03, parent=broot)
        make_cylinder("Buoy_Beacon", 0.22, 0.22, 0.36, (0, 0, 2.08), pal["beacon_glow"], bcol, 10, 0.02, parent=broot)
        export_glb([broot], os.path.join(OUT_DIR, f"buoy_{tag}.glb"))

    return {"exported": ["harbor_base.glb", "buoy_green.glb", "buoy_red.glb"]}


result = build_harbor()
