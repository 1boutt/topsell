/**
 * Frontend Initializer for Topsell Product Grid & Slider
 * Ultra-lightweight Vanilla JS (No jQuery dependency)
 *
 * v1.8.0: Satu "ticker" per detik yang MENGHITUNG ULANG status dari timestamp di HTML
 * (jadwal tayang, campaign 3 fase, harga flash sale, jadwal tombol). Karena status dihitung
 * dari jam sekarang (bukan dari status lama di HTML), halaman yang di-cache LiteSpeed
 * tetap langsung tampil benar, dan card hasil AJAX pagination ikut terpantau.
 */
(function () {
	'use strict';

	var PHASES = ['pre', 'live', 'post'];

	function nowTs() {
		return Math.floor(Date.now() / 1000);
	}

	function readJSON(el, attr) {
		var key = '_wcpjs_' + attr;
		if (el[key] !== undefined) {
			return el[key];
		}
		var val = null;
		try {
			val = JSON.parse(el.getAttribute(attr) || 'null');
		} catch (e) {
			val = null;
		}
		el[key] = val;
		return val;
	}

	function pad(n) {
		return n < 10 ? '0' + n : String(n);
	}

	/**
	 * Aktifkan / matikan link. URL kosong = anchor tanpa href (tidak bisa diklik).
	 */
	function setLink(a, url, target, rel) {
		if (!a) {
			return;
		}
		if (url) {
			a.setAttribute('href', url);
			if (target === '_blank') {
				a.setAttribute('target', '_blank');
			} else {
				a.removeAttribute('target');
			}
			if (rel) {
				a.setAttribute('rel', rel);
			} else {
				a.removeAttribute('rel');
			}
			a.removeAttribute('aria-disabled');
			a.classList.remove('wcpjs-no-link');
		} else {
			a.removeAttribute('href');
			a.removeAttribute('target');
			a.removeAttribute('rel');
			a.setAttribute('aria-disabled', 'true');
			a.classList.add('wcpjs-no-link');
		}
	}

	/* ------------------------------------------------------------------
	 * Slider (Swiper)
	 * ------------------------------------------------------------------ */
	function initSingleSlider(outerEl) {
		if (!outerEl) {
			return;
		}
		if (outerEl.dataset.wcpjsInitialized === 'true') {
			if (outerEl._wcpjsSwiper && outerEl._wcpjsNeedsUpdate) {
				outerEl._wcpjsNeedsUpdate = false;
				outerEl._wcpjsSwiper.update();
			}
			return;
		}
		if (typeof Swiper === 'undefined') {
			return;
		}
		// Jangan inisialisasi saat masih disembunyikan oleh Jadwal Tayang (lebar 0)
		if (outerEl.closest('.wcpjs-vis-content[hidden]')) {
			return;
		}

		var swiperEl = outerEl.querySelector('.wcpjs-swiper');
		if (!swiperEl) {
			return;
		}

		var parsedConfig = readJSON(outerEl, 'data-swiper-config') || {};
		var prevBtn = outerEl.querySelector('.wcpjs-nav-prev');
		var nextBtn = outerEl.querySelector('.wcpjs-nav-next');
		var paginationEl = outerEl.querySelector('.wcpjs-pagination');

		var finalConfig = Object.assign(
			{
				slidesPerView: 2,
				spaceBetween: 16,
				speed: 500,
				watchOverflow: true,
				observer: true,
				observeParents: true
			},
			parsedConfig
		);

		if (prevBtn && nextBtn) {
			finalConfig.navigation = { prevEl: prevBtn, nextEl: nextBtn };
		}
		if (paginationEl) {
			finalConfig.pagination = { el: paginationEl, clickable: true };
		}

		outerEl._wcpjsSwiper = new Swiper(swiperEl, finalConfig);
		outerEl.dataset.wcpjsInitialized = 'true';
	}

	function initAllSliders() {
		var sliders = document.querySelectorAll('.wcpjs-slider-outer.wcpjs-mode-slider');
		for (var i = 0; i < sliders.length; i++) {
			initSingleSlider(sliders[i]);
		}
	}

	/* ------------------------------------------------------------------
	 * 1. Jadwal Tayang Slider / Grid
	 * ------------------------------------------------------------------ */
	function updateVisibility(t) {
		var wraps = document.querySelectorAll('.wcpjs-vis[data-wcpjs-vis]');
		var shownSomething = false;
		for (var i = 0; i < wraps.length; i++) {
			var wrap = wraps[i];
			var cfg = readJSON(wrap, 'data-wcpjs-vis');
			if (!cfg) {
				continue;
			}
			var state = 'live';
			if (cfg.s && t < cfg.s) {
				state = 'before';
			} else if (cfg.e && t >= cfg.e) {
				state = 'after';
			}
			if (wrap._wcpjsState === state) {
				continue;
			}
			wrap._wcpjsState = state;
			wrap.setAttribute('data-state', state);

			var before = wrap.querySelector(':scope > .wcpjs-vis-before');
			var content = wrap.querySelector(':scope > .wcpjs-vis-content');
			var after = wrap.querySelector(':scope > .wcpjs-vis-after');

			if (before) {
				before.hidden = state !== 'before';
			}
			if (after) {
				after.hidden = state !== 'after';
			}
			if (content) {
				var wasHidden = content.hidden;
				content.hidden = state !== 'live';
				if (wasHidden && !content.hidden) {
					shownSomething = true;
					var outers = content.querySelectorAll('.wcpjs-slider-outer');
					for (var j = 0; j < outers.length; j++) {
						outers[j]._wcpjsNeedsUpdate = true;
					}
				}
			}
		}
		if (shownSomething) {
			initAllSliders();
		}

		// Countdown di kotak "Promo segera dimulai"
		var cds = document.querySelectorAll('.wcpjs-vis-cd[data-ts]');
		for (var c = 0; c < cds.length; c++) {
			var cd = cds[c];
			var diff = Math.max(0, (parseInt(cd.getAttribute('data-ts'), 10) || 0) - t);
			var vals = {
				d: Math.floor(diff / 86400),
				h: Math.floor((diff % 86400) / 3600),
				m: Math.floor((diff % 3600) / 60),
				s: diff % 60
			};
			Object.keys(vals).forEach(function (k) {
				var n = cd.querySelector('.wcpjs-vis-cd-' + k + ' .wcpjs-vis-cd-num');
				if (n) {
					n.textContent = pad(vals[k]);
				}
			});
			var dPart = cd.querySelector('.wcpjs-vis-cd-d');
			if (dPart) {
				var showD = vals.d > 0;
				dPart.style.display = showD ? '' : 'none';
				if (dPart.nextElementSibling) {
					dPart.nextElementSibling.style.display = showD ? '' : 'none';
				}
			}
		}
	}

	/* ------------------------------------------------------------------
	 * 2. Campaign 3 Fase (Sebelum Mulai / Sedang Berjalan / Sudah Berakhir)
	 * ------------------------------------------------------------------ */
	function updateCampaignCards(t) {
		var cards = document.querySelectorAll('.wcpjs-card[data-wcpjs-camp]');
		for (var i = 0; i < cards.length; i++) {
			var card = cards[i];
			var cfg = readJSON(card, 'data-wcpjs-camp');
			if (!cfg || !cfg.p) {
				continue;
			}
			var phase = 'live';
			if (cfg.s && t < cfg.s) {
				phase = 'pre';
			} else if (cfg.e && t >= cfg.e) {
				phase = 'post';
			}
			if (card._wcpjsPhase === phase) {
				continue;
			}
			card._wcpjsPhase = phase;

			var ph = cfg.p[phase] || {};
			var url = ph.u || '';

			var links = card.querySelectorAll('.wcpjs-camp-link');
			for (var j = 0; j < links.length; j++) {
				setLink(links[j], url, cfg.tg, cfg.rel);
			}

			var btn = card.querySelector('.wcpjs-camp-btn');
			if (btn) {
				btn.textContent = ph.t || '';
				if (ph.bg) {
					btn.style.setProperty('--wcpjs-camp-bg', ph.bg);
				}
				if (ph.c) {
					btn.style.setProperty('--wcpjs-camp-color', ph.c);
				}
			}

			for (var k = 0; k < PHASES.length; k++) {
				card.classList.remove('wcpjs-phase-' + PHASES[k]);
			}
			card.classList.add('wcpjs-phase-' + phase);
			card.classList.toggle('wcpjs-card-locked', !url);
			card.classList.toggle('wcpjs-card-dim', !!ph.d);
			card.setAttribute('data-phase', phase);
		}
	}

	/* ------------------------------------------------------------------
	 * 3. Harga Flash Sale terjadwal + Countdown
	 * ------------------------------------------------------------------ */
	function renderClock(timer, diff) {
		var days = Math.floor(diff / 86400);
		var hours = Math.floor((diff % 86400) / 3600);
		var mins = Math.floor((diff % 3600) / 60);
		var secs = Math.floor(diff % 60);

		var dWrap = timer.querySelector('.wcpjs-t-d');
		var dEl = timer.querySelector('.wcpjs-t-d .wcpjs-t-num');
		var hEl = timer.querySelector('.wcpjs-t-h .wcpjs-t-num');
		var mEl = timer.querySelector('.wcpjs-t-m .wcpjs-t-num');
		var sEl = timer.querySelector('.wcpjs-t-s .wcpjs-t-num');

		if (dEl) {
			dEl.textContent = pad(days);
		}
		if (dWrap) {
			dWrap.style.display = days > 0 ? 'inline-flex' : 'none';
			var dSep = timer.querySelector('.wcpjs-t-d + .wcpjs-t-colon');
			if (dSep) {
				dSep.style.display = days > 0 ? 'inline' : 'none';
			}
		}
		if (hEl) {
			hEl.textContent = pad(hours);
		}
		if (mEl) {
			mEl.textContent = pad(mins);
		}
		if (sEl) {
			sEl.textContent = pad(secs);
		}
	}

	function updateFlashPrices(t) {
		var blocks = document.querySelectorAll('.wcpjs-price-block[data-fs-s]');
		for (var i = 0; i < blocks.length; i++) {
			var block = blocks[i];
			var s = parseInt(block.getAttribute('data-fs-s'), 10) || 0;
			var e = parseInt(block.getAttribute('data-fs-e'), 10) || 0;

			var state = 'active';
			if (e && t >= e) {
				state = 'expired';
			} else if (s && t < s) {
				state = 'pending';
			}

			if (block._wcpjsState !== state) {
				block._wcpjsState = state;
				var flashSet = block.querySelector('.wcpjs-price-set-flash');
				var normalSet = block.querySelector('.wcpjs-price-set-normal');
				if (flashSet) {
					flashSet.hidden = state !== 'active';
				}
				if (normalSet) {
					normalSet.hidden = state === 'active';
				}
			}

			var timer = block.querySelector('.wcpjs-flash-timer');
			if (!timer) {
				continue;
			}
			var target = 0;
			var label = '';
			if (state === 'pending') {
				target = s;
				label = timer.getAttribute('data-start-text') || '';
			} else if (state === 'active' && e) {
				target = e;
				label = timer.getAttribute('data-end-text') || '';
			}
			if (!target) {
				timer.style.display = 'none';
				continue;
			}
			timer.style.display = '';
			var labelEl = timer.querySelector('.wcpjs-timer-label');
			if (labelEl && labelEl.textContent !== label) {
				labelEl.textContent = label;
			}
			renderClock(timer, Math.max(0, target - t));
		}

		// Kompatibilitas: countdown lama (tanpa data jadwal mulai)
		var legacyTimers = document.querySelectorAll('.wcpjs-flash-timer[data-end-ts]:not([data-start-ts])');
		for (var j = 0; j < legacyTimers.length; j++) {
			var lt = legacyTimers[j];
			var endTs = parseInt(lt.getAttribute('data-end-ts'), 10);
			if (!endTs) {
				continue;
			}
			if (endTs - t <= 0) {
				lt.innerHTML = '<span class="wcpjs-timer-expired">⚡ Flash Sale Berakhir</span>';
				lt.removeAttribute('data-end-ts');
				continue;
			}
			renderClock(lt, endTs - t);
		}
	}

	/* ------------------------------------------------------------------
	 * 4. Mode lama: Kunci Link Card + Jadwal Tombol
	 * ------------------------------------------------------------------ */
	function updateLegacyLinkUnlock(t) {
		var lockedCards = document.querySelectorAll('.wcpjs-card[data-link-unlock-ts]');
		for (var i = 0; i < lockedCards.length; i++) {
			var card = lockedCards[i];
			var unlockTs = parseInt(card.getAttribute('data-link-unlock-ts'), 10);
			var linkUrl = card.getAttribute('data-link-url');
			if (!unlockTs || !linkUrl || t < unlockTs) {
				continue;
			}

			var imgWrap = card.querySelector('.wcpjs-image-wrap.wcpjs-no-link');
			if (imgWrap) {
				var aImg = document.createElement('a');
				aImg.className = 'wcpjs-image-wrap';
				aImg.href = linkUrl;
				aImg.innerHTML = imgWrap.innerHTML;
				imgWrap.parentNode.replaceChild(aImg, imgWrap);
			}

			var titleText = card.querySelector('.wcpjs-product-title .wcpjs-title-text.wcpjs-no-link');
			if (titleText) {
				var aTitle = document.createElement('a');
				aTitle.href = linkUrl;
				aTitle.textContent = titleText.textContent;
				titleText.parentNode.replaceChild(aTitle, titleText);
			}

			card.removeAttribute('data-link-unlock-ts');
		}
	}

	function legacyScheduleActive(sch, t) {
		if (!sch) {
			return true;
		}
		if (sch.type === 'daily') {
			var local = (((t + (sch.tz || 0)) % 86400) + 86400) % 86400;
			if (sch.ds < sch.de) {
				return local >= sch.ds && local < sch.de;
			}
			return local >= sch.ds || local < sch.de; // melewati tengah malam
		}
		return (!sch.s || t >= sch.s) && (!sch.e || t < sch.e);
	}

	function updateLegacyButtons(t) {
		var wraps = document.querySelectorAll('.wcpjs-btn-wrap[data-wcpjs-btn]');
		for (var i = 0; i < wraps.length; i++) {
			var wrap = wraps[i];
			var cfg = readJSON(wrap, 'data-wcpjs-btn');
			if (!cfg) {
				continue;
			}
			var schedOn = legacyScheduleActive(cfg.sch, t);
			var locked = !!(cfg.lk && t < cfg.lk);
			var active = schedOn && !locked;
			var key = (active ? 'a' : 'i') + (schedOn ? 's' : 'x');
			if (wrap._wcpjsState === key) {
				continue;
			}
			wrap._wcpjsState = key;

			var btn = wrap.querySelector('.wcpjs-action-btn');
			if (!btn) {
				continue;
			}
			setLink(btn, active ? cfg.u : '', cfg.tg, cfg.rel);
			btn.classList.toggle('wcpjs-btn-disabled', !active);
			btn.textContent = active ? cfg.at : (!schedOn ? cfg.it : cfg.lt);
			wrap.style.display = (!schedOn && cfg.h) ? 'none' : '';
		}
	}

	/* ------------------------------------------------------------------
	 * Ticker
	 * ------------------------------------------------------------------ */
	function tick() {
		var t = nowTs();
		updateVisibility(t);
		updateCampaignCards(t);
		updateFlashPrices(t);
		updateLegacyLinkUnlock(t);
		updateLegacyButtons(t);
	}

	// Lightweight AJAX Pagination for Grid Mode via Event Delegation
	document.addEventListener('click', function (e) {
		var pageLink = e.target.closest('.wcpjs-ajax-pagination a.wcpjs-page-num');
		if (!pageLink) {
			return;
		}

		var outerEl = pageLink.closest('.wcpjs-slider-outer');
		if (!outerEl) {
			return;
		}

		var ajaxConfig = readJSON(outerEl, 'data-wcpjs-ajax');
		if (!ajaxConfig) {
			return;
		}

		e.preventDefault();
		var targetPage = pageLink.getAttribute('data-page');
		if (!targetPage) {
			return;
		}

		var gridBody = outerEl.querySelector('.wcpjs-grid-body');
		if (gridBody) {
			gridBody.classList.add('wcpjs-loading');
		}

		var formData = new FormData();
		formData.append('action', 'wcpjs_paginate');
		formData.append('nonce', ajaxConfig.nonce || '');
		formData.append('page', targetPage);
		formData.append('slider_id', ajaxConfig.slider_id || 0);
		formData.append('page_param', ajaxConfig.page_param || 'wcpjs_page_1');

		if (ajaxConfig.atts && typeof ajaxConfig.atts === 'object') {
			Object.keys(ajaxConfig.atts).forEach(function (k) {
				formData.append('atts[' + k + ']', ajaxConfig.atts[k]);
			});
		}

		fetch(ajaxConfig.ajax_url, {
			method: 'POST',
			credentials: 'same-origin',
			body: formData
		})
			.then(function (res) {
				return res.json();
			})
			.then(function (data) {
				if (gridBody) {
					gridBody.classList.remove('wcpjs-loading');
				}
				if (data && data.success && data.data && data.data.html && gridBody) {
					gridBody.innerHTML = data.data.html;
					tick();
					var rect = outerEl.getBoundingClientRect();
					if (rect.top < 0) {
						window.scrollTo({
							top: window.pageYOffset + rect.top - 40,
							behavior: 'smooth'
						});
					}
				} else {
					window.location.href = pageLink.href;
				}
			})
			.catch(function () {
				window.location.href = pageLink.href;
			});
	});

	function initAll() {
		tick();
		initAllSliders();
		if (!window._wcpjsTicker) {
			window._wcpjsTicker = setInterval(tick, 1000);
			// Saat tab browser aktif lagi (HP dari sleep), langsung sinkron
			document.addEventListener('visibilitychange', function () {
				if (!document.hidden) {
					tick();
				}
			});
		}
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', initAll);
	} else {
		initAll();
	}

	window.addEventListener('load', initAll);

	// Untuk debugging / pengujian
	window.wcpjsTick = tick;
})();
