export const css = `
:root{color-scheme:dark;--bg:#1b1b1b;--fg:#e5e5e5;--muted:#a1a1a1;--border:#313131;--field:#303030;--hover:#292929;--accent:#91bce2;--primary:#50779f;--good:#94c89f;--warning:#f3bb72;--bad:#ff8580;--shadow:#0005}
:root.light{color-scheme:light;--bg:#f8f8f8;--fg:#242424;--muted:#666;--border:#ddd;--field:#fff;--hover:#eaeaea;--accent:#276597;--primary:#346999;--good:#267340;--warning:#995500;--bad:#be3229;--shadow:#0001}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--fg);font:12px/1.5 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
main{padding-bottom:35px}
svg{flex:none}
.logo{background:white;border-radius:50%}
header{padding:10px 13px;position:sticky;top:0;background:var(--bg);z-index:3;border-bottom:1px solid var(--border)}
header strong{letter-spacing:-.4px;font-size:14px}
strong,b{font-weight:550}
.row,summary,button,.branches span{display:flex;align-items:center;gap:7px}
.wrap{flex-wrap:wrap}
.grow{flex:1}
input,button,select,textarea{font:inherit;color:inherit;background:none;border:0;border-radius:4px}
button,summary,select{cursor:pointer}
button{padding:4px 6px;justify-content:center;font-size:11px}
button:disabled{opacity:.5;cursor:default}
button:not(:disabled):hover,summary:hover{background:var(--hover)}
:focus-visible{outline:1px solid var(--accent);outline-offset:1px}
button:active:not(:disabled){opacity:.8}
.link{color:var(--accent)}
.outline{border:1px solid color-mix(in srgb,var(--accent) 50%,transparent);font-weight:500}
.primary{color:#fff;background:var(--primary);padding:6px 10px;font-size:12px;font-weight:550;box-shadow:0 1px 2px var(--shadow),inset 0 1px #ffffff18}
.primary:not(:disabled):hover{background:var(--primary);filter:brightness(1.15)}
.full{width:100%;height:34px}
.play{font-size:16px}
summary{list-style:none;user-select:none}
summary::-webkit-details-marker{display:none}
summary svg{color:var(--muted)}
.section{border-bottom:1px solid var(--border)}
.section>summary{font-weight:600;padding:6px 10px;gap:5px}
.section[open]>summary>svg,.status details[open]>summary>svg,.file[open]>summary>svg:last-child{transform:rotate(90deg)}
.account{padding:8px 12px 12px;border-bottom:1px solid var(--border)}
.account strong,.meta,.excerpt,code,.branches b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.avatar{width:26px;height:26px;border-radius:50%;background:#e8dace;color:#663c25;display:grid;place-items:center;font-weight:650}
.meta,.muted,.count,label{color:var(--muted);font-size:11px}
.count{font-weight:400;padding-left:3px}
.controls,.source,.status{display:grid;gap:10px;padding:10px 13px}
.branches{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.branches span{color:var(--fg);height:23px;font-size:12px}
.branches input{width:100%;padding:2px 0}
.branches input:hover{background:var(--hover)}
label.row{white-space:nowrap}
select,textarea{display:block;width:100%;background:var(--field);padding:6px 8px;color:var(--fg);border:1px solid var(--border);font-size:12px}
label select{flex:1}
textarea{resize:vertical}
.tools button,.mr{padding:2px 0;justify-content:start}
.tools{color:var(--muted)}
.source{padding-top:3px;gap:4px}
.status{font-size:11px;gap:5px;border-bottom:1px solid var(--border);color:var(--muted)}
.status>.row svg{color:var(--good)}
.status summary{padding:2px 0}
aside{background:var(--hover);border:1px solid var(--border);border-radius:6px;box-shadow:0 3px 10px var(--shadow);padding:10px;display:grid;gap:8px;max-height:330px;overflow:auto}
aside .row{justify-content:end}
.fix{margin:8px 12px}
.fixes{padding:10px 13px 3px}
.file>summary{padding:6px 13px;background:color-mix(in srgb,var(--field) 45%,transparent);font-size:11px}
code{font:11px/1.6 ui-monospace,Menlo,monospace}
.finding{margin:0 12px;border-bottom:1px solid var(--border)}
.finding:last-child{border-bottom:none}
.finding summary{align-items:flex-start;padding:9px 2px 10px;gap:9px}
.finding[open] .excerpt{display:none}
.finding .meta,.excerpt{margin-top:3px}
.excerpt{color:var(--muted);font-size:11px}
.severity{display:flex;padding-top:2px}
.severity svg{color:inherit}
.major{color:var(--warning)}
.minor{color:#c9aa59}
:root.light .minor{color:#866400}
.critical,.error{color:var(--bad)}
.detail{padding:0 4px 12px 26px;display:grid;gap:7px}
.prose{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.6;user-select:text}
.reply{padding:7px 10px;border-left:2px solid var(--primary);color:var(--muted)}
p{margin:8px 13px;overflow-wrap:anywhere}
@media(prefers-reduced-motion:no-preference){button,summary,summary svg{transition:background-color .12s,transform .12s}}
`
