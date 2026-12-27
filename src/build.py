# stitches the shared head, nav and footer into each page
import os, re
D = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.dirname(D); V = "2"
def head(t, d): return f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>onair</title><meta name="description" content="{d}"><meta name="theme-color" content="#08080a">
<link rel="icon" href="/favicon.png?v={V}" type="image/png"><link rel="apple-touch-icon" href="/apple-touch-icon.png?v={V}">
<meta property="og:title" content="{t}"><meta property="og:description" content="{d}"><meta property="og:image" content="/og.jpg"><meta name="twitter:card" content="summary_large_image">
<script>try{{if(location.pathname==="/"&&!sessionStorage.getItem("onair:intro")&&!location.hash&&!new URLSearchParams(location.search).has("nointro")&&!matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.classList.add("i")}}catch(e){{}}</script>
<link rel="preload" href="/assets/fonts/ids.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/assets/css/onair.css?v={V}"><script src="/assets/js/config.js?v={V}"></script></head>'''
NAV = '''<header class="top"><a class="wm" href="/"><i class="dot"></i>onair</a>
<nav class="links"><a href="/#stream">Stream</a><a href="/#how">How</a><a href="/#try">Try</a><a href="/#wire">Wire</a><a href="/#fees">Fees</a><a href="/#rules">Rules</a><a href="/docs">Docs</a></nav>
<span class="pill">SOL <b id="nsol">—</b></span><div class="prog"></div></header>'''
FOOT = '''<footer class="foot"><div class="wrap"><span>onair · it reads your buy out loud</span><span>wire by PumpPortal · <span id="utc">--:--:--</span> UTC</span><span class="sp"><a href="/#try">try the voice</a><a href="/docs">docs</a></span></div></footer>
<button class="tbtn" id="tbtn">&gt;_ press /</button><div class="term" id="term"><div class="wt"><span>onair@studio:~</span><span class="rr">esc to close</span></div><pre id="tout"></pre><form id="tf"><span>›</span><input id="tin" autocomplete="off" spellcheck="false" placeholder="type help"></form></div><div class="toast" id="toast"></div>'''
for f in sorted(os.listdir(D)):
    if not f.endswith(".src.html"): continue
    s = open(os.path.join(D, f)).read(); m = re.match(r"<!--(.*?)\|(.*?)-->\n", s); s = s[m.end():]
    open(os.path.join(OUT, f.replace(".src", "")), "w").write(head(m.group(1), m.group(2)) + s.replace("<!--NAV-->", NAV).replace("<!--FOOT-->", FOOT).replace("?v=V", "?v=" + V)); print("built", f)
