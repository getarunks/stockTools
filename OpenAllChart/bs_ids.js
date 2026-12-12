// NSE symbol -> Business Standard company ID, shared by OpenAllChartInk.html and fundamentals.html.
// The list lives in bs_company_ids.json (rebuilt by update_bs_data.py). IDs found since the last
// rebuild (through the Fundamentals bookmark) are remembered in this browser until you download
// the updated file and commit it.
(function () {
	"use strict";
	var FILE = "bs_company_ids.json";
	var KEY = "bsIdAdditions";
	var data = null;      // { ids, confirmed, nseUnmatched, bsUnmatched }
	var loading = null;

	function normalize(j) {
		if (j && j.ids) return { version: 2, built: j.built || "", about: j.about || "", ids: j.ids || {}, confirmed: j.confirmed || {}, nseUnmatched: j.nseUnmatched || {}, bsUnmatched: j.bsUnmatched || {}, sme: j.sme || [] };
		return { version: 2, built: "", about: "", ids: j || {}, confirmed: {}, nseUnmatched: {}, bsUnmatched: {}, sme: [] }; // the old flat file
	}
	function readAdditions() { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; } }
	function writeAdditions(a) { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) {} }

	function load() {
		if (data) return Promise.resolve(data);
		if (!loading) {
			loading = fetch(FILE, { cache: "no-cache" }).then(function (r) { return r.json(); }).then(normalize)
				.catch(function () { return normalize({}); })
				.then(function (d) {
					data = d;
					// Forget additions the committed file already has
					var a = readAdditions(), changed = false;
					Object.keys(a).forEach(function (s) { if (String(d.ids[s]) === String(a[s])) { delete a[s]; changed = true; } });
					if (changed) writeAdditions(a);
					return d;
				});
		}
		return loading;
	}

	function lookup(symbol) {
		symbol = String(symbol || "").toUpperCase();
		return load().then(function (d) {
			var a = readAdditions();
			if (a[symbol]) return String(a[symbol]);
			return d.ids[symbol] !== undefined ? String(d.ids[symbol]) : null;
		});
	}

	// Called with what Business Standard itself says (NSE symbol + ID), so it is trustworthy
	function remember(symbol, id) {
		symbol = String(symbol || "").toUpperCase().trim();
		id = String(id || "").trim();
		if (!/^[A-Z0-9&._-]{1,30}$/.test(symbol) || !/^\d{1,9}$/.test(id)) return Promise.resolve(false);
		return load().then(function (d) {
			if (String(d.ids[symbol]) === id) return false;
			var a = readAdditions();
			if (a[symbol] === id) return false;
			a[symbol] = id;
			writeAdditions(a);
			return true;
		});
	}

	function pending() {
		return load().then(function (d) {
			var a = readAdditions();
			return Object.keys(a).filter(function (s) { return String(d.ids[s]) !== String(a[s]); }).map(function (s) { return { symbol: s, id: a[s], was: d.ids[s] || null }; });
		});
	}

	function downloadUpdated() {
		return load().then(function (d) {
			var a = readAdditions();
			var out = JSON.parse(JSON.stringify(d));
			Object.keys(a).forEach(function (s) {
				out.ids[s] = String(a[s]);
				out.confirmed[s] = String(a[s]);
				delete out.nseUnmatched[s];
				delete out.bsUnmatched[a[s]];
			});
			out.ids = sortKeys(out.ids); out.confirmed = sortKeys(out.confirmed);
			var blob = new Blob([JSON.stringify(out)], { type: "application/json" });
			var link = document.createElement("a");
			link.href = URL.createObjectURL(blob);
			link.download = FILE;
			document.body.appendChild(link);
			link.click();
			setTimeout(function () { URL.revokeObjectURL(link.href); link.remove(); }, 1000);
			return Object.keys(a).length;
		});
	}
	function sortKeys(o) { var r = {}; Object.keys(o).sort().forEach(function (k) { r[k] = o[k]; }); return r; }

	// ---- suggestions for a symbol without an ID ----
	var ALIASES = { limited: "ltd", company: "co", corporation: "corp", corpn: "corp", industries: "inds", industry: "inds", ind: "inds",
		international: "intl", technologies: "tech", technology: "tech", enterprises: "ent", enterprise: "ent", services: "serv", service: "serv",
		engineering: "engg", manufacturing: "mfg", development: "dev", investments: "inv", investment: "inv", products: "prod", product: "prod",
		pharmaceuticals: "pharma", pharmaceutical: "pharma", laboratories: "labs", laboratory: "labs", lab: "labs", chemicals: "chem", chemical: "chem",
		financial: "fin", finance: "fin", holdings: "hold", holding: "hold" };
	var DROP = { the: 1, and: 1, of: 1, pvt: 1, "private": 1, ltd: 1, co: 1 };
	function words(name) {
		return String(name || "").toLowerCase().replace(/&/g, " ").replace(/'/g, "").split(/[^a-z0-9]+/)
			.map(function (w) { return ALIASES[w] || w; }).filter(function (w) { return w && !DROP[w]; });
	}
	function suggest(symbol, limit) {
		symbol = String(symbol || "").toUpperCase();
		return load().then(function (d) {
			var nseName = d.nseUnmatched[symbol] || "";
			var target = words(nseName), sym = symbol.toLowerCase().replace(/[^a-z0-9]/g, "");
			var scored = [];
			Object.keys(d.bsUnmatched).forEach(function (id) {
				var name = d.bsUnmatched[id], w = words(name), score = 0;
				if (target.length) {
					var common = w.filter(function (x) { return target.indexOf(x) >= 0; }).length;
					score = common / (new Set(w.concat(target)).size || 1);
					if (w[0] && w[0] === target[0]) score += 0.25;
				}
				var compact = w.join("");
				if (sym.length >= 3 && compact.indexOf(sym.slice(0, Math.min(sym.length, 6))) === 0) score += 0.3;
				else if (sym.length >= 3 && w.map(function (x) { return x[0]; }).join("") === sym) score += 0.3; // initials, e.g. HAL
				if (score > 0.2) scored.push({ id: id, name: name, score: score });
			});
			scored.sort(function (a, b) { return b.score - a.score; });
			return { nseName: nseName, matches: scored.slice(0, limit || 6) };
		});
	}

	// SME (NSE Emerge) symbols, from the last quarterly rebuild. False until the file has loaded.
	var smeSet = null;
	function isSme(symbol) {
		if (!data) return false;
		if (!smeSet) smeSet = new Set(data.sme || []);
		return smeSet.has(String(symbol || "").toUpperCase());
	}

	window.BsIds = { isSme: isSme, load: load, lookup: lookup, remember: remember, pending: pending, downloadUpdated: downloadUpdated, suggest: suggest,
		url: function (id, name) { return "https://www.business-standard.com/markets/" + (String(name || "company").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "company") + "-share-price-" + id + ".html"; } };
})();
