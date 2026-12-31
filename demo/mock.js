/**
 * デモモード（index.html?demo=1）
 * gas/Code.gs をブラウザ内で動かし、スプレッドシートの代わりにメモリ上の表を使う。
 * 実際のデータ・端末の保存内容には一切触れない（localStorage もメモリに差し替える）。
 */
(function () {
  const memory = (m) => ({
    getItem: (k) => (k in m ? m[k] : null),
    setItem: (k, v) => { m[k] = String(v); },
    removeItem: (k) => { delete m[k]; }
  });
  const local = { okd_api: 'https://script.google.com/macros/s/DEMO/exec' };
  Object.defineProperty(window, 'localStorage', { value: memory(local) });
  Object.defineProperty(window, 'sessionStorage', { value: memory({}) });
  history.replaceState = function () {};

  const pad = (n) => String(n).padStart(2, '0');
  const sheets = {};
  function makeSheet() {
    const data = [];
    const sh = {
      getLastRow: () => data.length,
      getLastColumn: () => data.reduce((m, r) => Math.max(m, r.length), 0),
      getMaxRows: () => 1000,
      getDataRange: () => sh.getRange(1, 1, Math.max(data.length, 1), Math.max(sh.getLastColumn(), 1)),
      getRange: (r, c, nr, nc) => {
        nr = nr || 1; nc = nc || 1;
        return {
          getValues: () => {
            if (!data.length && r === 1) return [];
            const out = [];
            for (let i = 0; i < nr; i++) {
              const row = [];
              for (let j = 0; j < nc; j++) { const v = (data[r - 1 + i] || [])[c - 1 + j]; row.push(v === undefined ? '' : v); }
              out.push(row);
            }
            return out;
          },
          setValues: (vals) => vals.forEach((row, i) => { data[r - 1 + i] = data[r - 1 + i] || []; row.forEach((v, j) => { data[r - 1 + i][c - 1 + j] = v; }); }),
          setValue: (v) => { data[r - 1] = data[r - 1] || []; data[r - 1][c - 1] = v; },
          setNumberFormat() {}, clearContent() {}
        };
      },
      appendRow: (row) => data.push(row.slice()),
      deleteRow: (i) => data.splice(i - 1, 1),
      setFrozenRows() {},
      data
    };
    return sh;
  }
  const ss = { getSheetByName: (n) => sheets[n] || null, insertSheet: (n) => (sheets[n] = makeSheet()), getUrl: () => 'https://docs.google.com/spreadsheets/' };
  const props = {};
  const cache = {};
  const jst = (d) => new Date(new Date(d).getTime() + 9 * 3600e3);
  const G = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, getUi: () => ({ alert() {} }), flush() {} },
    PropertiesService: { getScriptProperties: () => ({
      getProperty: (k) => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); },
      deleteProperty: (k) => { delete props[k]; }, getProperties: () => Object.assign({}, props)
    }) },
    CacheService: { getScriptCache: () => ({ get: (k) => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: (k) => { delete cache[k]; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    Session: { getScriptTimeZone: () => 'Asia/Tokyo', getEffectiveUser: () => ({ getEmail: () => 'papa@example.com' }) },
    Utilities: {
      sleep() {},
      getUuid: () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()),
      formatDate: (d, tz, f) => {
        const t = jst(d);
        return f.replace('yyyy', t.getUTCFullYear()).replace('MM', pad(t.getUTCMonth() + 1)).replace('dd', pad(t.getUTCDate()))
          .replace('HH', pad(t.getUTCHours())).replace('mm', pad(t.getUTCMinutes())).replace('ss', pad(t.getUTCSeconds()));
      },
      parseDate: (s) => {
        const m = /^(\d+)-(\d+)-(\d+) (\d+):(\d+):(\d+)$/.exec(s);
        return new Date(Date.UTC(+m[1], m[2] - 1, +m[3], m[4] - 9, +m[5], +m[6]));
      }
    },
    UrlFetchApp: { fetch: () => ({ getResponseCode: () => 400, getContentText: () => '{}' }) },
    ContentService: { createTextOutput: (s) => ({ s, setMimeType() { return this; } }), MimeType: { JSON: 'json' } },
    ScriptApp: {
      getProjectTriggers: () => [],
      newTrigger: () => ({ timeBased() { return this; }, everyDays() { return this; }, atHour() { return this; }, create() {} }),
      getService: () => ({ getUrl: () => '' })
    },
    HtmlService: {}
  };

  function seed(S) {
    // マスター（持ち主）はUsersシートに入れず、設定に持つ
    props.OWNER_USER_ID = 'uPapa';
    props.OWNER_NAME = 'パパ';
    S.repairSheets_();
    sheets.Users.data.push(['uAiri', '', 'あいり', 'child', true, '1234']);
    sheets.Users.data.push(['uSho', '', 'しょう', 'child', true, '5678']);
    const today = jst(new Date());
    const dayStr = (off) => { const d = new Date(today.getTime() - off * 864e5); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); };
    const lastMonth = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1));
    const lm = lastMonth.getUTCFullYear() + '-' + pad(lastMonth.getUTCMonth() + 1);
    props.BONUS_START_MONTH = lm;
    // 定期おこづかいのお試し：先月から毎月1日に500円
    props.ALLOWANCE_ENABLED = 'true';
    props.ALLOWANCE_AMOUNT = '500';
    props.ALLOWANCE_DAY = '1';
    props.ALLOWANCE_START = lm;
    // 列：Id, Timestamp, ChildId, Type, ChoreId, ChoreName, Status, Amount, Memo, RequestedBy, ApprovedBy, ApprovedAt, Hidden, RequestedById, Thanks,
    //     ApprovedById, Drops, ParentDrops（承認済みのお手伝いは、ずかんのくじを引いたことにしておく。パパにも2こ）
    const roll = (n) => S.drawItems_(n).join(',') || '-';
    const add = (child, day, hh, type, choreId, name, st, amt, thanks) => {
      const id = G.Utilities.getUuid();
      const kid = child === 'uAiri' ? 'あいり' : 'しょう';
      const ts = new Date(day + 'T' + hh + ':00+09:00');
      const ok = st === 'approved';
      const chore = ok && type === 'chore';
      sheets.Ledger.data.push([id, ts, child, type, choreId, name, st, amt, '',
        kid, ok ? 'パパ' : '', ok ? ts : '', '', child, thanks || '',
        ok ? 'uPapa' : '', chore ? roll(5) : '', chore ? 'uPapa|' + roll(2) : '']);
      return id;
    };
    const C = { c01: ['ゴミ捨て', 30], c02: ['お風呂掃除', 30], c03: ['料理', 100], c04: ['食器洗い', 30], c05: ['洗濯物たたみ', 30], c06: ['掃除機がけ', 30] };
    const plan = ['c02', 'c04', 'c01', 'c05', 'c06', 'c04', 'c02', 'c01', 'c03', 'c05'];
    const stamps = ['ありがとう！', 'たすかったよ！', 'さすが！', 'ピカピカだね✨', 'いつもえらいね', 'またおねがいね'];
    const seenIds = [];
    // あいり：先月から毎日1〜2回（ときどき休み）
    for (let off = 1, k = 0; off <= 45; off++) {
      if (off % 6 === 0) continue;
      for (let j = 0; j < 1 + (off % 2); j++, k++) {
        const c = plan[k % plan.length];
        seenIds.push(add('uAiri', dayStr(off), (16 + j) + ':00', 'chore', c, C[c][0], 'approved', C[c][1], stamps[k % stamps.length]));
      }
    }
    add('uAiri', dayStr(9), '15:00', 'usage', '', 'おかし', 'approved', -120);
    add('uAiri', dayStr(3), '18:00', 'usage', '', 'まんが', 'approved', -300);
    add('uAiri', dayStr(0), '07:30', 'chore', 'c02', 'お風呂掃除', 'pending', 30); // 親が承認すると落下物
    // しょう：はじめたばかり。今日のゴミ捨ては しょう がやったので、あいりは押せない（家族で1日1回まで）
    add('uSho', dayStr(2), '17:00', 'chore', 'c04', '食器洗い', 'approved', 30, 'ありがとう！');
    add('uSho', dayStr(0), '17:00', 'chore', 'c01', 'ゴミ捨て', 'pending', 30);
    // 「Youtubeを見る」：お試しでは、ホームアシスタントのふりをする（下の fetch）
    props.WIFI_ENABLED = 'true';
    props.WIFI_KEY = 'demo';
    if (!window.OKD_NO_BRIDGE) { cache.wifi_seen = '1'; props.WIFI_STATE = JSON.stringify({ on: false, until: '', by: 'table', at: 0 }); }
    props.WIFI_START = new Date(dayStr(0) + 'T00:00:00+09:00').toISOString();
    // りそく：先月から月1%（先月分を「うけとる」ところから試せる）
    props.INTEREST_YEN_RATE = '1';
    props.INTEREST_YEN_START = lm;
    // あいりの端末は「ここまでは見た」ことにしておく（親が承認→あいりでログイン、でおいわいが出る）
    local.okd_seen_uAiri = JSON.stringify({ ids: seenIds });
  }

  window.OKD_BEFORE_BOOT = fetch('gas/Code.gs').then((r) => r.text()).then((code) => {
    const factory = new Function(Object.keys(G).join(','),
      code + '\nreturn { doPost: doPost, repairSheets_: repairSheets_, TABLE_CACHE_: TABLE_CACHE_, createSession_: createSession_, drawItems_: drawItems_ };');
    const S = factory.apply(null, Object.values(G));
    seed(S);
    const bridge = (action, args) => JSON.parse(S.doPost({ postData: { contents: JSON.stringify({ action, args: Object.assign({ key: 'demo' }, args) }) } }).s).data;
    window.fetch = async (url, init) => {
      await new Promise((r) => setTimeout(r, 350)); // 実物に近い待ち時間
      Object.keys(S.TABLE_CACHE_).forEach((k) => delete S.TABLE_CACHE_[k]);
      const out = S.doPost({ postData: { contents: init.body } });
      if (/"action":"wifi(Use|End|Force)"/.test(init.body) && !window.OKD_NO_BRIDGE) { // 3秒後に切り替わったことにする
        setTimeout(() => {
          Object.keys(S.TABLE_CACHE_).forEach((k) => delete S.TABLE_CACHE_[k]);
          const c = bridge('bridgeWait');
          if (c) {
            const until = c.kind === 'end' ? '' : new Date(Date.now() + (c.minutes || 60) * 60000).toISOString();
            bridge('bridgeDone', { id: c.id, ok: true, on: c.kind === 'use' || c.kind === 'on', until, by: until ? 'hold' : 'table', at: Date.now() });
          }
        }, 3000);
      }
      return { text: async () => out.s };
    };
    window.OKD_DEMO = {
      loginParent() {
        const token = S.createSession_('uPapa');
        return { token, userId: 'uPapa', role: 'parent', name: 'パパ' };
      }
    };
  });
})();
