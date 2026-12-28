"""The compositor of the paintkit, for the tools here: python tools/liveries/compose.py <paint.png> <out.png> [size]"""
import os, sys, numpy as np
from PIL import Image
ROOT = os.path.abspath(os.path.dirname(os.path.abspath(__file__)) + '/../..'); sys.path.insert(0, ROOT + '/docs/paintkit')
from make_livery import compose, load, load_base, plate, LIN
if __name__ == '__main__': n = int(sys.argv[3]) if len(sys.argv) > 3 else 8192; Image.fromarray(compose(load(sys.argv[1], n, 'RGB'), load_base(n))).save(sys.argv[2], compress_level=1); print(sys.argv[2])
