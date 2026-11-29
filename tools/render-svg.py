#!/usr/bin/env python3
"""Render a local SVG as a 2x PNG using system librsvg and Cairo."""

import argparse
import ctypes as C
import ctypes.util
from pathlib import Path
import xml.etree.ElementTree as ET


def render(source, destination, scale):
    rsvg = C.CDLL(ctypes.util.find_library('rsvg-2') or 'librsvg-2.so.2')
    cairo = C.CDLL(ctypes.util.find_library('cairo') or 'libcairo.so.2')
    gobject = C.CDLL(ctypes.util.find_library('gobject-2.0') or 'libgobject-2.0.so.0')
    rsvg.rsvg_handle_new_from_file.argtypes = [C.c_char_p, C.c_void_p]
    rsvg.rsvg_handle_new_from_file.restype = C.c_void_p
    rsvg.rsvg_handle_render_cairo.argtypes = [C.c_void_p, C.c_void_p]
    rsvg.rsvg_handle_render_cairo.restype = C.c_int
    cairo.cairo_image_surface_create.argtypes = [C.c_int, C.c_int, C.c_int]
    cairo.cairo_image_surface_create.restype = C.c_void_p
    cairo.cairo_create.argtypes = [C.c_void_p]
    cairo.cairo_create.restype = C.c_void_p
    cairo.cairo_scale.argtypes = [C.c_void_p, C.c_double, C.c_double]
    cairo.cairo_surface_write_to_png.argtypes = [C.c_void_p, C.c_char_p]
    cairo.cairo_surface_write_to_png.restype = C.c_int
    cairo.cairo_destroy.argtypes = [C.c_void_p]
    cairo.cairo_surface_destroy.argtypes = [C.c_void_p]
    gobject.g_object_unref.argtypes = [C.c_void_p]

    root = ET.parse(source).getroot()
    _, _, width, height = map(float, root.attrib['viewBox'].split())
    handle = rsvg.rsvg_handle_new_from_file(str(source).encode(), None)
    if not handle:
        raise ValueError(f'Cannot load SVG: {source}')
    surface = cairo.cairo_image_surface_create(0, round(width * scale), round(height * scale))
    ctx = cairo.cairo_create(surface)
    try:
        cairo.cairo_scale(ctx, scale, scale)
        if not rsvg.rsvg_handle_render_cairo(handle, ctx):
            raise ValueError(f'Cannot render SVG: {source}')
        if cairo.cairo_surface_write_to_png(surface, str(destination).encode()):
            raise OSError(f'Cannot write PNG: {destination}')
    finally:
        cairo.cairo_destroy(ctx)
        cairo.cairo_surface_destroy(surface)
        gobject.g_object_unref(handle)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('destination', type=Path)
    parser.add_argument('--scale', type=float, default=2)
    args = parser.parse_args()
    if args.scale <= 0:
        parser.error('--scale must be positive')
    render(args.source, args.destination, args.scale)
