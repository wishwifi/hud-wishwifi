/* hud.wishwifi.com — 공유 바
   카카오톡 · 휴대폰 기본 공유 시트(navigator.share) · X(트위터) · 링크 복사
   외부 SDK/앱키가 필요 없도록 Web Share API와 URL 인텐트만 사용합니다. */
(function () {
  'use strict';

  var DEFAULT_URL = 'https://hud.wishwifi.com/';
  var SHARE_TITLE = 'AI 글래스 HUD 내비게이션 — 안경에 길안내 띄우기';
  var SHARE_TEXT = 'Even G1 안경에 방향·남은 거리·도로명·도착 시각을 띄우는 무료 웹 HUD. 설치도 유료 API 키도 없습니다.';

  function barUrl(bar) {
    var attr = bar.getAttribute('data-share-url');
    return attr && attr.length ? attr : DEFAULT_URL;
  }

  function toast(bar, message) {
    var el = bar.querySelector('.share-toast');
    if (!el) return;
    el.textContent = message;
    el.hidden = false;
    /* hidden 해제 후 다음 프레임에 클래스를 붙여야 트랜지션이 동작합니다. */
    requestAnimationFrame(function () { el.classList.add('on'); });
    if (bar.__shareToastTimer) clearTimeout(bar.__shareToastTimer);
    bar.__shareToastTimer = setTimeout(function () {
      el.classList.remove('on');
      bar.__shareToastTimer = setTimeout(function () { el.hidden = true; }, 220);
    }, 2800);
  }

  function legacyCopy(text) {
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.left = '0';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      var ok = false;
      try {
        ta.select();
        ta.setSelectionRange(0, text.length);
        ok = document.execCommand('copy');
      } catch (e) {
        ok = false;
      }
      document.body.removeChild(ta);
      ok ? resolve() : reject(new Error('copy-unavailable'));
    });
  }

  function copyText(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return legacyCopy(text);
  }

  function shareData(url) {
    return { title: SHARE_TITLE, text: SHARE_TEXT, url: url };
  }

  function hasNativeShare() {
    return typeof navigator.share === 'function';
  }

  function showFallback(bar) {
    var panel = bar.querySelector('.share-fallback');
    if (panel) panel.hidden = false;
  }

  function nativeShare(bar, url, opts) {
    var data = shareData(url);
    var p;
    try {
      p = navigator.share(data);
    } catch (e) {
      p = Promise.reject(e);
    }
    p.then(function () {
      /* 공유 시트가 닫힘. 실제 전송 여부는 알 수 없으므로 조용히 둡니다. */
    }).catch(function (err) {
      if (err && err.name === 'AbortError') return; /* 사용자가 취소 */
      copyText(url).then(function () {
        toast(bar, opts && opts.kakao
          ? '공유 시트를 열 수 없어 링크를 복사했습니다. 카카오톡에 붙여넣어 보내세요.'
          : '공유 시트를 열 수 없어 링크를 복사했습니다.');
        if (opts && opts.kakao) showFallback(bar);
      }).catch(function () {
        toast(bar, '이 브라우저에서는 자동 공유가 막혀 있습니다. 주소창의 링크를 복사해 주세요.');
      });
    });
  }

  function openX(url) {
    var intent = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(SHARE_TEXT) +
      '&url=' + encodeURIComponent(url);
    window.open(intent, '_blank', 'noopener,noreferrer,width=600,height=640');
  }

  function handle(bar, kind) {
    var url = barUrl(bar);
    if (kind === 'kakao') {
      if (hasNativeShare()) {
        nativeShare(bar, url, { kakao: true });
        return;
      }
      copyText(url).then(function () {
        showFallback(bar);
        toast(bar, '링크를 복사했습니다. 카카오톡에 붙여넣어 보내세요.');
      }).catch(function () {
        showFallback(bar);
        toast(bar, '주소창의 링크를 복사해 카카오톡에 보내 주세요.');
      });
      return;
    }
    if (kind === 'native') {
      if (hasNativeShare()) {
        nativeShare(bar, url, {});
        return;
      }
      copyText(url).then(function () {
        toast(bar, '링크가 복사되었습니다!');
      }).catch(function () {
        toast(bar, '주소창의 링크를 복사해 주세요.');
      });
      return;
    }
    if (kind === 'x') {
      openX(url);
      return;
    }
    if (kind === 'copy') {
      copyText(url).then(function () {
        toast(bar, '링크가 복사되었습니다!');
      }).catch(function () {
        toast(bar, '복사가 막혀 있습니다. 주소창의 링크를 길게 눌러 복사해 주세요.');
      });
    }
  }

  function init() {
    var bars = document.querySelectorAll('[data-share-bar]');
    Array.prototype.forEach.call(bars, function (bar) {
      bar.addEventListener('click', function (ev) {
        var btn = ev.target.closest ? ev.target.closest('[data-share]') : null;
        if (!btn || !bar.contains(btn)) return;
        ev.preventDefault();
        handle(bar, btn.getAttribute('data-share'));
      });
      /* 공유 시트가 없는 환경에서만 안내 문구를 미리 보여 줄 필요는 없으므로 숨김 유지 */
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
