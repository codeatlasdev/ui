# repro/1035 only: gdb python. For thread 1 (renderer main) print the chrome-headless-shell text mapping and the
# return addresses found by (a) walking the frame-pointer chain from the first frame gdb cannot name and (b) scanning
# the raw stack for values inside the chrome text mapping, as offsets from the binary's load base.
import gdb
maps = gdb.execute("info proc mappings", to_string=True).splitlines()
rows = [l.split() for l in maps if "chrome-headless-shell" in l and len(l.split()) >= 6]
base = min(int(r[0], 16) - int(r[3], 16) for r in rows)
text = [(int(r[0], 16), int(r[1], 16)) for r in rows if "x" in r[4]] if len(rows[0]) >= 6 else []
def in_text(a): return any(lo <= a < hi for lo, hi in text)
print("WALK base=%#x text=%s" % (base, ",".join("%#x-%#x" % t for t in text)))
gdb.execute("thread 1")
fr = gdb.newest_frame()
while fr is not None and fr.name() is not None:
    fr = fr.older()
inf = gdb.selected_inferior()
if fr is not None:
    pcs = [int(fr.pc())]
    fr.select()
    rbp = int(gdb.parse_and_eval("$fp"))
    for _ in range(80):
        if rbp == 0: break
        try: m = inf.read_memory(rbp, 16).tobytes()
        except gdb.MemoryError: break
        rbp, ret = int.from_bytes(m[:8], "little"), int.from_bytes(m[8:], "little")
        pcs.append(ret)
    print("WALK fp " + " ".join("%#x" % (p - base) if in_text(p) else "x%#x" % p for p in pcs))
gdb.newest_frame().select()
sp = int(gdb.parse_and_eval("$sp"))
mem, a = b"", sp
while a < sp + 0x10000:
    n = 0x1000 - (a & 0xFFF)  # page by page: the stack mapping ends on a page boundary
    try: mem += inf.read_memory(a, n).tobytes()
    except gdb.MemoryError: break
    a += n
cands = [int.from_bytes(mem[i:i + 8], "little") for i in range(0, len(mem), 8)]
print("WALK scan " + " ".join("%#x" % (c - base) for c in cands if in_text(c)))
