import io, os, re

THREE = open('node_modules/three/build/three.cjs', encoding='utf-8').read()
GAME = open('game3d.js', encoding='utf-8').read()

HEAD = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="theme-color" content="#1d2418">
<title>King of Chuchu Charles — Level 01: The Great Forest (3D)</title>
<style>
  html,body{margin:0;padding:0;height:100%;overflow:hidden;background:#1d2418;
    font-family:"Segoe UI",system-ui,-apple-system,"Helvetica Neue",Arial,sans-serif;
    -webkit-user-select:none;user-select:none;touch-action:none;-webkit-tap-highlight-color:transparent}
  #scene{display:block;width:100vw;height:100vh;cursor:grab}
  #scene:active{cursor:grabbing}
  #bigmap{position:fixed;inset:0;display:none;z-index:8}
  .card{position:fixed;background:rgba(22,28,18,.68);color:#e9e4cf;border:1px solid rgba(214,196,140,.26);
    border-radius:10px;backdrop-filter:blur(7px);box-shadow:0 6px 22px rgba(0,0,0,.4);z-index:9}
  #title{top:14px;left:14px;padding:10px 14px;max-width:44vw}
  #title .k{font-size:11px;letter-spacing:.22em;color:#c8b57a;text-transform:uppercase}
  #title .n{font-size:18px;font-weight:700;margin-top:2px;line-height:1.15}
  #title .s{font-size:12px;color:#a9b096;margin-top:3px}
  #hint{left:14px;bottom:14px;padding:8px 12px;font-size:12px;line-height:1.7;color:#c9cbb4}
  #hint b{color:#e8d99f;font-weight:600}
  #stamp{right:14px;bottom:14px;padding:5px 9px;font-size:10.5px;color:#a3ab8c;letter-spacing:.05em}
  #mini-wrap{top:14px;right:14px;padding:7px}
  #minimap{display:block;width:186px;height:186px;border-radius:6px;background:#5c6b3c}
  #mini-wrap .lbl{font-size:9.5px;letter-spacing:.18em;color:#a9ae90;text-align:center;margin-top:5px;text-transform:uppercase}
  #intro{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;
    transition:opacity 1.1s ease;opacity:1;z-index:10}
  #intro .box{text-align:center;color:#f0e8cf;text-shadow:0 2px 22px rgba(0,0,0,.9)}
  #intro .a{font-size:12px;letter-spacing:.42em;color:#cbb87c;text-transform:uppercase}
  #intro .b{font-size:42px;font-weight:800;margin:6px 0 4px;line-height:1.05}
  #intro .c{font-size:15px;color:#c3c9ad;letter-spacing:.08em}
  #loading{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;z-index:20;
    background:#1d2418;color:#c9cbb4;font-size:13px;letter-spacing:.24em;text-transform:uppercase;
    transition:opacity .8s ease}
  #place{position:fixed;left:50%;transform:translateX(-50%);bottom:84px;font-size:13px;letter-spacing:.16em;
    color:#e6dcbb;text-shadow:0 2px 10px rgba(0,0,0,.85);opacity:0;transition:opacity .5s;
    text-transform:uppercase;pointer-events:none;z-index:9}

  /* settings */
  /* vitals */
  #vitals{top:118px;left:14px;padding:8px 10px;width:210px}
  .vrow{display:flex;align-items:center;gap:7px;margin:3px 0}
  .vrow span{font-size:10px;color:#b9bfa0;width:52px;letter-spacing:.08em;text-transform:uppercase}
  .bar{flex:1;height:9px;border-radius:5px;background:rgba(255,255,255,.10);overflow:hidden}
  .bar i{display:block;height:100%;width:100%;border-radius:5px;transition:width .18s linear}
  #hpBar{background:linear-gradient(90deg,#c0392b,#e8604c)}
  #stBar{background:linear-gradient(90deg,#b8901f,#e8c95a)}
  .vrow b{font-size:10px;color:#e6dcbb;width:34px;text-align:right;font-weight:600}
  #clockTxt{margin-top:5px;font-size:10.5px;color:#9aa088;letter-spacing:.1em}
  #craftBtn{position:fixed;right:14px;top:298px;width:40px;height:40px;padding:0;font-size:16px;
    display:flex;align-items:center;justify-content:center;cursor:pointer;color:#e8d99f;z-index:11}
  #craft{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(420px,94vw);
    padding:14px 16px 16px;display:none;z-index:12;background:rgba(18,23,14,.96)}
  .rec{display:flex;align-items:center;gap:8px;padding:7px 0;border-top:1px solid rgba(214,196,140,.12);font-size:12px}
  .rec b{color:#e8e0c4;width:112px;font-weight:600}
  .rec span{flex:1;color:#a9ae90;font-size:11px}
  .rec button,.sleepBtn{background:rgba(200,181,122,.18);border:1px solid rgba(214,196,140,.45);
    color:#e8d99f;font-size:11px;padding:5px 10px;border-radius:6px;cursor:pointer;font-family:inherit}
  .rec button:disabled,.sleepBtn:disabled{opacity:.35;cursor:default}
  .sleepBtn{width:100%;margin-top:10px;padding:9px}
  #setBtn{position:fixed;right:14px;top:250px;width:40px;height:40px;padding:0;font-size:17px;
    display:flex;align-items:center;justify-content:center;cursor:pointer;color:#e8d99f;z-index:11}
  #settings{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(430px,92vw);
    padding:14px 16px 16px;display:none;z-index:12}
  .ph{display:flex;justify-content:space-between;align-items:center;font-size:11px;
    letter-spacing:.24em;color:#c8b57a;margin-bottom:8px;gap:10px}
  .xbtn{background:none;border:none;color:#c9cbb4;font-size:15px;cursor:pointer;padding:2px 6px}
  .row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 0;
    border-top:1px solid rgba(214,196,140,.12);font-size:13px;color:#dcd8c2}
  .seg{display:flex;gap:4px}
  .seg button{background:rgba(255,255,255,.06);border:1px solid rgba(214,196,140,.22);color:#cfd2b8;
    font-size:11.5px;padding:6px 10px;border-radius:6px;cursor:pointer;font-family:inherit;min-width:38px}
  .seg button.on{background:#c8b57a;color:#1d2418;border-color:#c8b57a;font-weight:700}
  .note{margin-top:10px;font-size:11px;color:#9aa088;line-height:1.5}

  /* touch controls */
  /* inventory */
  #inv{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(470px,94vw);
    padding:14px 16px 14px;display:none;z-index:12;background:rgba(18,23,14,.95)}
  #invGrid{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));
    grid-template-rows:repeat(5,minmax(0,1fr));gap:4px;margin:10px 0 8px;
    aspect-ratio:8/5}
  .invcell{background:rgba(255,255,255,.045);border:1px solid rgba(214,196,140,.16);
    border-radius:5px;min-width:0;min-height:0}
  .invitem{position:relative;background:rgba(200,181,122,.18);border:1px solid rgba(214,196,140,.55);
    border-radius:6px;display:flex;align-items:center;justify-content:center;cursor:pointer;
    overflow:hidden;min-height:0;min-width:0}
  .invitem img{width:auto;height:72%;max-width:88%;object-fit:contain;pointer-events:none}
  .invitem b{position:absolute;bottom:1px;left:0;right:0;text-align:center;font-size:7.5px;
    color:#efe7c9;font-weight:600;text-shadow:0 1px 2px #000}
  .invitem i{position:absolute;top:1px;right:3px;font-size:9px;color:#c8b57a;font-style:normal;font-weight:700}
  #toast{position:fixed;left:50%;transform:translateX(-50%);bottom:126px;padding:8px 14px;border-radius:8px;
    background:rgba(20,26,16,.85);border:1px solid rgba(214,196,140,.3);color:#f0e6c6;font-size:12.5px;
    opacity:0;transition:opacity .3s;pointer-events:none;z-index:13;white-space:nowrap}
  #measureChip{position:fixed;left:50%;transform:translateX(-50%);top:16px;padding:6px 12px;border-radius:8px;
    background:rgba(20,26,16,.75);border:1px solid rgba(255,217,138,.35);color:#ffd98a;font-size:12px;
    letter-spacing:.12em;opacity:0;transition:opacity .2s;pointer-events:none;z-index:13}
  #dbg{position:fixed;left:14px;top:104px;padding:8px 10px;font-size:11px;line-height:1.65;color:#cfe0b8;
    background:rgba(10,14,8,.75);border:1px solid rgba(214,196,140,.2);border-radius:8px;display:none;
    z-index:11;font-family:ui-monospace,Menlo,Consolas,monospace;pointer-events:none}
  #touch{position:fixed;inset:0;display:none;z-index:7;pointer-events:none}
  #stick{position:absolute;left:18px;bottom:22px;width:124px;height:124px;border-radius:50%;
    background:rgba(20,26,16,.30);border:2px solid rgba(214,196,140,.32);pointer-events:auto;touch-action:none}
  #knob{position:absolute;left:50%;top:50%;width:52px;height:52px;margin:-26px 0 0 -26px;border-radius:50%;
    background:rgba(232,217,159,.55);border:2px solid rgba(255,255,255,.35)}
  #tbtns{position:absolute;right:16px;bottom:22px;display:grid;grid-template-columns:repeat(2,58px);
    gap:9px;justify-items:end;pointer-events:auto}
  .tbtn{width:58px;height:58px;border-radius:50%;background:none;text-shadow:0 2px 6px rgba(0,0,0,.8);
    border:2px solid rgba(214,196,140,.32);color:#e8d99f;font-size:11.5px;font-weight:700;
    font-family:inherit;letter-spacing:.05em;touch-action:none;cursor:pointer;padding:0}
  .tbtn:active{color:#fff;transform:scale(.94)}

  @media (max-width:820px){
    #title{max-width:50vw;padding:7px 10px}
    #title .k{font-size:9px}
    #title .n{font-size:13px}
    #title .s{font-size:10px}
    #minimap{width:104px;height:104px}
    #setBtn{top:150px;width:34px;height:34px;font-size:15px;right:12px}
    #hint{display:none}
    #intro .b{font-size:24px}
    #intro .c{font-size:12px}
    #place{bottom:150px;font-size:11px}
    #stamp{bottom:auto;top:calc(150px + 40px);right:12px;font-size:9px;padding:3px 6px}
    .row{font-size:12px;padding:6px 0}
    .seg button{font-size:10.5px;padding:6px 8px;min-width:34px}
    #stick{width:112px;height:112px;left:14px;bottom:18px}
    .tbtn{width:54px;height:54px;font-size:10.5px}
  }
  @media (max-height:460px){
    #stick{width:96px;height:96px}
    .tbtn{width:48px;height:48px;font-size:10px}
  }
</style>
</head>
<body>
<canvas id="scene"></canvas>
<canvas id="bigmap"></canvas>

<div id="title" class="card">
  <div class="k">King of Chuchu Charles</div>
  <div class="n">Level 01 — The Great Forest</div>
  <div class="s" id="loc">Bramble Hollow</div>
  <div class="s" id="coord" style="color:#8b9376;font-size:11px;margin-top:2px"></div>
</div>

<div id="mini-wrap" class="card">
  <canvas id="minimap" width="372" height="372"></canvas>
  <div class="lbl">Forest Map</div>
</div>

<button id="setBtn" class="card" title="Settings">&#9881;</button>
<button id="craftBtn" class="card" title="Crafting">&#9874;</button>

<div id="vitals" class="card">
  <div class="vrow"><span>Health</span><div class="bar"><i id="hpBar"></i></div><b id="hpTxt">100%</b></div>
  <div class="vrow"><span>Stamina</span><div class="bar"><i id="stBar"></i></div><b id="stTxt">100%</b></div>
  <div id="clockTxt">Day 1 · 06:00</div>
</div>

<div id="craft" class="card">
  <div class="ph"><span>CRAFTING</span><button id="craftClose" class="xbtn">&#10005;</button></div>
  <div id="craftList"></div>
  <div class="note">Cut dead or golden trees for wood, gather herbs for fibre, then build. A bed lets you sleep and restore health.</div>
</div>

<div id="hint" class="card">
  <b>WASD</b> move &nbsp;·&nbsp; <b>Shift</b> run &nbsp;·&nbsp; <b>Wheel</b> zoom &nbsp;·&nbsp; <b>Drag</b> look<br>
  <b>Tab</b> map &nbsp;·&nbsp; <b>Esc</b> settings &nbsp;·&nbsp; <b>I</b> inventory &nbsp;·&nbsp; <b>E</b> pick up<br>
  <b>F</b> measure &nbsp;·&nbsp; <b>F3</b> stats
</div>

<div id="stamp">build v17 · 19 Dec 2026</div>
<div id="place"></div>
<div id="loading">Building the forest…</div>

<div id="intro"><div class="box">
  <div class="a">Level 01</div>
  <div class="b">The Great Forest</div>
  <div class="c">Find the Old Sanctum</div>
</div></div>

<div id="toast"></div>
<div id="measureChip"></div>
<div id="dbg"></div>

<div id="inv" class="card">
  <div class="ph"><span>INVENTORY</span><span id="invCount" style="color:#e8d99f">0 / 40</span>
    <button id="invClose" class="xbtn">&#10005;</button></div>
  <div id="invGrid"></div>
  <div class="note">Slots are taken by size: a 1-slot stone, a 2-slot log, a 3-slot relic, a 4-slot shard.
    Click an item to drop it. Press <b>E</b> next to a crate, stone or lantern to pick it up.</div>
</div>

<div id="settings" class="card">
  <div class="ph"><span>SETTINGS</span><button id="setClose" class="xbtn">&#10005;</button></div>
  <div class="row"><span>Graphics</span>
    <div class="seg" data-k="quality">
      <button data-v="low">Low</button><button data-v="medium">Med</button>
      <button data-v="high">High</button><button data-v="ultra">Ultra</button>
    </div></div>
  <div class="row"><span>Shadows</span>
    <div class="seg" data-k="shadows">
      <button data-v="off">Off</button><button data-v="low">Low</button><button data-v="high">High</button>
    </div></div>
  <div class="row"><span>Reflections</span>
    <div class="seg" data-k="reflections">
      <button data-v="off">Off</button><button data-v="low">Low</button><button data-v="high">High</button>
    </div></div>
  <div class="row"><span>Animations</span>
    <div class="seg" data-k="animations">
      <button data-v="on">On</button><button data-v="off">Off</button>
    </div></div>
  <div class="row"><span>On-screen controls</span>
    <div class="seg" data-k="controls">
      <button data-v="on">On</button><button data-v="auto">Auto</button><button data-v="off">Off</button>
    </div></div>
  <div class="note">Low graphics + shadows off gives the best frame rate on phones. Settings are saved on this device.</div>
</div>

<div id="touch">
  <div id="stick"><div id="knob"></div></div>
  <div id="tbtns">
    <button class="tbtn" id="tRun">RUN</button>
    <button class="tbtn" id="tUse">USE</button>
    <button class="tbtn" id="tTake">TAKE</button>
    <button class="tbtn" id="tMap">MAP</button>
    <button class="tbtn" id="tInv">INV</button>
    <button class="tbtn" id="tMeasure">MEAS</button>
    <button class="tbtn" id="craft2Btn">CRAFT</button>
    <button class="tbtn" id="tSet">&#9881;</button>
    <button class="tbtn" id="tZin">+</button>
    <button class="tbtn" id="tZout">&#8722;</button>
  </div>
</div>

<script>
/* ---------- three.js r160 (inlined, MIT licence) ---------- */
const THREE = (function(){
  const exports = {};
  const module = { exports: exports };
"""

MID = """
  return module.exports;
})();
</script>
<script>
setTimeout(function(){
"""

TAIL = """
}, 60);
</script>
</body>
</html>
"""

out = HEAD + THREE + MID + GAME + TAIL
open('/scratch/output/king-of-chuchu-charles-3d.html', 'w', encoding='utf-8').write(out)
print('bytes', len(out))
