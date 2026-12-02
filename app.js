"use strict";

/* ============ CONFIG ============ */
var ADMIN_PASS = "UNITY ADMIN";              
var AUTH_URL = "https://unity-worker.mohammadhoseinnajafi1390.workers.dev";  
var TEAM_CODE_LOCAL = "UNITY2024";            

/* ============ HELPERS ============ */
var $ = function (id) { return document.getElementById(id); };
var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
        return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]);
    });
};
var load = function (k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
var save = function (k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { }
    if (/^ep_(players|weeks|teams|top|edu_min|anns|events|tactics|bracket|archive)$/.test(k)) schedSync();
};
var uid = function () { return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); };
var nm = function (p) { return p ? (p.gameName || p.realName || '—') : '—'; };

/* ============ STATE ============ */
var isAdmin = false;
var adminPassMem = null;
var authTok = null;

var defaultPlayers = [
    { realName: "بازیکن ۱", gameName: "UNITY●Player1", bale: "-", rank: "-", role: "عضو عادی", code: "-", activity: "100%" },
    { realName: "بازیکن ۲", gameName: "UNITY●Player2", bale: "-", rank: "-", role: "عضو عادی", code: "-", activity: "100%" },
    { realName: "بازیکن ۳", gameName: "UNITY●Player3", bale: "-", rank: "-", role: "عضو عادی", code: "-", activity: "100%" }
];

var players = load('ep_players', defaultPlayers);
if (!players.length) players = JSON.parse(JSON.stringify(defaultPlayers));
players.forEach(function (p) { if (!p.id) p.id = uid(); });
var byId = function (id) { return players.find(function (p) { return p.id === id; }); };

var topIds = load('ep_top', []);
while (topIds.length < 10) topIds.push('');

var TEAM_COLORS = ['249 115 22', '245 158 11', '251 191 36', '234 88 12'];
var teams = load('ep_teams', null) || TEAM_COLORS.map(function (c, i) { return ({ name: 'UNITY ' + (i + 1), m: ['', '', '', '', ''] }); });

var B = load('ep_bracket', null);
var archive = load('ep_archive', []);
var saveArchive = function () { return save('ep_archive', archive); };

var weeks = load('ep_weeks', [{ label: 'هفته ۱', scores: {}, chats: {} }]);
var selW = 0;
var metric = 'scores';

var anns = load('ep_anns', []);
var events = load('ep_events', []);
var tactics = load('ep_tactics', []);
var me = load('ep_me', null);   

/* ============ SYNC ============ */
var syncT = null;
function schedSync() {
    if (!isAdmin || !adminPassMem || !AUTH_URL) return;
    if (syncT) clearTimeout(syncT);
    syncT = setTimeout(function () { syncNow(); }, 1500);
}
function syncNow(force) {
    if (!AUTH_URL || !adminPassMem) { if (force) toast('حالت لوکال: همگام‌سازی غیرفعال است', true); return; }
    var list = players.filter(function (p) { return p.code && p.code !== '-'; }).map(function (p) {
        return { c: p.code, n: p.gameName || p.realName, a: !!p.a };
    });
    fetch(AUTH_URL + '/admin/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pass: adminPassMem, members: list })
    }).then(function (r) { return r.json(); }).then(function (d) {
        if (d.ok) { if (force) toast('همگام‌سازی شد ✓'); }
        else { if (force) toast('همگام‌سازی ناموفق', true); }
    }).catch(function () { if (force) toast('اتصال به سرور برقرار نشد', true); });
}
function toast(msg, bad) {
    var t = document.createElement('div');
    t.textContent = msg;
    t.style.cssText = 'position:fixed;bottom:16px;left:50%;transform:translateX(-50%);padding:10px 18px;border-radius:12px;font:13px Vazirmatn,sans-serif;color:#fff;z-index:99999;background:' + (bad ? '#be123c' : '#15803d') + ';box-shadow:0 6px 20px rgba(0,0,0,.4)';
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 2200);
}

/* ============ GATE ============ */
function gateToggleAdmin() {
    var box = $('gateAdminBox');
    if (box) box.classList.toggle('hidden');
}
function gateLogin() {
    var code = $('gateCode').value.trim();
    var team = $('gateTeam').value.trim();
    var msg = $('gateMsg');
    if (msg) msg.textContent = '';

    if (!code) { if (msg) msg.textContent = 'کد بازی را وارد کنید'; return; }

    if (AUTH_URL) {
        fetch(AUTH_URL + '/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code: code, team: team })
        }).then(function (r) { return r.json(); }).then(function (d) {
            if (!d.ok) { if (msg) msg.textContent = 'کد بازی یا کد ورود تیم اشتباه است'; return; }
            me = { name: d.name, code: code, admin: !!d.admin };
            save('ep_me', me);
            openSite();
        }).catch(function () { if (msg) msg.textContent = 'اتصال به سرور برقرار نشد'; });
        return;
    }

    if (team !== TEAM_CODE_LOCAL) { if (msg) msg.textContent = 'کد ورود تیم اشتباه است'; return; }
    var p = players.find(function (x) { return String(x.code).toLowerCase() === code.toLowerCase(); });
    if (!p) { if (msg) msg.textContent = 'کد بازی پیدا نشد.'; return; }
    me = { name: p.gameName, code: p.code, admin: false };
    save('ep_me', me);
    openSite();
}
function gateAdminLogin() {
    var pass = $('gateAdminPass').value;
    if (AUTH_URL) {
        fetch(AUTH_URL + '/admin/check', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pass: pass })
        }).then(function (r) { return r.json(); }).then(function (d) {
            if (!d.ok) { $('gateMsg').textContent = 'رمز مدیر اشتباه است'; return; }
            adminPassMem = pass;
            me = { name: 'مدیر UNITY', code: 'ADMIN', admin: true };
            save('ep_me', me);
            openSite(true);
        }).catch(function () { $('gateMsg').textContent = 'اتصال به سرور برقرار نشد'; });
        return;
    }
    if (pass !== ADMIN_PASS) { $('gateMsg').textContent = 'رمز مدیر اشتباه است'; return; }
    adminPassMem = pass;
    me = { name: 'مدیر UNITY', code: 'ADMIN', admin: true };
    save('ep_me', me);
    openSite(true);
}
function openSite(asAdmin) {
    $('gate').classList.add('hidden');
    document.body.classList.remove('locked');
    if (asAdmin || (me && me.admin)) {
        grantAdmin();
    } else {
        renderAll();
    }
    updateWhoBox();
}
function updateWhoBox() {
    var b = $('whoBox');
    if (!b) return;
    if (me) b.innerHTML = 'خوش آمدی، <span class="font-bold text-orange-300">' + esc(me.name) + '</span>' + (isAdmin ? ' <span class="admin-tag">مدیر</span>' : '');
    else b.textContent = '';
}

/* ============ RENDER ALL ============ */
function renderAll() {
    filterPlayers();
    renderBracket();
    renderTopPlayers();
    renderTeams();
    renderAnalysis();
    renderArchive();
    renderEdu();
    renderNews();
    renderStats();
    renderMe();
    updateWhoBox();
}

/* ============ SEARCH & PROFILE ============ */
function filterPlayers() {
    var box = $('searchResults');
    if (!box) return;
    var q = $('searchInput').value.toLowerCase().trim();
    if (!q) { box.innerHTML = '<div class="text-gray-400 text-center col-span-full py-2">نام یا آیدی بازیکن را برای جستجو وارد کنید...</div>'; return; }
    var f = players.filter(function (p) { return [p.realName, p.gameName, p.bale, p.phone || '', p.code].some(function (v) { return String(v).toLowerCase().includes(q); }); });
    if (!f.length) { box.innerHTML = '<div class="text-rose-300 text-center col-span-full py-2">بازیکنی یافت نشد.</div>'; return; }
    box.innerHTML = f.map(function (p) {
        return "\n    <div class=\"card p-4 space-y-1 cursor-pointer\" onclick=\"openProfile('" + p.id + "')\" style=\"--c:249 115 22\">\n      <div class=\"font-bold text-orange-300 text-base\">" + esc(nm(p)) + "</div>\n      <div class=\"text-sm text-gray-300\">نام واقعی: <span class=\"text-white font-medium\">" + esc(p.realName) + "</span></div>\n      <div class=\"text-xs text-gray-400\">آیدی بله: " + esc(p.bale) + "</div>\n      <div class=\"text-xs text-gray-400\">شماره: <span dir=\"ltr\" class=\"inline-block\">" + esc(p.phone || '-') + "</span></div>\n      <div class=\"text-xs text-amber-300\">درجه: " + esc(p.rank) + " | نقش: " + esc(p.role) + "</div>\n      <div class=\"text-xs text-yellow-200 font-mono\">کد: " + esc(p.code) + "</div>\n      <div class=\"text-xs text-green-400 font-bold\">فعالیت: " + esc(p.activity) + "</div>\n    </div>";
    }).join('');
}
function openProfile(id) {
    var p = byId(id);
    if (!p) return;
    var power = typeof p.power === 'number' ? p.power : '-';
    $('profileBody').innerHTML = "\n    <button onclick=\"closeProfile()\" class=\"absolute top-3 left-3 w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white\">✕</button>\n    <div class=\"fifa t-x\">\n      <div class=\"fifa-top\">\n        <div class=\"fifa-r\"><b>" + esc(power) + "</b><span>POWER</span></div>\n        <div class=\"fifa-av\">" + esc((p.realName || '?').charAt(0)) + "</div>\n      </div>\n      <div class=\"fifa-nm\">" + esc(nm(p)) + "</div>\n      <div class=\"fifa-grid\">\n        <div><b>" + esc(p.rank) + "</b><span>درجه</span></div>\n        <div><b>" + esc(p.role) + "</b><span>نقش</span></div>\n        <div><b>" + esc(p.activity) + "</b><span>فعالیت</span></div>\n      </div>\n      <div class=\"fifa-jd\">UNITY CLAN</div>\n    </div>\n    <div class=\"space-y-2 text-sm mt-4\">\n      <div class=\"flex justify-between bg-black/30 rounded-lg px-3 py-2\"><span class=\"text-gray-400\">نام واقعی</span><span class=\"text-white font-bold\">" + esc(p.realName) + "</span></div>\n      <div class=\"flex justify-between bg-black/30 rounded-lg px-3 py-2\"><span class=\"text-gray-400\">آیدی بله</span><span dir=\"ltr\" class=\"text-orange-300 font-mono\">" + esc(p.bale) + "</span></div>\n      <div class=\"flex justify-between bg-black/30 rounded-lg px-3 py-2\"><span class=\"text-gray-400\">شماره</span><span dir=\"ltr\" class=\"text-white\">" + esc(p.phone || '-') + "</span></div>\n      <div class=\"flex justify-between bg-black/30 rounded-lg px-3 py-2\"><span class=\"text-gray-400\">کد بازی</span><span dir=\"ltr\" class=\"text-yellow-200 font-mono\">" + esc(p.code) + "</span></div>\n    </div>";
    $('profileModal').classList.remove('hidden');
    $('profileModal').classList.add('flex');
}
function closeProfile() { $('profileModal').classList.add('hidden'); $('profileModal').classList.remove('flex'); }

/* ============ BRACKET ============ */
function genBracket() {
    if (!players.length) return;
    var size = parseInt($('tournamentSize').value) || 8;
    var list = [].concat(players).sort(function () { return Math.random() - .5; }).slice(0, Math.min(size, players.length));
    var P = 2; while (P < list.length) P *= 2;
    var n = P / 2, r0 = [];
    for (var i = 0; i < n; i++) r0.push({ a: list[i].gameName, b: list[n + i] ? list[n + i].gameName : '', w: 0 });
    var rounds = [r0];
    for (var m = n / 2; m >= 1; m /= 2) rounds.push(Array.from({ length: m }, function () { return ({ a: '', b: '', w: 0 }); }));
    B = { rounds: rounds };
    r0.forEach(function (x, i) { if (!x.b) setWin(0, i, 1, true); });
    commitBracket();
}
function resetUp(r, m) {
    var x = B.rounds[r][m]; x.w = 0;
    var nx = B.rounds[r + 1] && B.rounds[r + 1][m >> 1];
    if (nx) { nx[m % 2 ? 'b' : 'a'] = ''; if (nx.w) resetUp(r + 1, m >> 1); }
}
function setWin(r, m, s, silent) {
    var x = B.rounds[r][m];
    if (!(s === 1 ? x.a : x.b)) return;
    if (x.w === s) s = 0;
    resetUp(r, m);
    if (s) {
        x.w = s;
        var nx = B.rounds[r + 1] && B.rounds[r + 1][m >> 1];
        if (nx) nx[m % 2 ? 'b' : 'a'] = s === 1 ? x.a : x.b;
    }
    if (!silent) commitBracket();
}
function setName(r, m, k, v) {
    var x = B.rounds[r][m];
    x[k] = v.trim();
    if (x.w === (k === 'a' ? 1 : 2)) {
        var nx = B.rounds[r + 1] && B.rounds[r + 1][m >> 1];
        if (nx) nx[m % 2 ? 'b' : 'a'] = x[k];
    }
    commitBracket();
}
function resetBracket() { if (confirm('تورنمنت پاک شود؟')) { B = null; commitBracket(); } }
function commitBracket() { save('ep_bracket', B); renderBracket(); if (isAdmin) renderAdminTour(); }
function roundName(i, R) { var left = R - 1 - i; return left === 0 ? 'فینال' : left === 1 ? 'نیمه‌نهایی' : left === 2 ? 'یک‌چهارم نهایی' : 'دور ' + (i + 1); }
function slot(r, m, k) {
    var x = B.rounds[r][m], s = k === 'a' ? 1 : 2, win = x.w === s, lose = x.w && !win && x[k];
    if (isAdmin) {
        return "<div class=\"slot " + (win ? 'win' : lose ? 'lose' : '') + "\"><input value=\"" + esc(x[k]) + "\" placeholder=\"نام کادر...\" onchange=\"setName(" + r + "," + m + ",'" + k + "',this.value)\"><button title=\"برنده\" onclick=\"setWin(" + r + "," + m + "," + s + ")\">✓</button></div>";
    }
    return "<div class=\"slot " + (win ? 'win' : lose ? 'lose' : '') + "\"><span class=\"truncate\">" + (esc(x[k]) || '—') + "</span>" + (win ? '<span>✓</span>' : '') + "</div>";
}
function renderBracket() {
    var box = $('bracket'), champ = $('champ');
    if (!box || !champ) return;
    if (!B) {
        champ.innerHTML = '';
        box.innerHTML = "<div class=\"card p-6 text-center text-gray-400 w-full\" style=\"--c:234 88 12\">" + (isAdmin ? 'تعداد را انتخاب و «قرعه‌کشی جدید» را بزنید.' : 'هنوز تورنمنتی برگزار نشده است.') + "</div>";
        return;
    }
    var R = B.rounds.length, fin = B.rounds[R - 1][0];
    var champName = fin.w ? (fin.w === 1 ? fin.a : fin.b) : '';
    champ.innerHTML = champName ? "<div class=\"card p-4 text-center\" style=\"--c:250 204 21\"><div class=\"text-3xl\">👑</div><div class=\"text-xs text-yellow-200\">قهرمان تورنمنت</div><div class=\"text-xl font-black text-yellow-400\">" + esc(champName) + "</div></div>" : '';
    box.innerHTML = B.rounds.map(function (rd, r) {
        return "\n    <div class=\"flex flex-col gap-2\" style=\"--c:234 88 12\">\n      <div class=\"text-center text-xs font-bold text-orange-400 bg-orange-400/10 rounded-lg py-1\">" + roundName(r, R) + "</div>\n      <div class=\"rnd flex-1\">" + rd.map(function (_, m) { return "<div class=\"mt\">" + slot(r, m, 'a') + slot(r, m, 'b') + "</div>"; }).join('') + "</div>\n    </div>";
    }).join('');
}

/* ============ TOP / TEAMS ============ */
function resolveTop() {
    var chosen = topIds.filter(Boolean);
    var auto = [].concat(players).filter(function (p) { return !chosen.includes(p.id); }).sort(function (a, b) { return (parseInt(b.activity) || 0) - (parseInt(a.activity) || 0); });
    return topIds.slice(0, 10).map(function (id) { return byId(id) || auto.shift(); }).filter(Boolean);
}
function renderTopPlayers() {
    var medals = ['🥇', '🥈', '🥉'], ring = ['250 204 21', '203 213 225', '217 119 6'];
    var list = resolveTop();
    var box = $('topPlayersList');
    if (!box) return;
    if (!list.length) { box.innerHTML = '<div class="text-gray-400 text-center py-4">هنوز بازیکنی اضافه نشده است.</div>'; return; }
    var podium = list.slice(0, 3).map(function (p, i) {
        return "\n    <div class=\"card p-5 text-center cursor-pointer " + (i === 0 ? 'md:scale-105 shadow-lg shadow-yellow-500/10' : '') + "\" onclick=\"openProfile('" + p.id + "')\" style=\"--c:" + ring[i] + "\">\n      <div class=\"text-4xl mb-1\">" + medals[i] + "</div>\n      <div class=\"font-black text-white text-lg\">" + esc(nm(p)) + "</div>\n      <div class=\"text-xs text-gray-300 mt-1\">" + esc(p.realName) + " · " + esc(p.role) + "</div>\n      <div class=\"text-xs mt-2 font-bold\" style=\"color:rgb(" + ring[i] + ")\">فعالیت: " + esc(p.activity) + "</div>\n    </div>";
    }).join('');
    var rest = list.slice(3).map(function (p, i) {
        return "\n    <div class=\"card p-3 flex items-center gap-3 cursor-pointer\" onclick=\"openProfile('" + p.id + "')\" style=\"--c:250 204 21\">\n      <span class=\"w-8 h-8 rounded-full bg-yellow-400/20 text-yellow-300 font-black flex items-center justify-center text-sm\">" + (i + 4) + "</span>\n      <div class=\"min-w-0\"><div class=\"font-bold text-white truncate\">" + esc(nm(p)) + "</div><div class=\"text-xs text-gray-400\">" + esc(p.realName) + " · " + esc(p.role) + "</div></div>\n      <span class=\"mr-auto text-xs font-bold text-yellow-300\">" + esc(p.activity) + "</span>\n    </div>";
    }).join('');
    box.innerHTML = "<div class=\"grid grid-cols-1 md:grid-cols-3 gap-4 mb-4\">" + podium + "</div><div class=\"grid grid-cols-1 md:grid-cols-2 gap-3\">" + rest + "</div>";
}
function renderTeams() {
    var box = $('teamsList');
    if (!box) return;
    box.innerHTML = teams.map(function (t, i) {
        return "\n    <div class=\"card p-4\" style=\"--c:" + TEAM_COLORS[i] + "\">\n      <div class=\"flex items-center justify-between mb-3 pb-2 border-b\" style=\"border-color:rgb(" + TEAM_COLORS[i] + "/.35)\">\n        <h3 class=\"font-black text-lg\" style=\"color:rgb(" + TEAM_COLORS[i] + ")\">" + esc(t.name) + "</h3>\n        <span class=\"text-xs text-gray-400\">" + t.m.filter(Boolean).length + " از ۵</span>\n      </div>\n      <ul class=\"space-y-1.5\">" + t.m.map(function (id, s) {
            var p = byId(id);
            return "\n        <li " + (p ? "onclick=\"openProfile('" + p.id + "')\"" : '') + " class=\"flex items-center gap-2 text-sm bg-black/30 rounded-lg px-3 py-1.5 " + (p ? 'cursor-pointer hover:bg-black/50' : '') + "\">\n          <span class=\"w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center\" style=\"background:rgb(" + TEAM_COLORS[i] + ");color:#04121a\">" + (s + 1) + "</span>\n          " + (p ? "<span class=\"font-bold text-white\">" + esc(nm(p)) + "</span><span class=\"text-xs text-gray-400 mr-auto\">" + esc(p.realName) + "</span>" : '<span class="text-gray-500">جای خالی</span>') + "\n        </li>";
        }).join('') + "</ul>\n    </div>";
    }).join('');
}

/* ============ ANALYSIS / STATS / ARCHIVE / EDU / NEWS ============ */
function setMetric(m) {
    metric = m;
    if ($('m-scores')) $('m-scores').classList.toggle('on', m === 'scores');
    if ($('m-chats')) $('m-chats').classList.toggle('on', m === 'chats');
    renderAnalysis();
}
function renderAnalysis() {
    var ws = $('weekSelect'), body = $('analysisBody');
    if (!ws || !body) return;
    ws.innerHTML = weeks.map(function (w, i) { return "<option value=\"" + i + "\"" + (i === selW ? ' selected' : '') + ">" + esc(w.label) + "</option>"; }).join('');
    if (selW >= weeks.length) selW = weeks.length - 1;
    var w = weeks[selW];
    if (!w) { body.innerHTML = ''; return; }
    var data = w[metric] || {};
    var vals = Object.keys(data).map(function(k){ return Number(data[k]) || 0; });
    var max = Math.max.apply(null, [1].concat(vals));
    var entries = Object.keys(data).map(function (id) { return { id: id, p: byId(id), v: Number(data[id]) || 0 }; }).filter(function (e) { return e.p; }).sort(function (a, b) { return b.v - a.v; });
    if (!entries.length) { body.innerHTML = '<div class="text-gray-400 text-center py-4">داده‌ای ثبت نشده.</div>'; return; }
    body.innerHTML = entries.map(function (e) {
        var pct = Math.round(e.v / max * 100);
        return "\n        <div class=\"card p-3 mb-2\" style=\"--c:194 65 12\">\n          <div class=\"flex items-center gap-3 mb-2\">\n            <span class=\"font-bold text-white\">" + esc(nm(e.p)) + "</span>\n            <span class=\"text-xs text-gray-400\">" + esc(e.p.realName) + "</span>\n            <span class=\"mr-auto text-sm font-bold text-orange-400\">" + e.v + "</span>\n          </div>\n          <div class=\"pbar\"><div class=\"pfill\" style=\"width:" + pct + "%\"></div></div>\n        </div>";
    }).join('');
}
function renderStats() {
    var body = $('statsBody');
    if (!body) return;
    var total = players.length;
    var active = players.filter(function (p) { return parseInt(p.activity) >= 80
