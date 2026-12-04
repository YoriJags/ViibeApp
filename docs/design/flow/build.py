# Builds flow.html from the journeys in SCREEN_MAP.md. Run: python build.py
J = [
 ("J1", "First open", "A new person's first minute.", [
   ("Onboarding", "Three slides", ""), ("Live or Demo", "Real readings or the sample night", ""),
   ("Demo tutorial", "Demo only", ""), ("Map", "Where it's alive now", ""),
   ("Pop-up queue", "Up to six: streak, mood, discover, last call, AfterHours, scout", "problem")],
   "Up to six interruptions before the map. Proposal: one pop-up per session at most, never on the first open."),
 ("J2", "A night out", "From deciding to being there.", [
   ("Map or Tonight", "Where to go", ""), ("Venue page", "Is it worth going", ""),
   ("Rate / Check in", "Tell VIIBE what it's like", ""), ("Crew sees you", "Arrival push to the crew", ""),
   ("Next venue", "Back to the map", "")], ""),
 ("J3", "The morning after", "New: afterglow. Two paths from one night.", [
   ("10am push", "You were inside", "new"), ("How was it?", "One tap", "new"), ("The rest", "Go again, thumbs, a line", "new"),
   ("Verdict given", "How the room felt", "new"), ("Your night", "A card to share", "new")],
   "Stayed home but cared: 11am push, then You missed it, then Get an alert for the next date."),
 ("J4", "Next week", "Finding where to go from what people loved.", [
   ("Tonight", "Most loved, Better in memory", "new"), ("Event page", "How it went", "new"), ("Get an alert", "For the next date", "new")], ""),
 ("J5", "Put it on the map", "Organisers and members adding events.", [
   ("Profile", "Put it on the map", ""), ("Add an event", "Five steps", ""), ("Review", "A person at VIIBE", ""),
   ("My submissions", "Where it stands", ""), ("Organiser link", "Web, on the night", ""), ("Organiser report", "After the night", "new")], ""),
 ("J6", "A venue owner joins", "How a business gets its dashboard.", [
   ("Claim your venue", "No way in from the app", "problem"), ("Admin approves", "24 to 48 hours", ""), ("Merchant floor", "Overview, Wallet, Pulse", "")],
   "The Claim screen exists but nothing in the app leads to it."),
 ("J7", "Your year", "Wrapped for nights out.", [
   ("Profile", "To add after the design pass", "new"), ("Your year", "Story cards", "new"), ("Share", "Instagram stories", "new")], ""),
]
P = [
 ("Orphan screens", "Lobby, Claim your venue, rate/[id], merchant/[venue_id] and admin/treasury have no way in from inside the app. Claim matters most."),
 ("Dead links", "Treasury's buttons go to /admin/venues (should be /venues) and /admin/pricing (no such screen)."),
 ("Two \"your night\" screens", "AfterHours and the new Your night card cover the same morning. Proposal: one card for every night; AfterHours leaves the pop-up queue."),
 ("Pop-up stack", "Onboarding, the choice, the tutorial, then up to six pop-ups. Proposal: one pop-up per session at most."),
 ("Afterglow ways in", "Today only the pushes open it. Event page, Tonight and Profile entries go in after the design pass merges."),
]
def node(name, sub, kind):
    cls = {"problem": " problem", "new": " new"}.get(kind, "")
    tag = {"problem": "<em>Problem</em>", "new": "<em>New</em>"}.get(kind, "")
    return f'<div class="node{cls}">{tag}<b>{name}</b><span>{sub}</span></div>'
rows = ""
for code, title, line, nodes, note in J:
    chain = '<i class="arr"></i>'.join(node(*n) for n in nodes)
    rows += f'<section><div class="jh"><span class="code">{code}</span><div><h2>{title}</h2><p>{line}</p></div></div><div class="chain">{chain}</div>' + (f'<p class="note">{note}</p>' if note else '') + '</section>'
probs = "".join(f'<li><b>{t}</b><span>{d}</span></li>' for t, d in P)
html = f'''<!doctype html><html><head><meta charset="utf-8"><title>VIIBE screen flow</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@600;700&family=Inter:wght@400;500;600;700&display=block" rel="stylesheet">
<style>
body{{margin:0;background:#0A090D;color:#FFF5DE;font:15px/1.45 Inter,system-ui,sans-serif;padding:48px 48px 80px}}
h1{{font:700 44px/1 'Space Grotesk';letter-spacing:-1.5px;margin:0}}
.lede{{color:#C9C2D6;max-width:720px;margin:12px 0 40px}}
section{{border-top:1px solid rgba(255,245,222,.10);padding:28px 0}}
.jh{{display:flex;gap:16px;align-items:baseline;margin-bottom:18px}}
.code{{font:700 13px Inter;color:#8F889E;width:30px}}
h2{{font:700 22px 'Space Grotesk';margin:0;letter-spacing:-.3px}} .jh p{{margin:2px 0 0;color:#8F889E}}
.chain{{display:flex;align-items:stretch;flex-wrap:wrap;gap:0;padding-left:46px}}
.node{{background:#141218;border:1px solid rgba(255,245,222,.10);border-radius:14px;padding:12px 14px;width:150px;display:flex;flex-direction:column;gap:4px;margin:6px 0}}
.node b{{font:600 15px Inter}} .node span{{color:#8F889E;font-size:13px}}
.node em{{font-style:normal;font:700 11px Inter;color:#8F889E}}
.node.new{{border-color:rgba(255,245,222,.45)}} .node.new em{{color:#FFF5DE}}
.node.problem{{border-color:#FF3366;background:rgba(255,51,102,.08)}} .node.problem em{{color:#FF3366}}
.arr{{width:28px;align-self:center;height:1px;background:rgba(255,245,222,.35);position:relative;margin:0 4px}}
.arr::after{{content:'';position:absolute;right:-1px;top:-4px;border:4.5px solid transparent;border-left:7px solid rgba(255,245,222,.35);border-right:0}}
.note{{padding-left:46px;color:#C9C2D6;margin:14px 0 0;max-width:760px}}
.probs{{list-style:none;padding:0;margin:8px 0 0;max-width:900px}}
.probs li{{display:grid;grid-template-columns:220px 1fr;gap:16px;padding:14px 0;border-top:1px solid rgba(255,245,222,.10)}}
.probs b{{color:#FF3366;font-weight:600}} .probs span{{color:#C9C2D6}}
.legend{{display:flex;gap:18px;color:#8F889E;font-size:13px;margin:-20px 0 30px}}
.legend i{{display:inline-block;width:12px;height:12px;border-radius:4px;margin-right:6px;vertical-align:-1px;border:1px solid}}
</style></head><body>
<h1>VIIBE screen flow</h1>
<p class="lede">How the screens connect: seven journeys, from the first open to a venue owner joining. Every screen has one job, a way in and a way out. The full table of screens is in docs/design/SCREEN_MAP.md.</p>
<div class="legend"><span><i style="border-color:rgba(255,245,222,.10);background:#141218"></i>Existing</span><span><i style="border-color:rgba(255,245,222,.45);background:#141218"></i>New (afterglow)</span><span><i style="border-color:#FF3366;background:rgba(255,51,102,.08)"></i>Problem</span></div>
{rows}
<section><div class="jh"><span class="code"></span><div><h2>What the map shows</h2><p>Five things to fix, in order of how much they cost people.</p></div></div><ul class="probs" style="padding-left:46px">{probs}</ul></section>
</body></html>'''
open('flow.html', 'w', encoding='utf-8').write(html)
print('ok')
