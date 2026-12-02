"use strict";
var __spreadArray = (this && this.__spreadArray) || function (to, from, pack) {
    if (pack || arguments.length === 2) for (var i = 0, l = from.length, ar; i < l; i++) {
        if (ar || !(i in from)) {
            if (!ar) ar = Array.prototype.slice.call(from, 0, i);
            ar[i] = from[i];
        }
    }
    return to.concat(ar || Array.prototype.slice.call(from));
};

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
var eduMin = load('ep_edu_min', {});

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

/* ============ SEARCH ============ */
function filterPlayers() {
    var box = $('searchResults');
    if (!box) return;
    var q = $('searchInput').value.toLowerCase().trim();
    if (!q) {
        box.innerHTML = '<div class="text-gray-400 text-center col-span-full py-2">نام یا آیدی بازیکن را برای جستجو وارد کنید...</div>';
        return;
    }
    var f = players.filter(function (p) {
        return [p.realName, p.gameName, p.bale, p.phone || '', p.code].some(function (v) {
            return String(v).toLowerCase().includes(q);
        });
    });
    if (!f.length) {
        box.innerHTML = '<div class="text-rose-300 text-center col-span-full py-2">بازیکنی با این مشخصات یافت نشد.</div>';
        return;
    }
    box.innerHTML = f.map(function (p) {
        return "\n    <div class=\"card p-4 space-y-1 cursor-pointer\" onclick=\"openProfile('" + p.id + "')\" style=\"--c:249 115 22\">\n      <div class=\"font-bold text-orange-300 text-base\">" + esc(nm(p)) + "</div>\n      <div class=\"text-sm text-gray-300\">نام واقعی: <span class=\"text-white font-medium\">" + esc(p.realName) + "</span></div>\n      <div class=\"text-xs text-gray-400\">آیدی بله: " + esc(p.bale) + "</div>\n      <div class=\"text-xs text-gray-400\">شماره: <span dir=\"ltr\" class=\"inline-block\">" + esc(p.phone || '-') + "</span></div>\n      <div class=\"text-xs text-amber-300\">درجه: " + esc(p.rank) + " | نقش: " + esc(p.role) + "</div>\n      <div class=\"text-xs text-yellow-200 font-mono\">کد: " + esc(p.code) + "</div>\n      <div class=\"text-xs text-green-400 font-bold\">فعالیت: " + esc(p.activity) + "</div>\n    </div>";
    }).join('');
}

/* ============ PROFILE ============ */
function openProfile(id) {
    var p = byId(id);
    if (!p) return;
    var power = typeof p.power === 'number' ? p.power : '-';
    $('profileBody').innerHTML = "\n    <button onclick=\"closeProfile()\" class=\"absolute top-3 left-3 w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white\">✕</button>\n    <div class=\"fifa t-x\">\n      <div class=\"fifa-top\">\n        <div class=\"fifa-r\"><b>" + esc(power) + "</b><span>POWER</span></div>\n        <div class=\"fifa-av\">" + esc((p.realName || '?').charAt(0)) + "</div>\n      </div>\n      <div class=\"fifa-nm\">" + esc(nm(p)) + "</div>\n      <div class=\"fifa-grid\">\n        <div><b>" + esc(p.rank) + "</b><span>درجه</span></div>\n        <div><b>" + esc(p.role) + "</b><span>نقش</span></div>\n        <div><b>" + esc(p.activity) + "</b><span>فعالیت</span></div>\n      </div>\n      <div class=\"fifa-jd\">UNITY CLAN</div>\n    </div>\n    <div class=\"space-y-2 text-sm mt-4\">\n      <div class=\"flex justify-between bg-black/30 rounded-lg px-3 py-2\"><span class=\"text-gray-400\">نام واقعی</span><span class=\"text-white font-bold\">" + esc(p.realName) + "</span></div>\n      <div class=\"flex justify-between bg-black/30 rounded-lg px-3 py-2\"><span class=\"text-gray-400\">آیدی بله</span><span dir=\"ltr\" class=\"text-orange-300 font-mono\">" + esc(p.bale) + "</span></div>\n      <div class=\"flex justify-between bg-black/30 rounded-lg px-3 py-2\"><span class=\"text-gray-400\">شماره</span><span dir=\"ltr\" class=\"text-white\">" + esc(p.phone || '-') + "</span></div>\n      <div class=\"flex justify-between bg-black/30 rounded-lg px-3 py-2\"><span class=\"text-gray-400\">کد بازی</span><span dir=\"ltr\" class=\"text-yellow-200 font-mono\">" + esc(p.code) + "</span></div>\n    </div>";
    $('profileModal').classList.remove('hidden');
    $('profileModal').classList.add('flex');
}
function closeProfile() {
    $('profileModal').classList.add('hidden');
    $('profileModal').classList.remove('flex');
}

/* ============ BRACKET ============ */
function genBracket() {
    if (!players.length) return;
    var size = parseInt($('tournamentSize').value) || 8;
    var list = __spreadArray([], players, true).sort(function () { return Math.random() - .5; }).slice(0, Math.min(size, players.length));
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
function resetBracket() {
    if (confirm('تورنمنت پاک شود؟')) { B = null; commitBracket(); }
}
function commitBracket() {
    save('ep_bracket', B);
    renderBracket();
    if (isAdmin) renderAdminTour();
}
function roundName(i, R) {
    var left = R - 1 - i;
    return left === 0 ? 'فینال' : left === 1 ? 'نیمه‌نهایی' : left === 2 ? 'یک‌چهارم نهایی' : 'دور ' + (i + 1);
}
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
function renderAdminTour() {
    var box = $('adminTour');
    if (!box) return;
    if (!B) { box.innerHTML = '<div class="text-sm text-gray-400 text-center py-4">هنوز تورنمنتی ساخته نشده.</div>'; return; }
    var R = B.rounds.length;
    box.innerHTML = B.rounds.map(function (rd, r) {
        var rows = rd.map(function (x, m) {
            if (!x.a && !x.b) return '';
            var btn = function (k, s) {
                var win = x.w === s, lose = x.w && !win;
                return "<button " + (x[k] ? '' : 'disabled') + " onclick=\"setWin(" + r + "," + m + "," + s + ")\" class=\"flex-1 text-xs rounded-lg px-2 py-2 border truncate transition " + (win ? 'bg-emerald-500/30 border-emerald-400 text-emerald-200 font-bold' : lose ? 'bg-rose-500/15 border-rose-400/40 text-rose-300 line-through' : 'bg-black/30 border-orange-300/25 text-white hover:border-orange-300') + "\">" + (win ? '🏆 ' : lose ? '✕ ' : '') + (esc(x[k]) || '—') + "</button>";
            };
            return "<div class=\"flex items-center gap-2\">" + btn('a', 1) + "<span class=\"text-[10px] text-gray-500\">VS</span>" + btn('b', 2) + "</div>";
        }).join('');
        return rows ? "<div class=\"bg-black/30 p-3 rounded-xl border border-orange-300/20 space-y-2\"><div class=\"text-xs font-bold text-orange-400\">" + roundName(r, R) + "</div>" + rows + "</div>" : '';
    }).join('');
}

/* ============ TOP PLAYERS ============ */
function resolveTop() {
    var chosen = topIds.filter(Boolean);
    var auto = __spreadArray([], players, true).filter(function (p) { return !chosen.includes(p.id); })
        .sort(function (a, b) { return (parseInt(b.activity) || 0) - (parseInt(a.activity) || 0); });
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

/* ============ TEAMS ============ */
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

/* ============ ANALYSIS ============ */
function setMetric(m) {
    metric = m;
    var a = $('m-scores'), b = $('m-chats');
    if (a) a.classList.toggle('on', m === 'scores');
    if (b) b.classList.toggle('on', m === 'chats');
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
    var dataKeys = Object.keys(data);
    var dataVals = dataKeys.map(function (k) { return Number(data[k]) || 0; });
    var max = Math.max.apply(null, [1].concat(dataVals));
    var entries = dataKeys.map(function (id) { return { id: id, p: byId(id), v: Number(data[id]) || 0 }; })
        .filter(function (e) { return e.p; })
        .sort(function (a, b) { return b.v - a.v; });
    if (!entries.length) { body.innerHTML = '<div class="text-gray-400 text-center py-4">داده‌ای برای این هفته ثبت نشده.</div>'; return; }
    body.innerHTML = entries.map(function (e) {
        var pct = Math.round(e.v / max * 100);
        return "\n        <div class=\"card p-3 mb-2\" style=\"--c:194 65 12\">\n          <div class=\"flex items-center gap-3 mb-2\">\n            <span class=\"font-bold text-white\">" + esc(nm(e.p)) + "</span>\n            <span class=\"text-xs text-gray-400\">" + esc(e.p.realName) + "</span>\n            <span class=\"mr-auto text-sm font-bold text-orange-400\">" + e.v + "</span>\n          </div>\n          <div class=\"pbar\"><div class=\"pfill\" style=\"width:" + pct + "%\"></div></div>\n        </div>";
    }).join('');
}

/* ============ STATS ============ */
function renderStats() {
    var body = $('statsBody');
    if (!body) return;
    var total = players.length;
    var active = players.filter(function (p) { return parseInt(p.activity) >= 80; }).length;
    var roles = {};
    players.forEach(function (p) { roles[p.role] = (roles[p.role] || 0) + 1; });
    body.innerHTML = "\n    <div class=\"grid grid-cols-1 md:grid-cols-3 gap-4 mb-4\">\n      <div class=\"card p-4 text-center\" style=\"--c:251 113 133\"><div class=\"text-3xl font-black text-rose-300\">" + total + "</div><div class=\"text-xs text-gray-400\">کل بازیکنان</div></div>\n      <div class=\"card p-4 text-center\" style=\"--c:251 113 133\"><div class=\"text-3xl font-black text-rose-300\">" + active + "</div><div class=\"text-xs text-gray-400\">فعال (۸۰٪+)</div></div>\n      <div class=\"card p-4 text-center\" style=\"--c:251 113 133\"><div class=\"text-3xl font-black text-rose-300\">" + teams.filter(function (t) { return t.m.filter(Boolean).length > 0; }).length + "</div><div class=\"text-xs text-gray-400\">تیم‌های فعال</div></div>\n    </div>\n    <div class=\"grid grid-cols-1 md:grid-cols-2 gap-3\">\n      " + Object.keys(roles).map(function (r) {
        return "<div class=\"card p-3 flex items-center justify-between\" style=\"--c:251 113 133\"><span class=\"text-white\">" + esc(r) + "</span><span class=\"text-rose-300 font-bold\">" + roles[r] + "</span></div>";
    }).join('') + "\n    </div>";
}

/* ============ ARCHIVE ============ */
function renderArchive() {
    var box = $('archiveBody');
    if (!box) return;
    var q = ($('archiveSearch') ? $('archiveSearch').value : '').toLowerCase().trim();
    var list = archive.filter(function (a) {
        if (!q) return true;
        return [a.realName, a.gameName, a.bale, a.reason].some(function (v) { return String(v || '').toLowerCase().includes(q); });
    });
    if (!list.length) { box.innerHTML = '<div class="text-gray-400 text-center py-4 col-span-full">آرشیو خالی است.</div>'; return; }
    box.innerHTML = list.map(function (a) {
        return "\n        <div class=\"card p-4\" style=\"--c:148 163 184\">\n          <div class=\"font-bold text-white\">" + esc(a.gameName || '—') + "</div>\n          <div class=\"text-sm text-gray-300\">" + esc(a.realName || '') + "</div>\n          <div class=\"text-xs text-gray-400 mt-1\">آیدی بله: " + esc(a.bale || '-') + "</div>\n          <div class=\"text-xs text-rose-300 mt-1\">دلیل: " + esc(a.reason || '-') + "</div>\n          <div class=\"text-xs text-gray-500 mt-1\">تاریخ: " + esc(a.date || '-') + "</div>\n        </div>";
    }).join('');
}

/* ============ EDU / TACTICS ============ */
function renderEdu() {
    var box = $('eduBody');
    if (!box) return;
    if (!tactics.length) { box.innerHTML = '<div class="text-gray-400 text-center py-4">هنوز آموزشی اضافه نشده است.</div>'; return; }
    box.innerHTML = tactics.map(function (t) {
        return "\n        <div class=\"card p-4 mb-3\" style=\"--c:217 119 6\">\n          <div class=\"font-bold text-orange-400 mb-2\">" + esc(t.title) + "</div>\n          <div class=\"text-sm text-gray-300 leading-7 whitespace-pre-wrap\">" + esc(t.body) + "</div>\n        </div>";
    }).join('');
}

/* ============ NEWS / ANNOUNCEMENTS ============ */
function renderNews() {
    var box = $('newsBody');
    if (!box) return;
    var all = []
        .concat(anns.map(function (a) { return Object.assign({ kind: 'ann' }, a); }))
        .concat(events.map(function (e) { return Object.assign({ kind: 'event' }, e); }))
        .sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });
    if (!all.length) { box.innerHTML = '<div class="text-gray-400 text-center py-4">هنوز اعلانی ثبت نشده.</div>'; }
    else {
        box.innerHTML = all.map(function (x) {
            var tag = x.kind === 'event' ? '<span class="text-[10px] bg-orange-500/20 text-orange-300 px-2 py-0.5 rounded-full">رویداد</span>' : '<span class="text-[10px] bg-rose-500/20 text-rose-300 px-2 py-0.5 rounded-full">اعلان</span>';
            return "\n            <div class=\"card p-4 mb-3\" style=\"--c:251 113 133\">\n              <div class=\"flex items-center gap-2 mb-1\">" + tag + "<span class=\"text-xs text-gray-500\">" + esc(x.date || '') + "</span></div>\n              <div class=\"font-bold text-white mb-1\">" + esc(x.title) + "</div>\n              <div class=\"text-sm text-gray-300 leading-7 whitespace-pre-wrap\">" + esc(x.body) + "</div>\n            </div>";
        }).join('');
    }
    var badge = $('newsBadge');
    if (badge) badge.textContent = anns.length ? ' (' + anns.length + ')' : '';
}

/* ============ ME PAGE ============ */
function renderMe() {
    var body = $('meBody');
    var nav = $('navMe');
    if (!body || !nav) return;
    if (!me) { nav.classList.add('hidden'); body.innerHTML = '<div class="text-gray-400 text-center py-4">وارد نشده‌اید.</div>'; return; }
    nav.classList.remove('hidden');
    var p = players.find(function (x) { return String(x.code).toLowerCase() === String(me.code).toLowerCase(); });
    if (!p) {
        body.innerHTML = "<div class=\"card p-4\" style=\"--c:252 211 77\"><div class=\"font-bold text-yellow-300\">" + esc(me.name) + "</div><div class=\"text-sm text-gray-400 mt-1\">اطلاعات این حساب در لیست اعضا ثبت نشده.</div></div>";
        return;
    }
    body.innerHTML = "<div class=\"card p-4\" style=\"--c:252 211 77\"><div class=\"font-bold text-yellow-300 text-lg\">" + esc(nm(p)) + "</div><div class=\"text-sm text-gray-300 mt-1\">" + esc(p.realName) + " · " + esc(p.role) + "</div><div class=\"text-xs text-gray-400 mt-2\">کد بازی: <span dir=\"ltr\" class=\"font-mono text-yellow-200\">" + esc(p.code) + "</span></div><div class=\"text-xs text-green-300 mt-1 font-bold\">فعالیت: " + esc(p.activity) + "</div></div>";
}

/* ============ ADMIN ============ */
var openAdminModal = function () { $('adminModal').classList.remove('hidden'); $('adminModal').classList.add('flex'); };
var closeAdminModal = function () { $('adminModal').classList.add('hidden'); $('adminModal').classList.remove('flex'); };

function grantAdmin() {
    isAdmin = true;
    document.body.classList.add('admin');
    $('adminLoginBox').classList.add('hidden');
    $('adminDashboard').classList.remove('hidden');
    buildAdminTabs();
    renderAdminAll();
    renderBracket();
    renderArchive();
    renderEdu();
    renderNews();
    renderMe();
    updateWhoBox();
    if (adminPassMem && AUTH_URL) syncNow(true);
}
function authMsg(t, bad) {
    var m = $('authMsg');
    if (!m) return;
    m.textContent = t;
    m.style.color = bad ? '#fda4af' : '#99f6e4';
}
function sendCode() {
    if (!AUTH_URL) { authMsg('در حالت لوکال غیرفعال است.', true); return; }
    var btn = $('sendCodeBtn');
    btn.disabled = true;
    authMsg('در حال ارسال کد...');
    fetch(AUTH_URL + '/send', { method: 'POST' }).then(function (r) { return r.json(); }).then(function (d) {
        btn.disabled = false;
        if (!d.ok) { authMsg('ارسال کد ناموفق بود.', true); return; }
        authTok = { exp: d.exp, sig: d.sig };
        authMsg('کد به تلگرام فرستاده شد. ۵ دقیقه اعتبار دارد.');
        $('adminPasswordInput').focus();
    }).catch(function () { btn.disabled = false; authMsg('اتصال به سرور برقرار نشد.', true); });
}
function verifyAdmin() {
    if (!AUTH_URL) {
        if ($('adminPasswordInput').value !== ADMIN_PASS) { alert('رمز عبور اشتباه است!'); return; }
        adminPassMem = $('adminPasswordInput').value;
        grantAdmin();
        return;
    }
    if (!authTok) { authMsg('اول روی «ارسال کد به تلگرام» بزن.', true); return; }
    fetch(AUTH_URL + '/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: $('adminPasswordInput').value.trim(), exp: authTok.exp, sig: authTok.sig })
    }).then(function (r) { return r.json(); }).then(function (d) {
        if (d.ok) { authTok = null; adminPassMem = $('adminPasswordInput').value; grantAdmin(); }
        else authMsg('کد اشتباه یا منقضی شده است.', true);
    }).catch(function () { authMsg('اتصال به سرور برقرار نشد.', true); });
}
function logoutAdmin() {
    isAdmin = false;
    adminPassMem = null;
    document.body.classList.remove('admin');
    $('adminLoginBox').classList.remove('hidden');
    $('adminDashboard').classList.add('hidden');
    $('adminPasswordInput').value = '';
    closeAdminModal();
    renderBracket();
    renderArchive();
    renderEdu();
    updateWhoBox();
}

function buildAdminTabs() {
    var tabs = [
        { k: 'players', i: '👥', l: 'بازیکنان' },
        { k: 'top', i: '🏆', l: 'نفرات برتر' },
        { k: 'tour', i: '⚔️', l: 'تورنمنت' },
        { k: 'teams', i: '🛡️', l: 'تیم‌ها' },
        { k: 'score', i: '📊', l: 'نمرات' },
        { k: 'stats', i: '📈', l: 'آمار' },
        { k: 'edu', i: '📚', l: 'آموزش' },
        { k: 'news', i: '📢', l: 'اخبار' },
        { k: 'log', i: '📝', l: 'لاگ‌ها' }
    ];
    $('adminTabs').innerHTML = tabs.map(function (t, i) {
        return "<button data-tab=\"" + t.k + "\" onclick=\"showTab('" + t.k + "')\" class=\"tab" + (i === 0 ? ' on' : '') + "\"><span class=\"i\">" + t.i + "</span>" + t.l + "</button>";
    }).join('');
    var content = $('adminContent');
    content.innerHTML = tabs.map(function (t) {
        return "<div id=\"tab-" + t.k + "\" class=\"" + (t.k === 'players' ? '' : 'hidden') + " space-y-3\"></div>";
    }).join('');
    $('tab-players').innerHTML = '<div id="adminPlayersList" class="space-y-2"></div><button onclick="addPlayer()" class="btn w-full mt-3">➕ افزودن بازیکن جدید</button>';
    $('tab-top').innerHTML = '<div id="adminTop" class="space-y-2"></div>';
    $('tab-tour').innerHTML = '<div id="adminTour" class="space-y-2"></div>';
    $('tab-teams').innerHTML = '<div id="adminTeams" class="space-y-2"></div>';
    $('tab-score').innerHTML = '<div id="adminScore" class="space-y-2"></div>';
    $('tab-stats').innerHTML = '<div id="adminStats" class="space-y-2"></div>';
    $('tab-edu').innerHTML = '<div id="adminEdu" class="space-y-2"></div>';
    $('tab-news').innerHTML = '<div id="adminNews" class="space-y-2"></div>';
    $('tab-log').innerHTML = '<div id="adminLog" class="space-y-2"></div>';
}

function showTab(n) {
    ['players', 'top', 'tour', 'teams', 'score', 'stats', 'edu', 'news', 'log'].forEach(function (t) {
        var el = $('tab-' + t);
        if (el) el.classList.toggle('hidden', t !== n);
    });
    var tabs = document.querySelectorAll('.tab[data-tab]');
    Array.prototype.forEach.call(tabs, function (b) { b.classList.toggle('on', b.dataset.tab === n); });
    if (n === 'stats') renderAdminStats();
    if (n === 'edu') renderAdminEdu();
    if (n === 'log') renderAdminLog();
    if (n === 'news') renderAdminNews();
    if (n === 'teams') renderAdminTeams();
    if (n === 'score') renderAdminScore();
    if (n === 'top') renderAdminTop();
    if (n === 'tour') renderAdminTour();
}

function renderAdminAll() {
    renderAdminPlayersList();
    renderAdminTop();
    renderAdminTour();
    renderAdminTeams();
    renderAdminScore();
    renderAdminStats();
    renderAdminEdu();
    renderAdminNews();
    renderAdminLog();
}

function renderAdminPlayersList() {
    var box = $('adminPlayersList');
    if (!box) return;
    if (!players.length) { box.innerHTML = '<div class="text-sm text-gray-400 text-center py-3">لیست خالی است.</div>'; return; }
    box.innerHTML = players.map(function (p, i) {
        return "\n    <div class=\"flex justify-between items-center bg-black/40 p-2 rounded-lg border border-orange-300/20 text-sm\">\n      <div class=\"min-w-0\"><span class=\"font-bold text-white\">" + esc(p.gameName) + "</span> <span class=\"text-xs text-gray-400\">(" + esc(p.realName) + ")</span></div>\n      <div class=\"flex gap-2 items-center\">\n        <input type=\"number\" min=\"0\" max=\"99\" step=\"any\" title=\"قدرت\" placeholder=\"قدرت\" value=\"" + (typeof p.power === 'number' ? p.power : '') + "\" onchange=\"setPower(" + i + ",this.value)\" class=\"inp !w-16 !py-1 text-center\">\n        <button onclick=\"editPlayer(" + i + ")\" class=\"bg-blue-600/50 hover:bg-blue-600 text-white px-2 py-1 rounded text-xs\">ویرایش</button>\n        <button onclick=\"deletePlayer(" + i + ")\" class=\"bg-rose-500/50 hover:bg-rose-500 text-white px-2 py-1 rounded text-xs\">حذف</button>\n      </div>\n    </div>";
    }).join('');
}

function setPower(i, v) {
    if (!players[i]) return;
    var n = parseFloat(v);
    if (isNaN(n)) delete players[i].power;
    else players[i].power = n;
    save('ep_players', players);
    filterPlayers();
}
function deletePlayer(i) {
    if (!confirm('این بازیکن حذف شود؟')) return;
    var p = players[i];
    if (p) {
        if (confirm('به آرشیو اعضای رفته منتقل شود؟')) {
            archive.unshift({ realName: p.realName, gameName: p.gameName, bale: p.bale, code: p.code, date: new Date().toISOString().slice(0, 10), reason: 'حذف توسط مدیر' });
            saveArchive();
            renderArchive();
        }
        players.splice(i, 1);
        teams.forEach(function (t) { t.m = t.m.map(function (x) { return x === p.id ? '' : x; }); });
        topIds = topIds.map(function (x) { return x === p.id ? '' : x; });
        save('ep_teams', teams);
        save('ep_top', topIds);
        save('ep_players', players);
        renderAdminAll();
        renderAll();
    }
}
function addPlayer() {
    var f = prompt('نام بازی (gameName):');
    if (!f) return;
    players.push({ id: uid(), realName: '', gameName: f, bale: '-', phone: '', rank: '-', role: 'عضو عادی', code: '-', activity: '100%' });
    save('ep_players', players);
    renderAdminAll();
    renderAll();
    editPlayer(players.length - 1);
}
function editPlayer(i) {
    var p = players[i];
    if (!p) return;
    var realName = prompt('نام واقعی:', p.realName); if (realName === null) return;
    var gameName = prompt('نام بازی:', p.gameName); if (gameName === null) return;
    var bale = prompt('آیدی بله:', p.bale); if (bale === null) return;
    var phone = prompt('شماره:', p.phone || ''); if (phone === null) return;
    var rank = prompt('درجه:', p.rank); if (rank === null) return;
    var role = prompt('نقش:', p.role); if (role === null) return;
    var code = prompt('کد بازی:', p.code); if (code === null) return;
    var activity = prompt('فعالیت (درصد):', p.activity); if (activity === null) return;
    var powerStr = prompt('قدرت (0-99):', p.power != null ? p.power : ''); if (powerStr === null) return;
    Object.assign(p, { realName: realName, gameName: gameName, bale: bale, phone: phone, rank: rank, role: role, code: code, activity: activity });
    var power = parseFloat(powerStr);
    if (!isNaN(power)) p.power = power; else delete p.power;
    save('ep_players', players);
    renderAdminAll();
    renderAll();
}

function renderAdminTop() {
    var box = $('adminTop');
    if (!box) return;
    box.innerHTML = '<p class="text-xs text-gray-400 mb-2">۱۰ جایگاه برتر را می‌توانی دستی انتخاب کنی. خالی = خودکار.</p>' + topIds.map(function (id, i) {
        var opts = '<option value="">— خودکار —</option>' + players.map(function (p) {
            return "<option value=\"" + p.id + "\"" + (p.id === id ? ' selected' : '') + ">" + esc(p.gameName) + " (" + esc(p.realName) + ")</option>";
        }).join('');
        return "\n        <div class=\"bg-black/30 p-2 rounded-lg flex items-center gap-2\">\n          <span class=\"w-6 h-6 rounded-full bg-yellow-400/20 text-yellow-300 text-xs font-bold flex items-center justify-center\">" + (i + 1) + "</span>\n          <select onchange=\"setTop(" + i + ",this.value)\" class=\"inp flex-1\">" + opts + "</select>\n        </div>";
    }).join('');
}
function setTop(i, id) {
    topIds[i] = id;
    save('ep_top', topIds);
    renderTopPlayers();
}

function renderAdminTeams() {
    var box = $('adminTeams');
    if (!box) return;
    box.innerHTML = teams.map(function (t, ti) {
        return "\n        <div class=\"bg-black/30 p-3 rounded-xl border border-orange-300/20 space-y-2\" style=\"--c:" + TEAM_COLORS[ti] + "\">\n          <input value=\"" + esc(t.name) + "\" onchange=\"setTeamName(" + ti + ",this.value)\" class=\"inp !py-1 font-bold\" style=\"color:rgb(" + TEAM_COLORS[ti] + ")\">\n          " + t.m.map(function (id, si) {
            var opts = '<option value="">— خالی —</option>' + players.map(function (p) {
                return "<option value=\"" + p.id + "\"" + (p.id === id ? ' selected' : '') + ">" + esc(p.gameName) + "</option>";
            }).join('');
            return "<select onchange=\"setTeamSlot(" + ti + "," + si + ",this.value)\" class=\"inp !py-1 text-sm\">" + opts + "</select>";
        }).join('') + "\n        </div>";
    }).join('');
}
function setTeamName(i, v) {
    teams[i].name = v.trim();
    save('ep_teams', teams);
    renderTeams();
}
function setTeamSlot(ti, si, id) {
    teams[ti].m[si] = id;
    save('ep_teams', teams);
    renderTeams();
}

function renderAdminScore() {
    var box = $('adminScore');
    if (!box) return;
    box.innerHTML = "\n      <div class=\"flex items-center gap-2 mb-2\">\n        <select onchange=\"selW=+this.value;renderAdminScore()\" class=\"inp !w-auto\">" + weeks.map(function (w, i) { return "<option value=\"" + i + "\"" + (i === selW ? ' selected' : '') + ">" + esc(w.label) + "</option>"; }).join('') + "</select>\n        <button onclick=\"addWeek()\" class=\"btn text-xs\">➕ هفته جدید</button>\n      </div>\n      <div class=\"text-xs text-gray-400 mb-2\">نمره و تعداد چت هر بازیکن را وارد کن.</div>\n      " + players.map(function (p) {
        var w = weeks[selW] || { scores: {}, chats: {} };
        return "\n          <div class=\"bg-black/30 p-2 rounded-lg flex items-center gap-2 text-sm\">\n            <span class=\"flex-1 truncate text-white\">" + esc(p.gameName) + "</span>\n            <input type=\"number\" placeholder=\"نمره\" value=\"" + (w.scores[p.id] || '') + "\" onchange=\"setScore('" + p.id + "','scores',this.value)\" class=\"inp !w-20 !py-1 text-center\">\n            <input type=\"number\" placeholder=\"چت\" value=\"" + (w.chats[p.id] || '') + "\" onchange=\"setScore('" + p.id + "','chats',this.value)\" class=\"inp !w-20 !py-1 text-center\">\n          </div>";
    }).join('');
}
function addWeek() {
    var label = prompt('نام هفته:', 'هفته ' + (weeks.length + 1));
    if (!label) return;
    weeks.push({ label: label, scores: {}, chats: {} });
    save('ep_weeks', weeks);
    selW = weeks.length - 1;
    renderAdminScore();
    renderAnalysis();
}
function setScore(id, k, v) {
    if (!weeks[selW]) weeks[selW] = { label: 'هفته', scores: {}, chats: {} };
    var n = parseFloat(v);
    if (isNaN(n)) delete weeks[selW][k][id];
    else weeks[selW][k][id] = n;
    save('ep_weeks', weeks);
    renderAnalysis();
}

function renderAdminStats() {
    var box = $('adminStats');
    if (!box) return;
    box.innerHTML = "\n      <div class=\"card p-4\" style=\"--c:251 113 133\">\n        <div class=\"font-bold text-white mb-2\">اطلاعات کلی</div>\n        <div class=\"text-sm text-gray-300\">بازیکنان: " + players.length + "</div>\n        <div class=\"text-sm text-gray-300\">تیم‌ها: " + teams.length + "</div>\n        <div class=\"text-sm text-gray-300\">هفته‌های ثبت‌شده: " + weeks.length + "</div>\n        <div class=\"text-sm text-gray-300\">اعلان‌ها: " + anns.length + "</div>\n        <div class=\"text-sm text-gray-300\">آموزش‌ها: " + tactics.length + "</div>\n        <div class=\"text-sm text-gray-300\">آرشیو: " + archive.length + "</div>\n      </div>\n      <div class=\"card p-4\" style=\"--c:251 113 133\">\n        <div class=\"font-bold text-white mb-2\">عملیات</div>\n        <button onclick=\"exportData()\" class=\"btn w-full mb-2\">📤 خروجی JSON</button>\n        <button onclick=\"importData()\" class=\"btn w-full mb-2 !bg-blue-700\">📥 ورود از JSON</button>\n        <button onclick=\"syncNow(true)\" class=\"btn w-full mb-2 !bg-emerald-700\">🔄 همگام‌سازی با سرور</button>\n        <button onclick=\"clearAll()\" class=\"btn w-full !bg-rose-700\">🗑️ پاک کردن همه داده‌ها</button>\n      </div>";
}
function exportData() {
    var dump = {
        players: players, teams: teams, topIds: topIds, weeks: weeks,
        anns: anns, events: events, tactics: tactics, archive: archive, bracket: B
    };
    var blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'unity-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
}
function importData() {
    var input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = function () {
        var f = input.files[0];
        if (!f) return;
        var reader = new FileReader();
        reader.onload = function () {
            try {
                var d = JSON.parse(reader.result);
                if (d.players) { players = d.players; save('ep_players', players); }
                if (d.teams) { teams = d.teams; save('ep_teams', teams); }
                if (d.topIds) { topIds = d.topIds; save('ep_top', topIds); }
                if (d.weeks) { weeks = d.weeks; save('ep_weeks', weeks); }
                if (d.anns) { anns = d.anns; save('ep_anns', anns); }
                if (d.events) { events = d.events; save('ep_events', events); }
                if (d.tactics) { tactics = d.tactics; save('ep_tactics', tactics); }
                if (d.archive) { archive = d.archive; saveArchive(); }
                if (d.bracket) { B = d.bracket; save('ep_bracket', B); }
                renderAdminAll();
                renderAll();
                toast('وارد شد ✓');
            } catch (e) { toast('فایل نامعتبر', true); }
        };
        reader.readAsText(f);
    };
    input.click();
}
function clearAll() {
    if (!confirm('همه داده‌ها پاک شود؟ قابل بازگشت نیست.')) return;
    if (!confirm('مطمئنی؟')) return;
    ['ep_players', 'ep_teams', 'ep_top', 'ep_weeks', 'ep_anns', 'ep_events', 'ep_tactics', 'ep_archive', 'ep_bracket'].forEach(function (k) { localStorage.removeItem(k); });
    location.reload();
}

function renderAdminEdu() {
    var box = $('adminEdu');
    if (!box) return;
    box.innerHTML = tactics.map(function (t, i) {
        return "\n        <div class=\"bg-black/30 p-2 rounded-lg space-y-1\">\n          <input value=\"" + esc(t.title) + "\" onchange=\"setTacticTitle(" + i + ",this.value)\" class=\"inp !py-1 font-bold\" placeholder=\"عنوان\">\n          <textarea onchange=\"setTacticBody(" + i + ",this.value)\" class=\"inp\" rows=\"3\" placeholder=\"متن آموزش...\">" + esc(t.body) + "</textarea>\n          <button onclick=\"delTactic(" + i + ")\" class=\"text-xs bg-rose-500/50 hover:bg-rose-500 text-white px-2 py-1 rounded\">حذف</button>\n        </div>";
    }).join('') + "<button onclick=\"addTactic()\" class=\"btn w-full mt-2\">➕ آموزش جدید</button>";
}
function addTactic() { tactics.push({ title: 'آموزش جدید', body: '' }); save('ep_tactics', tactics); renderAdminEdu(); renderEdu(); }
function setTacticTitle(i, v) { tactics[i].title = v.trim(); save('ep_tactics', tactics); renderEdu(); }
function setTacticBody(i, v) { tactics[i].body = v; save('ep_tactics', tactics); renderEdu(); }
function delTactic(i) { if (confirm('حذف شود؟')) { tactics.splice(i, 1); save('ep_tactics', tactics); renderAdminEdu(); renderEdu(); } }

function renderAdminNews() {
    var box = $('adminNews');
    if (!box) return;
    var list = anns.map(function (a, i) { return Object.assign({ kind: 'ann', idx: i }, a); })
        .concat(events.map(function (e, i) { return Object.assign({ kind: 'event', idx: i }, e); }));
    box.innerHTML = list.map(function (x) {
        return "\n        <div class=\"bg-black/30 p-2 rounded-lg space-y-1\">\n          <div class=\"text-xs text-orange-300\">" + (x.kind === 'event' ? 'رویداد' : 'اعلان') + "</div>\n          <input value=\"" + esc(x.title) + "\" onchange=\"setAnnField('" + x.kind + "'," + x.idx + ",'title',this.value)\" class=\"inp !py-1 font-bold\" placeholder=\"عنوان\">\n          <textarea onchange=\"setAnnField('" + x.kind + "'," + x.idx + ",'body',this.value)\" class=\"inp\" rows=\"2\" placeholder=\"متن...\">" + esc(x.body) + "</textarea>\n          <input value=\"" + esc(x.date || '') + "\" onchange=\"setAnnField('" + x.kind + "'," + x.idx + ",'date',this.value)\" class=\"inp !py-1 text-xs\" placeholder=\"تاریخ\">\n          <button onclick=\"delAnn('" + x.kind + "'," + x.idx + ")\" class=\"text-xs bg-rose-500/50 hover:bg-rose-500 text-white px-2 py-1 rounded\">حذف</button>\n        </div>";
    }).join('') + "<button onclick=\"addAnn('ann')\" class=\"btn w-full\">➕ اعلان جدید</button><button onclick=\"addAnn('event')\" class=\"btn w-full !bg-blue-700 mt-2\">➕ رویداد جدید</button>";
}
function addAnn(kind) {
    var arr = kind === 'event' ? events : anns;
    arr.unshift({ title: 'عنوان جدید', body: '', date: new Date().toISOString().slice(0, 10) });
    save(kind === 'event' ? 'ep_events' : 'ep_anns', arr);
    renderAdminNews(); renderNews();
}
function setAnnField(kind, i, k, v) {
    var arr = kind === 'event' ? events : anns;
    arr[i][k] = v;
    save(kind === 'event' ? 'ep_events' : 'ep_anns', arr);
    renderNews();
}
function delAnn(kind, i) {
    if (!confirm('حذف شود؟')) return;
    var arr = kind === 'event' ? events : anns;
    arr.splice(i, 1);
    save(kind === 'event' ? 'ep_events' : 'ep_anns', arr);
    renderAdminNews(); renderNews();
}

function renderAdminLog() {
    var box = $('adminLog');
    if (!box) return;
    if (!AUTH_URL) { box.innerHTML = '<div class="text-sm text-gray-400 text-center py-4">در حالت لوکال، لاگ‌ها در دسترس نیست.</div>'; return; }
    box.innerHTML = '<div class="text-sm text-gray-400 text-center py-4">در حال بارگذاری...</div>';
    fetch(AUTH_URL + '/admin/logs', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pass: adminPassMem })
    }).then(function (r) { return r.json(); }).then(function (d) {
        if (!d.ok) { box.innerHTML = '<div class="text-rose-300 text-center py-4">خطا در دریافت لاگ‌ها</div>'; return; }
        if (!d.logs.length) { box.innerHTML = '<div class="text-gray-400 text-center py-4">لاگی موجود نیست.</div>'; return; }
        box.innerHTML = '<div class="flex justify-between mb-2"><span class="text-xs text-gray-400">' + d.logs.length + ' رویداد</span><button onclick="clearLogs()" class="text-xs bg-rose-500/50 hover:bg-rose-500 text-white px-2 py-1 rounded">پاک کردن</button></div>' +
            d.logs.map(function (l) {
                var d2 = new Date(l.t);
                return "<div class=\"bg-black/30 p-2 rounded-lg text-sm flex justify-between\"><span class=\"text-white\">" + esc(l.n) + "</span><span class=\"text-xs text-gray-400\">" + esc(l.k) + " · " + d2.toLocaleString('fa') + "</span></div>";
            }).join('');
    }).catch(function () { box.innerHTML = '<div class="text-rose-300 text-center py-4">اتصال برقرار نشد.</div>'; });
}
function clearLogs() {
    if (!confirm('همه لاگ‌ها پاک شوند؟')) return;
    fetch(AUTH_URL + '/admin/clear', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pass: adminPassMem })
    }).then(function () { renderAdminLog(); });
}

/* ============ INIT ============ */
function init() {
    if (me && !me.admin) {
        $('gate').classList.add('hidden');
        document.body.classList.remove('locked');
        renderAll();
        updateWhoBox();
    } else if (me && me.admin) {
        $('gateAdminBox').classList.remove('hidden');
    }

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') closeProfile();
    });

    buildAdminTabs();
    renderAll();

    var navs = document.querySelectorAll('nav a[href^="#"]');
    Array.prototype.forEach.call(navs, function (a) {
        a.addEventListener('click', function () {
            var all = document.querySelectorAll('nav a');
            Array.prototype.forEach.call(all, function (x) { x.classList.remove('on'); });
            a.classList.add('on');
        });
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}