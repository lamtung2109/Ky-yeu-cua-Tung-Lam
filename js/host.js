/*
 * Nối thiệp với app tạo thiệp (taothiep.kyyeutnt.vn). Máy chủ khai báo window.KY_HOST trước file này:
 *   { mode: 'edit', id, csrf, view, home }   -> lưu dữ liệu (KY_SAVE) + tải ảnh (KY_UPLOAD)
 *   { mode: 'view', slug, turnstile, khach } -> gửi lời chúc (KY_SUBMIT) kèm bẫy robot + Cloudflare Turnstile; khach = mã link riêng
 */
(function () {
	'use strict';
	var H = window.KY_HOST;
	if (!H) return;

	function api(method, url, body, type) {
		var h = { 'X-CSRF': H.csrf || '' };
		if (type) h['Content-Type'] = type;
		return fetch(url, { method: method, headers: h, body: body, credentials: 'same-origin' }).then(function (r) {
			return r.json().catch(function () { return {}; }).then(function (j) {
				if (!r.ok) throw new Error(j.error || (r.status === 401 ? 'Bạn cần đăng nhập lại.' : 'Có lỗi (' + r.status + '), thử lại nhé.'));
				return j;
			});
		});
	}

	if (H.mode === 'edit') {
		window.KY_SAVE = function (changes, full) { return api('PUT', '/api/thiep/' + H.id, JSON.stringify(full), 'application/json'); };
		window.KY_UPLOAD = function (blob) { return api('POST', '/api/anh?thiep=' + H.id, blob, blob.type === 'image/png' ? 'image/png' : 'image/jpeg').then(function (j) { return j.url; }); };
	}

	if (H.mode === 'view') {
		function reset() { if (window.turnstile) try { window.turnstile.reset(); } catch (e) {} }
		// Link riêng từng khách (H.khach = mã khách): lời chúc gắn với khách đó; khi khách chạm mở thiệp thì báo "đã xem".
		if (H.khach) {
			document.addEventListener('ky:open', function () {
				try { fetch('/api/xem/' + H.slug + '/' + H.khach, { method: 'POST', credentials: 'same-origin', keepalive: true }); } catch (e) {}
			}, { once: true });
		}
		window.KY_SUBMIT = function (data) {
			if (H.khach) data.k = H.khach;
			return api('POST', '/api/loi-chuc/' + H.slug, JSON.stringify(data), 'application/json').then(function (r) { reset(); return r; }, function (e) { reset(); throw e; });
		};
		function prep() {
			var forms = document.querySelectorAll('form[data-ky-form]');
			forms.forEach(function (f) {
				// Ô bẫy robot: người thật không thấy, robot điền vào sẽ bị bỏ qua.
				var hp = document.createElement('input');
				hp.name = 'website'; hp.tabIndex = -1; hp.autocomplete = 'off'; hp.setAttribute('aria-hidden', 'true');
				hp.style.cssText = 'position:absolute;left:-9999px;width:1px;height:1px;opacity:0';
				f.appendChild(hp);
				if (H.turnstile) {
					var w = document.createElement('div');
					w.className = 'cf-turnstile';
					w.setAttribute('data-sitekey', H.turnstile);
					w.setAttribute('data-size', 'flexible');
					w.setAttribute('data-appearance', 'interaction-only');
					var btn = f.querySelector('[type=submit]');
					(btn ? btn.parentNode : f).insertBefore(w, btn);
				}
			});
			if (H.turnstile && forms.length) {
				var s = document.createElement('script');
				s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
				s.async = true;
				document.head.appendChild(s);
			}
		}
		if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', prep); else prep();
	}
})();
