/*!
 * Lift – Scroll to Top · frontend
 * Vanilla JS, tanpa dependensi. Konfigurasi dibaca dari atribut data-* pada #lstt-root.
 */
(function () {
	'use strict';

	var root = document.getElementById('lstt-root');
	var btn = document.getElementById('lstt-button');
	if (!root || !btn) {
		return;
	}

	// Pindahkan ke <body> supaya position:fixed tidak terjebak di wrapper ber-transform milik tema/builder.
	if (root.parentNode !== document.body) {
		document.body.appendChild(root);
	}

	function num(v, fallback) {
		var n = parseFloat(v);
		return isNaN(n) ? fallback : n;
	}

	var d = root.dataset;
	var cfg = {
		mode: d.mode === 'scrollup' ? 'scrollup' : 'always',
		showAfter: Math.max(0, num(d.showAfter, 300)),
		delta: Math.max(1, num(d.delta, 12)),
		idle: Math.max(0, num(d.idleHide, 0)) * 1000,
		duration: Math.max(0, num(d.duration, 600)),
		easing: d.easing || 'easeInOutCubic',
		target: d.target || '',
		targetOffset: Math.max(0, num(d.targetOffset, 0)),
		focus: d.focus === '1',
		triggers: d.triggers || '',
		ring: d.ring === '1'
	};

	var ringBar = cfg.ring ? root.querySelector('.lstt-ring__bar') : null;
	var html = document.documentElement;

	var easings = {
		linear: function (t) { return t; },
		easeOutCubic: function (t) { return 1 - Math.pow(1 - t, 3); },
		easeInOutCubic: function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
		easeInOutQuart: function (t) { return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2; },
		easeOutExpo: function (t) { return t === 1 ? 1 : 1 - Math.pow(2, -10 * t); }
	};

	function getY() {
		return Math.max(0, window.pageYOffset || html.scrollTop || document.body.scrollTop || 0);
	}

	function maxScroll() {
		var h = Math.max(
			document.body ? document.body.scrollHeight : 0,
			html.scrollHeight,
			document.body ? document.body.offsetHeight : 0,
			html.offsetHeight
		);
		return Math.max(0, h - (window.innerHeight || html.clientHeight));
	}

	function prefersReducedMotion() {
		return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
	}

	/* ---------------- Visibilitas ---------------- */

	var lastY = getY();
	var acc = 0;
	var baseVisible = false;
	var idleHidden = false;
	var shown = false;
	var ticking = false;
	var idleTimer = 0;
	var engaged = false; // pointer / fokus sedang di tombol

	function updateRing(y) {
		if (!ringBar) {
			return;
		}
		var max = maxScroll();
		var p = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
		ringBar.style.strokeDashoffset = String(Math.round((100 - p * 100) * 100) / 100);
		ringBar.style.opacity = p <= 0.002 ? '0' : '1';
	}

	function apply() {
		var show = baseVisible && !idleHidden;
		if (show !== shown) {
			shown = show;
			root.setAttribute('data-state', show ? 'visible' : 'hidden');
		}
	}

	function startIdle() {
		window.clearTimeout(idleTimer);
		if (!cfg.idle || !baseVisible) {
			return;
		}
		idleTimer = window.setTimeout(function () {
			if (engaged) {
				startIdle();
				return;
			}
			idleHidden = true;
			apply();
		}, cfg.idle);
	}

	function evaluate() {
		var y = getY();
		var dy = y - lastY;

		if (cfg.mode === 'scrollup') {
			if (y <= cfg.showAfter) {
				baseVisible = false;
				acc = 0;
			} else if (dy !== 0) {
				if (acc !== 0 && (dy < 0) !== (acc < 0)) {
					acc = 0;
				}
				acc += dy;
				if (acc <= -cfg.delta) {
					baseVisible = true;
				} else if (acc >= cfg.delta) {
					baseVisible = false;
				}
			}
		} else {
			baseVisible = y > cfg.showAfter;
		}

		lastY = y;
		apply();
		if (shown) {
			updateRing(y);
		}
		startIdle();
	}

	function onScroll() {
		if (ticking) {
			return;
		}
		ticking = true;
		window.requestAnimationFrame(function () {
			ticking = false;
			idleHidden = false;
			evaluate();
		});
	}

	/* ---------------- Scroll ---------------- */

	var activeAnim = null;

	function resolveTarget() {
		if (!cfg.target) {
			return null;
		}
		try {
			return document.querySelector(cfg.target);
		} catch (err) {
			return null;
		}
	}

	function destinationFor(el) {
		if (!el) {
			return 0;
		}
		var top = el.getBoundingClientRect().top + getY() - cfg.targetOffset;
		return Math.max(0, Math.round(top));
	}

	function focusNode(node) {
		var hadTabindex = node.hasAttribute('tabindex');
		var prevOutline = node.style.outline;
		if (!hadTabindex) {
			node.setAttribute('tabindex', '-1');
		}
		node.style.outline = 'none';
		try {
			node.focus({ preventScroll: true });
		} catch (err) {
			node.focus();
		}
		node.addEventListener('blur', function onBlur() {
			node.removeEventListener('blur', onBlur);
			node.style.outline = prevOutline;
			if (!hadTabindex) {
				node.removeAttribute('tabindex');
			}
		});
	}

	function stopAnimation() {
		if (activeAnim) {
			activeAnim.cancel();
		}
	}

	function animateTo(dest, done) {
		var start = getY();
		var dist = dest - start;
		var x = window.pageXOffset || 0;

		if (dist === 0) {
			done(true);
			return;
		}

		if (prefersReducedMotion() || cfg.duration === 0) {
			window.scrollTo(x, dest);
			done(true);
			return;
		}

		if (cfg.easing === 'native') {
			window.scrollTo({ top: dest, left: x, behavior: 'smooth' });
			if ('onscrollend' in window) {
				var onEnd = function () {
					window.removeEventListener('scrollend', onEnd);
					done(true);
				};
				window.addEventListener('scrollend', onEnd);
			} else {
				window.setTimeout(function () { done(true); }, Math.max(400, cfg.duration));
			}
			return;
		}

		var ease = easings[cfg.easing] || easings.easeInOutCubic;
		var prevBehavior = html.style.scrollBehavior;
		var t0 = null;
		var raf = 0;
		var finished = false;
		var cancelEvents = ['wheel', 'touchstart', 'mousedown', 'keydown'];

		// scroll-behavior:smooth milik tema akan membuat tiap frame "tertinggal"; matikan selama animasi.
		html.style.scrollBehavior = 'auto';

		function finish(completed) {
			if (finished) {
				return;
			}
			finished = true;
			window.cancelAnimationFrame(raf);
			for (var i = 0; i < cancelEvents.length; i++) {
				window.removeEventListener(cancelEvents[i], cancel, true);
			}
			html.style.scrollBehavior = prevBehavior;
			if (activeAnim === handle) {
				activeAnim = null;
			}
			done(completed);
		}

		function cancel(e) {
			// Tahan Enter pada tombol memicu keydown berulang; itu bukan niat membatalkan.
			if (e && e.type === 'keydown' && e.repeat) {
				return;
			}
			finish(false);
		}

		var handle = { cancel: cancel };
		activeAnim = handle;

		for (var i = 0; i < cancelEvents.length; i++) {
			window.addEventListener(cancelEvents[i], cancel, { capture: true, passive: true });
		}

		function step(ts) {
			if (finished) {
				return;
			}
			if (t0 === null) {
				t0 = ts;
			}
			var p = Math.min(1, (ts - t0) / cfg.duration);
			window.scrollTo(x, Math.round(start + dist * ease(p)));
			if (p < 1) {
				raf = window.requestAnimationFrame(step);
			} else {
				finish(true);
			}
		}

		raf = window.requestAnimationFrame(step);
	}

	function scrollToTarget(fromKeyboard) {
		stopAnimation();
		var el = resolveTarget();
		animateTo(destinationFor(el), function (completed) {
			if (completed && cfg.focus && fromKeyboard) {
				focusNode(el || document.body);
			}
		});
	}

	/* ---------------- Event ---------------- */

	btn.addEventListener('click', function (e) {
		// detail === 0 berarti diaktifkan lewat keyboard (Enter/Spasi).
		scrollToTarget(e.detail === 0);
	});

	var defaultTriggers = '.lstt-trigger, a[href="#lstt-top"]';
	var triggerSelector = defaultTriggers + (cfg.triggers ? ', ' + cfg.triggers : '');
	try {
		document.querySelector(triggerSelector);
	} catch (err) {
		triggerSelector = defaultTriggers;
	}

	document.addEventListener('click', function (e) {
		var t = e.target;
		if (!t || typeof t.closest !== 'function') {
			return;
		}
		var hit = t.closest(triggerSelector);
		if (hit && !root.contains(hit)) {
			e.preventDefault();
			scrollToTarget(e.detail === 0);
		}
	});

	root.addEventListener('mouseenter', function () { engaged = true; });
	root.addEventListener('mouseleave', function () { engaged = false; startIdle(); });
	root.addEventListener('focusin', function () { engaged = true; });
	root.addEventListener('focusout', function () { engaged = false; startIdle(); });

	window.addEventListener('scroll', onScroll, { passive: true });
	window.addEventListener('resize', onScroll, { passive: true });
	window.addEventListener('load', onScroll);
	window.addEventListener('pageshow', onScroll);

	evaluate();
})();
