#!/usr/bin/env python3
# Fetch only the CVC-MUSCIMA "ideal" page images that MUSCIMA++ v2.0 annotates, by HTTP Range reads
# into the 2 GB CVCMUSCIMA_SR.zip (no full download). Usage:
#   python3 -I fetch_cvc.py --list <outdir>          list the archive's directory structure
#   python3 -I fetch_cvc.py --get <annotdir> <outdir> fetch image/ (with staff lines) for every annotated page
import sys, os, io, re, zipfile, urllib.request, hashlib

URL = 'https://github.com/apacha/OMR-Datasets/releases/download/datasets/CVCMUSCIMA_SR.zip'

class RangeFile(io.RawIOBase):
	def __init__(self, url):
		self.url = url
		req = urllib.request.Request(url, method='HEAD')
		with urllib.request.urlopen(req, timeout=60) as r:
			self.size = int(r.headers['Content-Length'])
		self.pos = 0
		self.cache = {}
	def seekable(self): return True
	def readable(self): return True
	def tell(self): return self.pos
	def seek(self, off, whence=0):
		if whence == 0: self.pos = off
		elif whence == 1: self.pos += off
		else: self.pos = self.size + off
		return self.pos
	def read(self, n=-1):
		if n is None or n < 0: n = self.size - self.pos
		if n == 0 or self.pos >= self.size: return b''
		end = min(self.size, self.pos + n) - 1
		req = urllib.request.Request(self.url, headers={'Range': 'bytes=%d-%d' % (self.pos, end)})
		with urllib.request.urlopen(req, timeout=120) as r:
			if r.status != 206: raise IOError('server ignored Range (status %d)' % r.status)
			data = r.read()
		self.pos += len(data)
		return data
	def readinto(self, b):
		d = self.read(len(b)); b[:len(d)] = d; return len(d)

def main():
	mode = sys.argv[1]
	z = zipfile.ZipFile(io.BufferedReader(RangeFile(URL), buffer_size=1 << 16))
	names = z.namelist()
	if mode == '--list':
		out = sys.argv[2]
		with open(os.path.join(out, 'cvc-sr-namelist.txt'), 'w') as f:
			for n in names: f.write(n + '\n')
		print(len(names), 'entries')
		dirs = sorted(set('/'.join(n.split('/')[:4]) for n in names))
		for d in dirs[:60]: print(d)
		return
	annot, out = sys.argv[2], sys.argv[3]
	pages = sorted(f[:-4] for f in os.listdir(annot) if f.endswith('.xml'))
	idx = {n.lower(): n for n in names}
	got = 0
	for p in pages:
		m = re.match(r'CVC-MUSCIMA_W-(\d+)_N-(\d+)_D-ideal$', p)
		w, n = int(m.group(1)), int(m.group(2))
		cands = [k for k in idx if re.search(r'/ideal/w-%02d/image/p%03d\.png$' % (w, n), k)]
		if len(cands) != 1: print('MISSING/AMBIGUOUS', p, cands); continue
		dst = os.path.join(out, p + '.png')
		if os.path.exists(dst): got += 1; continue
		data = z.read(idx[cands[0]])
		with open(dst + '.part', 'wb') as f: f.write(data)
		os.replace(dst + '.part', dst)
		got += 1
		print(p, '<-', idx[cands[0]], len(data), hashlib.sha256(data).hexdigest()[:16], flush=True)
	print('fetched', got, '/', len(pages))

main()
