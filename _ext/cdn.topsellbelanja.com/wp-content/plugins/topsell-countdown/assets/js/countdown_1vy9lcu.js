/*!
 * Topsell Countdown v1.0.3
 * Satu timer global untuk semua countdown di halaman.
 * API: window.TopsellCountdown.mount(el, config) / .init(root)
 */
(function () {
	'use strict';

	var UNITS = ['d', 'h', 'm', 's'];
	var RING_C = 2 * Math.PI * 54; // keliling lingkaran r=54 di viewBox 120
	var instances = [];
	var timer = null;
	var serverOffset = 0; // ms: jam server - jam device
	var simOffset = new WeakMap(); // dipakai admin preview untuk simulasi fase
	var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	function mk(tag, cls) {
		var n = document.createElement(tag);
		if (cls) n.className = cls;
		return n;
	}

	function pad(n) {
		return n < 10 ? '0' + n : String(n);
	}

	function now(st) {
		return Date.now() + serverOffset + (simOffset.get(st.el) || 0);
	}

	/* ---------- builder unit per style ---------- */

	function half(cls) {
		var el = mk('div', cls);
		var span = mk('span');
		el.appendChild(span);
		return { el: el, span: span };
	}

	function buildFlip(label) {
		var root = mk('div', 'tcd__unit');
		var card = mk('div', 'tcd__flip');
		var top = half('tcd__half tcd__half--top');
		var bottom = half('tcd__half tcd__half--bottom');
		var leaf = mk('div', 'tcd__leaf');
		var front = half('tcd__leaf-face tcd__leaf-front');
		var back = half('tcd__leaf-face tcd__leaf-back');
		var lab = mk('span', 'tcd__label');
		var cur = null;

		leaf.appendChild(front.el);
		leaf.appendChild(back.el);
		card.appendChild(top.el);
		card.appendChild(bottom.el);
		card.appendChild(leaf);
		lab.textContent = label;
		root.appendChild(card);
		root.appendChild(lab);

		card.addEventListener('animationend', function () {
			bottom.span.textContent = cur;
			front.span.textContent = cur;
			card.classList.remove('is-flipping');
		});

		return {
			root: root,
			set: function (txt) {
				var old = cur;
				cur = txt;
				card.style.setProperty('--digits', txt.length);
				if (old === null || reduceMotion || document.hidden) {
					top.span.textContent = bottom.span.textContent = front.span.textContent = back.span.textContent = txt;
					return;
				}
				// Kartu atas & belakang daun = angka baru; daun depan & bawah = angka lama sampai daun jatuh.
				top.span.textContent = txt;
				back.span.textContent = txt;
				front.span.textContent = old;
				bottom.span.textContent = old;
				card.classList.remove('is-flipping');
				void card.offsetWidth; // restart animasi
				card.classList.add('is-flipping');
			}
		};
	}

	function buildCircle(label) {
		var ns = 'http://www.w3.org/2000/svg';
		var root = mk('div', 'tcd__unit');
		var svg = document.createElementNS(ns, 'svg');
		var track = document.createElementNS(ns, 'circle');
		var ring = document.createElementNS(ns, 'circle');
		var text = mk('div', 'tcd__ring-text');
		var num = mk('span', 'tcd__num');
		var lab = mk('span', 'tcd__label');
		var lastFrac = null;

		svg.setAttribute('viewBox', '0 0 120 120');
		svg.setAttribute('class', 'tcd__svg');
		[track, ring].forEach(function (c) {
			c.setAttribute('cx', '60');
			c.setAttribute('cy', '60');
			c.setAttribute('r', '54');
		});
		track.setAttribute('class', 'tcd__track');
		ring.setAttribute('class', 'tcd__ring');
		ring.style.strokeDasharray = RING_C;
		svg.appendChild(track);
		svg.appendChild(ring);
		lab.textContent = label;
		text.appendChild(num);
		text.appendChild(lab);
		root.appendChild(svg);
		root.appendChild(text);

		return {
			root: root,
			set: function (txt, frac) {
				num.textContent = txt;
				frac = Math.max(0, Math.min(1, frac || 0));
				// Saat ring "reset" ke penuh (59 -> 00 -> 59), jangan animasi memutar balik.
				var jump = lastFrac !== null && frac > lastFrac + 0.001;
				if (jump) ring.classList.add('no-trans');
				ring.style.strokeDashoffset = RING_C * (1 - frac);
				if (jump) {
					void ring.getBoundingClientRect();
					ring.classList.remove('no-trans');
				}
				lastFrac = frac;
			}
		};
	}

	function buildPlain(label) {
		var root = mk('div', 'tcd__unit');
		var num = mk('span', 'tcd__num');
		var lab = mk('span', 'tcd__label');
		lab.textContent = label;
		root.appendChild(num);
		root.appendChild(lab);
		return {
			root: root,
			set: function (txt) {
				if (num.textContent !== txt) {
					num.textContent = txt;
					if (!reduceMotion) {
						root.classList.remove('is-tick');
						void root.offsetWidth;
						root.classList.add('is-tick');
					}
				}
			}
		};
	}

	function buildUnit(style, label) {
		if (style === 'flip') return buildFlip(label);
		if (style === 'circle') return buildCircle(label);
		return buildPlain(label);
	}

	/* ---------- mount ---------- */

	function setVars(el, cfg) {
		var c = cfg.colors || {};
		['bg', 'box', 'num', 'label', 'title', 'accent', 'accent2'].forEach(function (k) {
			if (c[k]) el.style.setProperty('--tcd-' + k, c[k]);
			else el.style.removeProperty('--tcd-' + k);
		});
		if (cfg.radius !== '' && cfg.radius !== null && cfg.radius !== undefined) {
			el.style.setProperty('--tcd-radius', parseInt(cfg.radius, 10) + 'px');
		} else {
			el.style.removeProperty('--tcd-radius');
		}
	}

	function unmount(el) {
		instances = instances.filter(function (st) { return st.el !== el; });
	}

	function mount(el, cfg) {
		unmount(el);
		if (!cfg || !cfg.end) return null;

		var st = { el: el, cfg: cfg, phase: null, units: {}, list: [], lastSr: '', total: 1 };

		el.className = 'tcd tcd--' + (cfg.style || 'cards') + ' tcd--size-' + (cfg.size || 'md') + ' tcd--align-' + (cfg.align || 'center');
		el.setAttribute('role', 'timer');
		el.hidden = false;
		setVars(el, cfg);
		el.innerHTML = '';

		var inner = mk('div', 'tcd__inner');
		var title = mk('div', 'tcd__title');
		var units = mk('div', 'tcd__units');
		units.setAttribute('aria-hidden', 'true');

		st.list = UNITS.filter(function (u) {
			return (u !== 'd' || cfg.showDays) && (u !== 's' || cfg.showSeconds);
		});
		st.list.forEach(function (u, i) {
			if (i) {
				var sep = mk('span', 'tcd__sep');
				sep.textContent = ':';
				units.appendChild(sep);
			}
			var unit = buildUnit(cfg.style, (cfg.labels && cfg.labels[u]) || '');
			unit.root.setAttribute('data-unit', u);
			units.appendChild(unit.root);
			st.units[u] = unit;
		});

		inner.appendChild(title);
		inner.appendChild(units);

		if (cfg.showProgress) {
			var bar = mk('div', 'tcd__progress');
			var fill = mk('div', 'tcd__progress-fill');
			bar.appendChild(fill);
			inner.appendChild(bar);
			st.progress = bar;
			st.progressFill = fill;
		}

		if (cfg.dates) {
			var dates = mk('div', 'tcd__dates');
			cfg.dates.split('  ·  ').forEach(function (txt) {
				var d = mk('span', 'tcd__date');
				d.textContent = txt;
				dates.appendChild(d);
			});
			inner.appendChild(dates);
		}

		var ctaUrl = (cfg.cta && cfg.cta.url) || '';
		if (cfg.cta && cfg.cta.text && /^(https?:\/\/|\/)/i.test(ctaUrl)) {
			var a = mk('a', 'tcd__cta');
			a.href = cfg.cta.url;
			a.textContent = cfg.cta.text;
			inner.appendChild(a);
		}

		var ended = mk('div', 'tcd__ended');
		ended.hidden = true;
		var sr = mk('span', 'tcd-sr');

		el.appendChild(inner);
		el.appendChild(ended);
		el.appendChild(sr);

		st.inner = inner;
		st.title = title;
		st.ended = ended;
		st.sr = sr;

		instances.push(st);
		update(st);
		schedule();
		return st;
	}

	/* ---------- logika fase & render ---------- */

	function applyPhase(st, phase) {
		var c = st.cfg, t = c.texts || {};
		var el = st.el;

		el.classList.remove('is-before', 'is-running', 'is-ended');
		el.classList.add('is-' + phase);

		var hide = (phase === 'before' && c.beforeStart === 'hide') || (phase === 'ended' && c.afterEnd === 'hide');
		el.hidden = hide;

		var showMessage = phase === 'ended' && c.afterEnd === 'message';
		st.inner.hidden = showMessage;
		st.ended.hidden = !showMessage;
		st.ended.textContent = t.ended || '';

		var titleText = phase === 'before' ? t.before : phase === 'running' ? t.running : t.ended;
		st.title.textContent = titleText || '';
		st.title.hidden = !titleText;

		if (st.progress) st.progress.hidden = phase !== 'running' || !c.start;

		try {
			el.dispatchEvent(new CustomEvent('tcd:phase', { bubbles: true, detail: { phase: phase } }));
		} catch (e) { /* browser lama */ }
	}

	function update(st) {
		var c = st.cfg, t = now(st), phase, target;

		if (c.start && t < c.start) { phase = 'before'; target = c.start; }
		else if (t < c.end) { phase = 'running'; target = c.end; }
		else { phase = 'ended'; target = t; }

		if (phase !== st.phase) {
			if (phase === 'before') st.total = c.start - t;
			else if (phase === 'running') st.total = c.end - (c.start && c.start < t ? c.start : t);
			st.total = Math.max(st.total, 1000);
			applyPhase(st, phase);
			st.phase = phase;
		}

		render(st, Math.max(0, target - t));

		if (st.progressFill && phase === 'running' && c.start) {
			var p = (t - c.start) / (c.end - c.start);
			st.progressFill.style.transform = 'scaleX(' + Math.max(0, Math.min(1, p)) + ')';
		}
	}

	function render(st, ms) {
		var c = st.cfg;
		var sec = Math.floor(ms / 1000);
		var v = {
			d: Math.floor(sec / 86400),
			h: Math.floor((sec % 86400) / 3600),
			m: Math.floor((sec % 3600) / 60),
			s: sec % 60
		};
		if (!c.showDays) { v.h += v.d * 24; v.d = 0; }

		var totalDays = Math.max(1, Math.ceil(st.total / 86400000));
		var totalHours = Math.max(1, Math.ceil(st.total / 3600000));
		var frac = {
			d: v.d / totalDays,
			h: c.showDays ? v.h / 24 : v.h / totalHours,
			m: v.m / 60,
			s: v.s / 60
		};

		st.list.forEach(function (u) {
			st.units[u].set(pad(v[u]), frac[u]);
		});

		// Screen reader cukup diperbarui per menit, bukan per detik.
		var srText = st.phase === 'ended'
			? (c.texts && c.texts.ended) || ''
			: [st.title.textContent, c.showDays ? v.d + ' ' + c.labels.d : '', v.h + ' ' + c.labels.h, v.m + ' ' + c.labels.m].join(' ');
		if (srText !== st.lastSr) {
			st.sr.textContent = srText;
			st.lastSr = srText;
		}
	}

	/* ---------- timer global ---------- */

	function loop() {
		timer = null;
		instances = instances.filter(function (st) { return st.el.isConnected; });
		instances.forEach(update);
		schedule();
	}

	function schedule() {
		if (timer || !instances.length) return;
		// Sejajarkan ke awal detik berikutnya supaya semua angka berganti serentak.
		var wait = 1000 - ((Date.now() + serverOffset) % 1000) + 15;
		timer = setTimeout(loop, wait);
	}

	function syncServerTime() {
		var url = window.TCD_DATA && window.TCD_DATA.nowUrl;
		if (!url || !window.fetch) return;
		var t0 = Date.now();
		fetch(url, { cache: 'no-store', credentials: 'omit' })
			.then(function (r) { return r.ok ? r.json() : null; })
			.then(function (d) {
				if (!d || typeof d.now !== 'number') return;
				var rtt = Date.now() - t0;
				serverOffset = d.now + rtt / 2 - Date.now();
				instances.forEach(update);
			})
			.catch(function () { /* fallback: jam device */ });
	}

	function init(root) {
		var nodes = (root || document).querySelectorAll('[data-tcd]');
		Array.prototype.forEach.call(nodes, function (el) {
			if (el.__tcdMounted) return;
			try {
				var cfg = JSON.parse(el.getAttribute('data-tcd'));
				el.__tcdMounted = true;
				mount(el, cfg);
			} catch (e) {
				if (window.console) console.warn('[Topsell Countdown] config tidak valid', e);
			}
		});
	}

	document.addEventListener('visibilitychange', function () {
		if (!document.hidden) instances.forEach(update);
	});

	window.TopsellCountdown = {
		mount: mount,
		init: init,
		/** Admin preview: geser "jam" satu countdown untuk simulasi fase. */
		simulate: function (el, offsetMs) {
			simOffset.set(el, offsetMs || 0);
			instances.forEach(function (st) { if (st.el === el) { st.phase = null; update(st); } });
		}
	};

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', function () { init(); syncServerTime(); });
	} else {
		init();
		syncServerTime();
	}
})();
