(function () {
  var params = {};
  var query = window.location.search.replace(/^\?/, "").split("&");
  for (var i = 0; i < query.length; i += 1) {
    if (!query[i]) continue;
    var pair = query[i].split("=");
    params[decodeURIComponent(pair[0])] = decodeURIComponent(pair[1] || "1");
  }

  var deterministic = params.qaDeterministic === "1";
  try {
    Object.defineProperty(window, "devicePixelRatio", {
      configurable: true,
      get: function () {
        return 1;
      }
    });
  } catch (error) {
    window.devicePixelRatio = 1;
  }

  window.I_REMEMBER_REVIVAL = {
    deterministic: deterministic,
    seed: parseInt(params.qaSeed || "20140430", 10),
    devicePixelRatio: 1,
    introFastForward: false,
    introFastForwardComplete: false,
    introAppInitialized: false
  };

  var uiCopy = {
    en: {
      htmlLang: "en-US",
      footerLanguage: "language",
      header: 'How lucky we are to be able to say <span class="font-italic">&laquo;I remember&raquo;</span>.<br/>Let\'s keep the moments we never want to lose.',
      navSearch: "Search for a memory",
      navAdd: "Add a memory",
      searchPlaceholder: "Search...",
      searchNotFound: 'No memory match your search &lt;&lt;<span class="font-bold-italic">{{interpolation}}</span>&gt;&gt;.<br/>Please make an other search.',
      shareMemory: 'Tell a<br/><span class="font-light-italic">memory</span>',
      lookMemory: 'See all <span class="font-italic">memories</span>',
      acceptTerms: "I agree to the",
      termsLink: "Terms of Service",
      tutorialMoveMouse: '<span class="font-italic">Use your mouse</span><br/><span>to move</span>',
      tutorialMoveTouch: '<span class="font-italic">Touch and drag</span><br/><span>to move</span>',
      tutorialZoomTouch: '<span class="font-italic">Pinch or double tap</span><br/><span>to zoom in</span>',
      tutorialWatchTouch: '<span class="font-italic">Tap to watch</span><br/><span>a memory</span>',
      mobileMapHint: "Drag to explore · Pinch to zoom · Tap a memory",
      readMore: "Read more", close: "Close", openMemory: "Open memory",
      exploreMemory: "Explore this memory"
    },
    fr: {
      htmlLang: "fr-FR",
      footerLanguage: "langue",
      header: 'Quelle chance nous avons de pouvoir dire <span class="font-italic">&laquo;je me souviens&raquo;</span>.<br/>Gardons les moments que nous ne voulons jamais perdre.',
      navSearch: "Rechercher un souvenir",
      navAdd: "Ajouter un souvenir",
      searchPlaceholder: "Rechercher...",
      searchNotFound: 'Aucun souvenir ne correspond a &lt;&lt;<span class="font-bold-italic">{{interpolation}}</span>&gt;&gt;.<br/>Veuillez essayer une autre recherche.',
      shareMemory: 'raconter un<br/><span class="font-light-italic">souvenir</span>',
      lookMemory: 'voir tous les <span class="font-italic">souvenirs</span>',
      acceptTerms: "J’accepte les",
      termsLink: "conditions d'utilisation",
      tutorialMoveMouse: '<span class="font-italic">Utilisez votre souris</span><br/>pour vous <span class="font-italic">deplacer</span>',
      tutorialMoveTouch: '<span class="font-italic">Touchez et glissez</span><br/>pour vous <span class="font-italic">deplacer</span>',
      tutorialZoomTouch: '<span class="font-italic">Pincez ou touchez deux fois</span><br/><span class="font-italic">pour zoomer</span>',
      tutorialWatchTouch: '<span class="font-italic">Touchez</span> un souvenir<br/>pour <span class="font-italic">le voir</span>',
      mobileMapHint: "Glissez pour explorer · Pincez pour zoomer · Touchez un souvenir",
      readMore: "Lire la suite", close: "Fermer", openMemory: "Ouvrir le souvenir",
      exploreMemory: "Explorer ce souvenir"
    },
    zh: {
      htmlLang: "zh-CN",
      footerLanguage: "语言",
      header: '能说出 <span class="font-italic">“我记得”</span> 是多么幸运。<br/>把不想遗忘的珍贵时刻留在这里。',
      navSearch: "搜索回忆",
      navAdd: "添加回忆",
      searchPlaceholder: "搜索...",
      searchNotFound: '没有回忆匹配 &lt;&lt;<span class="font-bold-italic">{{interpolation}}</span>&gt;&gt;。<br/>请换一个词搜索。',
      shareMemory: '说出<br/><span class="font-light-italic">一段回忆</span>',
      lookMemory: '查看所有<span class="font-italic">回忆</span>',
      acceptTerms: "我已阅读并同意",
      termsLink: "服务条款",
      tutorialMoveMouse: '<span class="font-italic">移动鼠标</span><br/><span>探索回忆</span>',
      tutorialMoveTouch: '<span class="font-italic">触摸并拖动</span><br/><span>探索回忆</span>',
      tutorialZoomTouch: '<span class="font-italic">双指缩放或双击</span><br/><span>放大</span>',
      tutorialWatchTouch: '<span class="font-italic">轻点查看</span><br/><span>一段回忆</span>',
      mobileMapHint: "拖动探索 · 双指缩放 · 轻点查看回忆",
      readMore: "阅读全文", close: "关闭", openMemory: "打开回忆",
      exploreMemory: "继续探索这段回忆"
    }
  };

  function localOrigin() {
    if (window.location.origin) return window.location.origin;
    return window.location.protocol + "//" + window.location.host;
  }

  Array.prototype.forEach.call(document.querySelectorAll("base"), function (base) {
    base.setAttribute("href", localOrigin() + "/");
  });

  document.documentElement.setAttribute(
    "data-revival-deterministic",
    deterministic ? "true" : "false"
  );

  if (deterministic) {
    var seed = window.I_REMEMBER_REVIVAL.seed >>> 0;
    Math.random = function () {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  if (window.HTMLMediaElement && HTMLMediaElement.prototype.play) {
    var originalMediaPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      var result = originalMediaPlay.apply(this, arguments);
      if (result && typeof result.catch === "function") {
        // Observe legacy fire-and-forget calls without hiding autoplay errors
        // from managed media players that await the original promise.
        result.catch(function () {});
      }
      return result;
    };
  }

  window.addEventListener("unhandledrejection", function (event) {
    var reason = event.reason || {};
    var message = String(reason.message || reason);
    if (
      reason.name === "NotAllowedError" &&
      message.indexOf("play() failed") !== -1
    ) {
      event.preventDefault();
    }
  });

  function closest(element, selector) {
    while (element && element.nodeType === 1) {
      if (element.matches && element.matches(selector)) return element;
      element = element.parentNode;
    }
    return null;
  }

  function transformProperty() {
    if (window.Modernizr && Modernizr.prefixed) {
      return Modernizr.prefixed("transform");
    }
    return "transform";
  }

  function panelWidth(wrapper) {
    var width;
    if (wrapper && wrapper.getBoundingClientRect) {
      width = wrapper.getBoundingClientRect().width;
    }
    if (!width && window.getComputedStyle) {
      width = parseFloat(
        window.getComputedStyle(document.documentElement).getPropertyValue("--revival-panel-width")
      );
    }
    return Math.ceil(width || 332);
  }

  function hiddenPanelTransform(wrapper) {
    return "translate3d(" + panelWidth(wrapper) + "px,0,0)";
  }

  function setPanelWidth(value) {
    var max = Math.min(Math.max(window.innerWidth - 24, 300), 720);
    var width = Math.max(300, Math.min(max, Math.round(value)));
    document.documentElement.style.setProperty("--revival-panel-width", width + "px");
    try {
      window.sessionStorage.setItem("iRememberPanelWidth", String(width));
    } catch (error) {}
  }

  window.__REVIVAL_PUBLIC_MEMORY_PATH__ = function (post) {
    var id = post && (post.public_id || post.publicId);
    if (!id && post && post.id) {
      id = parseInt(post.id, 10) + 1248;
    }
    return "/memory/" + encodeURIComponent(String(id || ""));
  };

  window.__REVIVAL_REPLACE_MEMORY__ = function(post) {
    var panel = legacyModule("ui/post2d");
    if (!panel || !panel.replace) throw new Error("Memory viewer is not ready");
    panel.replace(post);
  };
  window.__REVIVAL_PUBLIC_SHARE_URL__ = publicShareUrl;
  window.__REVIVAL_CREATE_MEMORY_MAP_INDEX__ = createMemoryMapIndex;
  window.__REVIVAL_UNIQUE_MAP_POSTS__ = uniqueMapPosts;
  window.__REVIVAL_MEMORY_SEARCH_VISIBLE__ = function () {
    var search = legacyModule("scene3d/searchPostParticles");
    return !!(search && search.visible);
  };

  function publicShareUrl(path) {
    var canonical = window.SONGQI_SITE_SETTINGS && window.SONGQI_SITE_SETTINGS.canonicalUrl;
    return new URL(path || "/", canonical || window.location.origin).href;
  }

  function restorePanelWidth() {
    var saved;
    try {
      saved = parseInt(window.sessionStorage.getItem("iRememberPanelWidth") || "", 10);
    } catch (error) {}
    if (saved) setPanelWidth(saved);
  }

  function ensurePanelResize(wrapper) {
    if (!wrapper || wrapper.__revivalResizeReady) return;
    wrapper.__revivalResizeReady = true;
    var handle = document.createElement("div");
    var tracking = false;
    handle.className = "revival-panel-resize";
    handle.setAttribute("aria-hidden", "true");
    wrapper.appendChild(handle);

    function clientX(event) {
      return event.touches && event.touches[0] ? event.touches[0].clientX : event.clientX;
    }

    function move(event) {
      if (!tracking) return;
      setPanelWidth(window.innerWidth - clientX(event));
      event.preventDefault();
    }

    function up() {
      tracking = false;
      document.removeEventListener("mousemove", move, true);
      document.removeEventListener("mouseup", up, true);
      document.removeEventListener("touchmove", move, true);
      document.removeEventListener("touchend", up, true);
    }

    function down(event) {
      tracking = true;
      document.addEventListener("mousemove", move, true);
      document.addEventListener("mouseup", up, true);
      document.addEventListener("touchmove", move, { capture: true, passive: false });
      document.addEventListener("touchend", up, true);
      event.preventDefault();
    }

    handle.addEventListener("mousedown", down, true);
    handle.addEventListener("touchstart", down, { capture: true, passive: false });
  }

  function ensurePanelWheelScroll(wrapper) {
    if (!wrapper || wrapper.__revivalWheelScrollReady) return;
    wrapper.__revivalWheelScrollReady = true;
    wrapper.addEventListener("wheel", function (event) {
      var mover = wrapper.querySelector(".scroll-move-container");
      var max;
      var next;
      if (!mover) return;
      max = Math.max(0, mover.scrollHeight - wrapper.clientHeight);
      if (!max) return;
      next = Math.max(0, Math.min(max, (wrapper.__revivalScrollTop || 0) + event.deltaY));
      wrapper.__revivalScrollTop = next;
      mover.style.top = -next + "px";
      event.preventDefault();
    }, { passive: false });
  }

  function installPanelResizers() {
    var creditWrapper = document.querySelector(".credit-wrapper");
    var creditClose = document.querySelector(".credit-close-btn");
    if (creditWrapper && creditClose && creditClose.parentNode !== creditWrapper) {
      creditWrapper.appendChild(creditClose);
    }
    restorePanelWidth();
    ensurePanelResize(document.querySelector(".terms-wrapper"));
    ensurePanelWheelScroll(document.querySelector(".terms-wrapper"));
    ensurePanelResize(creditWrapper);
    ensurePanelWheelScroll(creditWrapper);
  }

  function setCreditVisible(visible) {
    var credit = document.querySelector(".credit");
    var wrapper = document.querySelector(".credit-wrapper");
    var items;
    if (!credit || !wrapper) return;

    var transform = transformProperty();
    installPanelResizers();
    if (visible) {
      credit.style.display = "block";
      wrapper.style[transform] = "translate3d(0,0,0)";
      setLegacyModalOpen(true, ".credit-close-btn");
      items = credit.querySelectorAll(".bss-inner > *");
      Array.prototype.forEach.call(items, function (element, index) {
        element.style.opacity = "0";
        element.style[transform] = "translate3d(0,30px,0)";
        window.setTimeout(function () {
          element.style.opacity = "1";
          element.style[transform] = "translate3d(0,0,0)";
        }, 100 * index);
      });
      return;
    }

    wrapper.style[transform] = hiddenPanelTransform(wrapper);
    window.setTimeout(function () {
      credit.style.display = "none";
      setLegacyModalOpen(false);
    }, 350);
  }

  function localSocialImage() {
    return localOrigin() + "/uploads/posts/revival-upload/resized.jpg";
  }

  function localSocialThumb() {
    return localOrigin() + "/uploads/posts/revival-upload/thumb.jpg";
  }

  function facebookPhotoPayload() {
    var image = localSocialImage();
    var thumb = localSocialThumb();
    return {
      id: "revival-photo",
      name: "I Remember",
      source: image,
      picture: thumb,
      images: [
        { width: 540, height: 540, source: image },
        { width: 320, height: 320, source: thumb }
      ]
    };
  }

  function ensureFacebookMock() {
    if (window.FB && window.FB.__iRememberRevivalMock) return window.FB;

    window.FB = {
      __iRememberRevivalMock: true,
      init: function () {},
      getLoginStatus: function (callback) {
        window.setTimeout(function () {
          callback({
            authResponse: {
              userID: "revival-user",
              accessToken: "revival-token"
            }
          });
        }, 0);
      },
      login: function (callback) {
        window.setTimeout(function () {
          callback({
            authResponse: {
              userID: "revival-user",
              accessToken: "revival-token"
            }
          });
        }, 0);
      },
      api: function (path, callback) {
        window.setTimeout(function () {
          callback(facebookPhotoPayload());
        }, 0);
      }
    };

    return window.FB;
  }

  function facebookAlbumsPayload() {
    return {
      data: [
        {
          id: "revival-album",
          name: "I Remember",
          cover_photo: "revival-photo"
        }
      ],
      paging: { cursors: {} }
    };
  }

  function facebookPhotosPayload() {
    return {
      data: [facebookPhotoPayload()],
      paging: { cursors: {} }
    };
  }

  function instagramUserPayload() {
    return { data: { id: "revival-user" } };
  }

  function instagramPhotosPayload() {
    return {
      data: [
        {
          type: "image",
          caption: { text: "I Remember" },
          images: {
            low_resolution: { url: localSocialThumb() },
            standard_resolution: { url: localSocialImage() }
          }
        }
      ],
      pagination: {}
    };
  }

  function localSocialPayload(url) {
    if (url.indexOf("graph.facebook.com") !== -1) {
      if (url.indexOf("/albums") !== -1) return facebookAlbumsPayload();
      if (url.indexOf("/photos") !== -1) return facebookPhotosPayload();
      return facebookPhotoPayload();
    }

    if (url.indexOf("api.instagram.com") !== -1) {
      if (url.indexOf("/media/recent") !== -1) return instagramPhotosPayload();
      return instagramUserPayload();
    }

    return null;
  }

  function blockedExternalScriptType(url) {
    var value = String(url || "").toLowerCase();
    if (value.indexOf("google-analytics.com/ga.js") !== -1) return "ga";
    if (value.indexOf("connect.facebook.net") !== -1 && value.indexOf("/all.js") !== -1) {
      return "facebook";
    }
    return "";
  }

  function isExternalUrl(url) {
    try {
      var parsed = new URL(String(url || ""), window.location.href);
      return parsed.origin !== window.location.origin;
    } catch (error) {
      return false;
    }
  }

  function localApiUrl(url) {
    try {
      var parsed = new URL(String(url || ""), window.location.href);
      if (parsed.origin !== window.location.origin) return "";
      if (!/^\/api(?:\/|$)/.test(parsed.pathname)) return "";
      return parsed.href;
    } catch (error) {
      return "";
    }
  }

  function appendQueryData(url, data) {
    var parsed;
    var params;
    var key;

    if (!data) return url;
    parsed = new URL(url, window.location.href);
    params = new URLSearchParams(parsed.search);

    if (typeof data === "string") {
      new URLSearchParams(data).forEach(function (value, name) {
        params.set(name, value);
      });
    } else if (Object.prototype.toString.call(data) === "[object Object]") {
      for (key in data) {
        if (Object.prototype.hasOwnProperty.call(data, key) && data[key] != null) {
          params.set(key, data[key]);
        }
      }
    }

    parsed.search = params.toString();
    return parsed.href;
  }

  var uploadImageInFlight = 0;

  function isLegacyMainScript(url) {
    try {
      var parsed = new URL(String(url || ""), window.location.href);
      return parsed.origin === window.location.origin && /\/js\/main\.js$/.test(parsed.pathname);
    } catch (error) {
      return false;
    }
  }

  function uniqueMapPosts(posts) {
    var seen = new Set();
    return (posts || []).filter(function (post) {
      if (!post) return false;
      var identity = String(post.public_id || post.publicId || post.uid || post.id || "");
      var content = String(post.text || post.content || post.body_markdown || post.excerpt || "").trim();
      var status = String(post.status || post.dbStatus || "").toUpperCase();
      var visibility = String(post.visibility || "").toUpperCase();
      if (!identity || !content || seen.has(identity)) return false;
      if (status && status !== "NORMAL" && status !== "PUBLISHED") return false;
      if (visibility && visibility !== "PUBLIC") return false;
      seen.add(identity);
      return true;
    });
  }

  function createMemoryMapIndex(getPosts, requestMore) {
    // Particle meshes are recycled as the camera moves. Memory ownership belongs
    // to the world grid, and must survive recycling, searches and camera resets.
    var coordinates = new Map();
    var known = new Set();
    var queue = [];
    var cursor = 0;
    var lastPosts;
    var lastLength = -1;
    return {
      atGrid: function (x, y) {
        var coordinate = x + ":" + y;
        if (coordinates.has(coordinate)) return coordinates.get(coordinate);
        var posts = getPosts();
        if (posts !== lastPosts || posts.length !== lastLength) {
          uniqueMapPosts(posts).forEach(function (post) {
            var identity = String(post.public_id || post.publicId || post.uid || post.id);
            if (!known.has(identity)) {
              known.add(identity);
              queue.push(post);
            }
          });
          lastPosts = posts;
          lastLength = posts.length;
        }
        if (cursor >= queue.length) {
          // Do not memoize empty cells: a subsequent page or new submission can
          // fill one. Never wrap the queue back to an already assigned memory.
          requestMore();
          return null;
        }
        var post = queue[cursor++];
        coordinates.set(coordinate, post);
        return post;
      }
    };
  }

  function pickTouchMemory(event, posts, camera, projector, raycaster, Vector3, width, height) {
    // Touch has no preceding hover. Resolve the rendered memory under this tap
    // synchronously, even when down/up both arrive between animation frames.
    var point = new Vector3(event.x / width * 2 - 1, -event.y / height * 2 + 1, 1);
    projector.unprojectVector(point, camera);
    raycaster.set(camera.position, point.sub(camera.position).normalize());
    var nearest = null, distance = Infinity;
    posts.forEach(function (post) {
      if (!post.visible || !post.interactive || !post.post) return;
      if (post.uniforms.fade.value <= 0.05 || post.uniforms.alpha.value <= 0.05) return;
      var hit = raycaster.intersectObject(post)[0];
      if (hit && hit.distance < distance) { nearest = post; distance = hit.distance; }
    });
    return nearest;
  }

  function bindLegacyInput(target, down, move, up, wheel, gesture) {
    // Always listen for touch: hybrid devices and emulation can change mode
    // after initialization. Non-passive handlers let the legacy controller own
    // galaxy gestures without cancelling native form interactions.
    var lastTouch = -Infinity;
    var pinching = false, pinchDistance = 0, nativeTouch = false;
    var galaxyTouch = false, startX = 0, startY = 0, moved = false;
    function distance(event) {
      return event.touches.length < 2 ? 0 : Math.hypot(
        event.touches[0].pageX - event.touches[1].pageX,
        event.touches[0].pageY - event.touches[1].pageY);
    }
    function touch(event) {
      lastTouch = Date.now();
      if (event.type === "touchstart" && !pinching) {
        // The archive close button still dispatches through the legacy tap controller.
        nativeTouch = !!event.target.closest("button,a,input,select,textarea,label,[contenteditable]:not([contenteditable='false']),[data-menu-id],.search-btn,.photo-editor,.post-2d,.revival-photo-viewer,.revival-menu-memory") && !event.target.closest(".post-2d-close-btn");
      }
      if (nativeTouch) return;
      if (event.type === "touchstart" && event.touches.length === 1 && !pinching) {
        galaxyTouch = !!event.target.closest(".base-3d-container");
        startX = event.touches[0].pageX; startY = event.touches[0].pageY; moved = false;
      }
      var contact = event.touches[0] || event.changedTouches[0];
      if (galaxyTouch && contact && Math.hypot(contact.pageX - startX, contact.pageY - startY) > 12) moved = true;
      if (event.type === "touchstart") {
        if (event.touches.length > 1) { if (!pinching) down(event); pinching = true; pinchDistance = distance(event); return; }
        pinching = false; down(event);
      } else if (event.type === "touchmove") {
        if (pinching) {
          var next = distance(event);
          if (next && pinchDistance && event.target.closest(".base-3d-container")) {
            var delta = Math.log(next / pinchDistance) * 2400;
            if (Number.isFinite(delta) && delta !== 0) wheel({ wheelDelta: delta });
            event.preventDefault();
          }
          pinchDistance = next;
        } else move(event);
      } else if (!event.touches.length) {
        if (pinching || moved || event.type === "touchcancel") {
          up({ type: "touchend", cancelled: true, touches: [], changedTouches: event.changedTouches,
            target: event.target, preventDefault: function () { if (event.cancelable) event.preventDefault(); } });
        } else up(event);
        pinching = false; pinchDistance = 0;
      }
    }
    ["touchstart", "touchmove", "touchend", "touchcancel"].forEach(function (type) {
      target.addEventListener(type, touch, { passive: false });
    });
    [["mousedown", down], ["mousemove", move], ["mouseup", up]].forEach(function (entry) {
      target.addEventListener(entry[0], function (event) {
        // A browser may synthesize mouse events after a native touch tap.
        if (Date.now() - lastTouch > 800) entry[1](event);
      }, false);
    });
    target.addEventListener("mousewheel", wheel, { passive: false });
    target.addEventListener("DOMMouseScroll", wheel, { passive: false });
    target.addEventListener("gesturechange", gesture, { passive: false });
  }

  function patchLegacyMainSource(source) {
    var marker = 'define.amd={jQuery:!0}})(),define("../../build/almond"';
    var replacement =
      'define.amd={jQuery:!0}})(),window.__REVIVAL_REQUIREJS__=requirejs,' +
      'window.__REVIVAL_REQUIRE__=require,window.__REVIVAL_DEFINE__=define,' +
      'define("../../build/almond"';
    var patched = source.replace('var r=e&&v>0?e[v-1].id:-1', 'var r=e&&v>0?e[v-1].public_id:-1')
      .replace('"/api/related-post-count/"+e.id+', '"/api/related-post-count/"+e.public_id+')
      .replace('function T(e){b.dispatch({tagName:e.input.tagName})}', 'function T(t){var r=t&&t.input&&t.input.tagName||e.tagName;e.parsedTagName="";b.dispatch({tagName:r})}');
    if (patched.indexOf(marker) !== -1) patched = patched.replace(marker, replacement);
    patched =
      "if(window.SETTINGS&&window.REVIVAL_FADING!=null){window.SETTINGS.fading=window.REVIVAL_FADING;}\n" +
      patched;
    patched = patched.replace(
      'function u(){i&&(window.requestAnimationFrame(u),r.dispatch())}function a(){i=t.isRendering=!0,u()}function f(){i=t.isRendering=!1}',
      'var revivalFrame=0;function u(){i&&(revivalFrame=window.requestAnimationFrame(u),r.dispatch())}function a(){if(!i){i=t.isRendering=!0,u()}}function f(){i=t.isRendering=!1,window.cancelAnimationFrame(revivalFrame)}'
    );
    // A previous long query may have shrunk the editable text. Reset it before
    // focusing an empty search so its caret matches the placeholder on every open.
    patched = patched.replace(
      'g.css("visibility","visible"),m.text(""),x.css',
      'g.css("visibility","visible"),m.text(""),m[0].style.fontSize="",m[0].style[t.transform3DStyle]="",x.css'
    );
    // Shared memory links open the requested card as soon as assets are ready.
    // Keep the normal homepage introduction and its click-to-fast-forward flow.
    patched = patched.replace('e.SKIP_PRELOADER=LANG=="zh"',
      'e.SKIP_PRELOADER=!!window.SONGQI_DIRECT_MEMORY||LANG=="zh"')
      .replace('n._appInitFunc=m,u.start()},1e3)',
        'n._appInitFunc=m,u.start()},window.SONGQI_DIRECT_MEMORY?0:1e3)');
    // Both the natural intro and fast-forward call this entry. Guard before any
    // controllers, renderers or shader extensions can initialize twice.
    patched = patched.replace(
      'function m(){e.uiAsset=u.getLoadedItemByURL(e.uiAssetPath).content,',
      'function m(){if(window.I_REMEMBER_REVIVAL.introAppInitialized)return;if(!u.getLoadedItemByURL(e.uiAssetPath))return;if(!window.songqiMedia||!window.songqiLivePhotoPlayer){if(!window.I_REMEMBER_REVIVAL.introMediaWaiting){window.I_REMEMBER_REVIVAL.introMediaWaiting=true;window.addEventListener("songqi-markdown-ready",function(){window.I_REMEMBER_REVIVAL.introMediaWaiting=false;m()},{once:true})}return}window.I_REMEMBER_REVIVAL.introAppInitialized=true;e.uiAsset=u.getLoadedItemByURL(e.uiAssetPath).content,'
    );
    // Boot a linked Page directly into the same reader used by its footer link.
    patched = patched.replace('r.DEFAULT_POST?(n.preShowPost2d(r.DEFAULT_POST)',
      'window.DEFAULT_POST&&window.DEFAULT_POST.data&&window.DEFAULT_POST.data.is_managed_page?(i.hide(),window.__REVIVAL_OPEN_DIRECT_PAGE__(window.DEFAULT_POST.data)):r.DEFAULT_POST?(n.preShowPost2d(r.DEFAULT_POST)');
    // The portrait footer row's map center is viewport height minus 74px. Mirror
    // that coordinate in the WebGL overlay so its pixels and hit target agree.
    patched = patched.replace(
      'function Ht(){B=D.innerWidth,j=D.innerHeight,F=B/2,I=j/2;',
      'function Ht(){B=D.innerWidth,j=D.innerHeight,F=B/2,I=j/2,r.offsetTop=D.matchMedia("(max-width:760px) and (min-height:501px)").matches?74-j/2:44;'
    );
    patched = patched.replace('o.loop=!0,c(0)', 'o.loop=!0,o.preload="auto",u.preload="auto",window.__REVIVAL_AUDIO__={loop:o,add:u},o.hidden=u.hidden=!0,document.body.appendChild(o),document.body.appendChild(u),c(0)')
      .replace('o.play(),o.readyState', 'Promise.resolve(o.play()).catch(function(){}),o.readyState')
      .replace('function l(){u.play()}', 'function l(){Promise.resolve(u.play()).catch(function(){})}');
    // These two requests are always images. The legacy loader otherwise guesses
    // from a case-sensitive jpg/png/gif suffix, throwing before the map can boot.
    patched = patched
      .replace('"/thumb.jpg",i(f,this))', '"/thumb.jpg",i(f,this),"image")')
      .replace('"/resized.jpg",i(l,this))', '"/resized.jpg",i(l,this),"image")')
      .replace('n.src=this.url,n.width?t.onLoad():n.onload=function(){t.onLoad()}',
        'n.onerror=function(){n.onerror=null;n.onload=function(){t.onLoad()};n.src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"},n.src=this.url,n.width?t.onLoad():n.onload=function(){t.onLoad()}');
    patched = patched.replace('this._onLargePreload.add(t)', 'this.onLargePreloaded.add(t)')
      .replace('if(this.isLargeStartLoading)return;this.isThumbStartLoading=!0', 'if(this.isThumbStartLoading)return;this.isThumbStartLoading=!0')
      .replace('e.UPLOADS_FOLDER+"posts/"+this.img+"/thumb.jpg"', '(this.thumb_url||e.UPLOADS_FOLDER+"posts/"+this.img+"/thumb.jpg")')
      .replace('e.UPLOADS_FOLDER+"posts/"+this.img+"/resized.jpg"', '(this.image_url||e.UPLOADS_FOLDER+"posts/"+this.img+"/resized.jpg")')
      .replace('t.src="uploads/posts/"+e.img+"/resized.jpg"', 't.src=e.image_url||"uploads/posts/"+e.img+"/resized.jpg"')
      .replace('backgroundImage:"url(uploads/posts/"+e.img+"/resized.jpg)"', 'backgroundImage:"url("+(e.image_url||"uploads/posts/"+e.img+"/resized.jpg")+")"');
    patched = patched.replace(/l\.hasTouch\?\(u\.addEventListener\("touchstart",O,!1\)[\s\S]*?(?=,l\.onDown\.add\(F\))/, 'window.__REVIVAL_BIND_INPUT__(u,O,M,_,L,A)');
    // A stationary pinch emits zero, not a missing legacy wheelDelta. Falling
    // through to undefined detail poisons the zoom and every camera coordinate.
    patched = patched.replace('var t=e.wheelDelta;t?t/=120:t=-e.detail/3;',
      'var t=Number.isFinite(e.wheelDelta)?e.wheelDelta/120:-e.detail/3;if(!Number.isFinite(t)||t===0)return;');
    patched = patched.replace('s=e.isClick=e.distanceTime!==null', 's=e.isClick=!e.originalEvent.cancelled&&e.distanceTime!==null');
    patched = patched.replace('e.isDoubleClick=e.currentTime-l.lastUpTime<400',
      'e.isDoubleClick=!e.originalEvent.cancelled&&e.currentTime-l.lastUpTime<400&&(!e.isTouch||(e.isClick&&l.revivalLastTouchClick&&Math.hypot(e.x-l.revivalLastTouchX,e.y-l.revivalLastTouchY)<24))');
    patched = patched.replace('l.lastUpTime=e.currentTime', 'l.lastUpTime=e.originalEvent.cancelled?0:e.currentTime,l.revivalLastTouchClick=e.isTouch&&e.isClick,l.revivalLastTouchX=e.x,l.revivalLastTouchY=e.y');
    // Keep the desktop hover path, but never use its stale target for touch.
    patched = patched.replace('function Mt(e){K=!0}',
      'function Mt(e){K=!0;if(e.isTouch){wt=e.x/B*2-1;Et=-e.y/j*2+1}}');
    patched = patched.replace('var et=a.update(),st=f.update();',
      'var et=a.update(),st=f.update();revivalTouchPosts=et.concat(st);');
    patched = patched.replace('var bt=null,wt=0,Et=0,', 'var revivalTouchPosts=[],bt=null,wt=0,Et=0,');
    patched = patched.replace('function Dt(t){K=!1,',
      'function Dt(t){if(t.isTouch){var revivalWasDown=K;K=!1;if(!revivalWasDown||!t.isClick||t.originalEvent.cancelled)return;wt=t.x/B*2-1;Et=-t.y/j*2+1;var revivalHit=e.canInteractiveWithPost&&window.__REVIVAL_PICK_TOUCH_MEMORY__(t,revivalTouchPosts,it,at,ft,b.Vector3,B,j);if(bt){bt.onOut();bt=null}if(revivalHit){revivalHit.onClick();return}if(e.hasControl&&t.isDoubleClick){tt-=wt*F*.001*(1-e.zoom*.25);e.targetZoom=y(e.targetZoom+.2,0,1)}return}K=!1,');
    patched = patched.replace('function Pt(t){if(!e.hasControl)return;',
      'function Pt(t){if(!e.hasControl||!Number.isFinite(t))return;');
    // The globe is drawn in the shared WebGL canvas, outside the HTML nav.
    patched = patched.replace('ht.render(.1),r.particles.position.copy(z.position)',
      'ht.render(.1),r.particles.visible=!document.documentElement.classList.contains("revival-memory-mobile-open"),r.particles.position.copy(z.position)');
    patched = patched.replace('function _(e){if(r.hasControl){var t=p.offset()',
      'function _(e){if(document.documentElement.classList.contains("revival-search-open")){window.__REVIVAL_EXIT_SEARCH__();return}if(r.hasControl){var t=p.offset()');
    // The server validates decoded pixels; camera photos are not limited to 5000px.
    patched = patched.replace(/function tt\(\)\{var e=this\.files\[0\],t=e\.size;[\s\S]*?(?=function nt\(e\))/,
      'function tt(){window.SongqiPhotos.uploadFiles(this.files,false);this.value=""}');
    // An incidental background click must never discard an in-progress draft.
    patched = patched.replace('function _(e){e.target===this&&w&&(w.onBGClick?w.onBGClick():j())}',
      'function _(e){e.target===this&&w&&(w.id==="add-options"||w.id==="congrats")&&(w.onBGClick?w.onBGClick():j())}');
    patched = patched.replace('t.show(),w=t)}function B(e)',
      'y.toggleClass("photo-drafting",t.id==="upload-methods"||t.id==="adjustment"||t.id==="message").toggleClass("has-step-actions",t.id==="adjustment"||t.id==="message"),t.show(),w=t)}function B(e)');
    patched = patched.replace('function j(){l.resetCamera({lockControl:!0,hasControl:!0,duration:2}),I(),z(),w&&w.hide()',
      'function j(){y.removeClass("photo-drafting has-step-actions"),l.resetCamera({lockControl:!0,hasControl:!0,duration:2}),I(),z(),w&&w.hide()');
    // Keep the live editable fields when navigating within one submission. The
    // step controller starts a fresh draft only when it opens a new submission.
    patched = patched.replace('w.css({textIndent:b.width()+5}),G()',
      'w.css({textIndent:b.width()+5});if(r.data.writingStarted){if($())r.enableValidateBtn()}else{G();var field=r.data.draft.restoreFields(v[0],g[0],w[0],T[0]);if(field){R(field,0);z();W();X();if($())r.enableValidateBtn()}r.data.writingStarted=true}r.data.draft.save({step:"message"})');
    patched = patched.replace('function V(){r.goToStep("adjustment")}', 'function V(){r.data.draft.save({step:"adjustment"});r.goToStep("adjustment")}')
      .replace('e.success?(s.parseSubmittedPost(e.data)', 'e.success?(r.data.draft.clear(),s.parseSubmittedPost(e.data)');
    // Preserve paragraph breaks in the saved text and in the published memory.
    patched = patched.replace('function F(){var e=n(this).html(),t=n(this).text();', 'function F(){if(this===w[0]){C.onResize();return}var e=n(this).html(),t=n(this).text();')
      .replace('e.append("message",w.text().replace', 'e.append("message",w[0].innerText.replace');
    // Validation on blur must not erase a partially entered name or address.
    patched = patched.replace('t||v.html(v[0].__defaultHTML)', 'e||v.html(v[0].__defaultHTML)')
      .replace('t||g.html(g[0].__defaultHTML)', 'e||g.html(g[0].__defaultHTML)')
      .replace('z()||(v.text(M),q(v[0]))', 'v.html()!==k||(v.text(M),q(v[0]))');
    patched = patched.replace('T.toggleClass("selected"),$()?',
      'T.toggleClass("selected").attr("aria-checked",$()?"true":"false"),r.data.draft.save({accepted:$()}),$()?')
      .replace('T.removeClass("selected"),R("name",0)', 'T.removeClass("selected").attr("aria-checked","false"),R("name",0)');
    var adjustmentStart = patched.indexOf('define("steps/adjustmentStep",');
    var adjustmentEnd = patched.indexOf('define("mout/string/interpolate",', adjustmentStart);
    if (adjustmentStart >= 0 && adjustmentEnd > adjustmentStart) {
      patched = patched.slice(0, adjustmentStart) +
        'define("steps/adjustmentStep",["exports","stepController","uiController","scene3d/postSubmitCircle","EKTweener","scene3d/stepCircle"],function(e,r,i,s,f,c){Object.assign(e,window.SongqiPhotos.createAdjustmentStep(r,i,s,f,c))}),' +
        patched.slice(adjustmentEnd);
    }
    patched = patched.replace('function U(e){M=e;var t=new Image', 'function U(e){window.SongqiPhotos.showMemory(e);M=e;var t=new Image');
    patched = patched.replace('function z(e){f.trackPage({trackPage:"memory-view"})', 'function z(e){var revivalDirect=!!window.SONGQI_DIRECT_MEMORY;window.SONGQI_DIRECT_MEMORY=false;window.SongqiMemoryNavigation.opened(e);f.trackPage({trackPage:"memory-view"})');
    patched = patched.replace('d.fromTo(g,1,{opacity:0},{opacity:1,ease:"linear"}),d.to(b,0,{width:0}),d.to(b,.6,{delay:.4,width:348})',
      'd.fromTo(g,revivalDirect?0:1,{opacity:0},{opacity:1,ease:"linear"}),d.to(b,0,{width:0}),d.to(b,revivalDirect?0:.6,{delay:revivalDirect?0:.4,width:348})');
    patched = patched.replace('function Q(){history.replaceState&&history.replaceState(null,"",t.SITE_URL+"/"),D.dispatch()', 'function Q(){window.SongqiPhotos.closeMemory&&window.SongqiPhotos.closeMemory();window.SongqiMemoryNavigation.closed();history.replaceState&&history.replaceState(null,"",t.SITE_URL+"/"),D.dispatch()');
    patched = patched.replace('e.preShow=U,e.show=z,e.hide=Q,e.updateFading=Y', 'e.preShow=U,e.show=z,e.hide=Q,e.replace=function(t){U(t);O=t;history.replaceState(null,"",window.__REVIVAL_PUBLIC_MEMORY_PATH__(t));b[0].scrollpane.onResize();window.SongqiMemoryNavigation.opened(t)},e.updateFading=Y');
    patched = patched.replace('e.append("fileId",r.data.fileId),', 'e.append("fileId",r.data.fileId),r.data.photos&&r.data.photos.length&&e.append("photos",JSON.stringify(r.data.photos)),');
    // Retain the original noise field, geometry and transitions. Only replace
    // cyclic memory allocation and stale mesh/hover handling in the old renderer.
    patched = patched
      .replace('function A(){var e=l[""],t=e[d];return t||(d=0,t=e[0],S()),d++,t}',
        'function A(){var e=l[""],t=e[d];return t?(d++,t):(S(),null)}')
      .replace('e.takePost=A}', 'e.takePost=A,e.loadMorePosts=S}')
      .replace('var v=e.particles=[],m,g;',
        'var v=e.particles=[],m,g,revivalMap=window.__REVIVAL_CREATE_MEMORY_MAP_INDEX__(function(){return r.tagNamedPosts[""]||[]},function(){r.loadMorePosts()});')
      .replace('t=new n({type:"nav",visible:!0})', 't=new n({type:"nav",visible:!1})')
      .replace('function b(){var e=i.cameraPosition,t=i.lookAtPosition',
        'function b(){if(window.__REVIVAL_MEMORY_SEARCH_VISIBLE__()){for(var revivalSlot=0;revivalSlot<v.length;revivalSlot++)v[revivalSlot].visible=v[revivalSlot].interactive=!1;return []}var e=i.cameraPosition,t=i.lookAtPosition')
      .replace('D=v[C],D.hasMatch=!1,D.uniforms.fade.value',
        'D=v[C],D.hasMatch=D.visible=D.interactive=!1,D.uniforms.fade.value')
      .replace('N=B[C*4+2],D=B[C*4+3];if(!D){',
        'N=B[C*4+2],D=B[C*4+3];var revivalPost=revivalMap.atGrid(w,E);if(!revivalPost)continue;if(!D){')
      .replace('D.changePost(r.takePost())', 'D.changePost(revivalPost)')
      .replace('m.copy(D.position),m.sub(e)', 'D.visible=D.interactive=!0,m.copy(D.position),m.sub(e)')
      .replace('bt&&mt.unshift(bt);', 'bt&&!bt.visible&&(bt.onOut(),bt=null),bt&&mt.unshift(bt);')
      .replace('function N(t){if(e.visible)m=t,g||O();',
        'function N(t){t=window.__REVIVAL_UNIQUE_MAP_POSTS__(t);if(e.visible)m=t,g||O();');
    return patched
      .replace('s=n.SITE_URL+s,', 's=window.__REVIVAL_PUBLIC_SHARE_URL__(s),')
      .replace(
        'e.SITE_URL=e.BASE_URL+(LANG=="fr"?"":"/"+LANG),',
        'e.SITE_URL=e.BASE_URL,'
      )
      .replace(
        /t\.SITE_URL\+"\/memory\/"\+\(parseInt\(e\.id,10\)\+t\.POST_ID_OFFSET\)/g,
        '(window.__REVIVAL_PUBLIC_MEMORY_PATH__?window.__REVIVAL_PUBLIC_MEMORY_PATH__(e):t.SITE_URL+"/memory/"+(parseInt(e.id,10)+t.POST_ID_OFFSET))'
      )
      .replace(
        /"\/memory\/"\+\(parseInt\(O\.id,10\)\+t\.POST_ID_OFFSET\)/g,
        '(window.__REVIVAL_PUBLIC_MEMORY_PATH__?window.__REVIVAL_PUBLIC_MEMORY_PATH__(O):"/memory/"+(parseInt(O.id,10)+t.POST_ID_OFFSET))'
      )
      .replace(
        /"\/memory\/"\+\(parseInt\(u\.data\.id,10\)\+t\.POST_ID_OFFSET\)/g,
        '(window.__REVIVAL_PUBLIC_MEMORY_PATH__?window.__REVIVAL_PUBLIC_MEMORY_PATH__(u.data):"/memory/"+(parseInt(u.data.id,10)+t.POST_ID_OFFSET))'
      );
  }

  function installPatchedLegacyMain(node, parent, referenceNode, originalInsertBefore, originalAppendChild) {
    if (window.__REVIVAL_PATCHED_MAIN_LOADING__) return false;
    window.__REVIVAL_PATCHED_MAIN_LOADING__ = true;

    window.fetch(node.src, { credentials: "same-origin" })
      .then(function (response) {
        if (!response.ok) throw new Error("main_load_failed");
        return response.text();
      })
      .then(function (source) {
        var script = document.createElement("script");
        script.text = patchLegacyMainSource(source) + "\n//# sourceURL=" + node.src.split("#")[0];
        if (parent && referenceNode) {
          originalInsertBefore.call(parent, script, referenceNode);
        } else if (parent) {
          originalAppendChild.call(parent, script);
        } else {
          document.head.appendChild(script);
        }
        // The bundle releases its global jQuery with noConflict(). Resolve the
        // AMD instance after evaluation, including slow initial script loads.
        if (window.__REVIVAL_REQUIRE__) {
          window.__REVIVAL_REQUIRE__(["jquery"], function () { patchJqueryAjax(); });
        }
        completeScriptNode(node);
      })
      .catch(function () {
        node.setAttribute("data-revival-main-fallback", "true");
        if (parent && referenceNode) {
          originalInsertBefore.call(parent, node, referenceNode);
        } else if (parent) {
          originalAppendChild.call(parent, node);
        } else {
          document.head.appendChild(node);
        }
      });

    return true;
  }

  function parseAjaxPayload(text) {
    var match;
    try {
      return JSON.parse(text);
    } catch (error) {
      match = String(text || "").match(/^[\w$.]+\(([\s\S]*)\);?$/);
      if (match) return JSON.parse(match[1]);
      throw error;
    }
  }

  var searchFeedbackSequence = 0;
  var menuNavigationSequence = 0;
  document.addEventListener("click", function (event) {
    if (event.target.closest && event.target.closest(".nav-map-wrapper,.nav-search-item-close-btn")) {
      ++searchFeedbackSequence;
      ++menuNavigationSequence;
      showSearchFeedback("", null, false);
    }
  });
  // The legacy Add action clears the scene before the browser click bubbles,
  // and some touch devices never deliver that click. Pause at step entry.
  var currentSearch = null;
  function pauseSearchForDraft() {
    var previous = currentSearch;
    var navigation = ++menuNavigationSequence;
    if (!previous) return null;
    if (!previous.payload) ++searchFeedbackSequence;
    var sequence = searchFeedbackSequence;
    showSearchFeedback("", null, false);
    return function () {
      if (navigation !== menuNavigationSequence || sequence !== searchFeedbackSequence) return;
      if (!previous.payload?.posts?.length) return submitSearchFallback(previous.query);
      setSearchFallbackNav(previous.query);
      showSearchFeedback(previous.query, previous.payload, false, previous.paging);
      showLegacySearchResults({ data: previous.payload });
    };
  }

  function showSearchFeedback(query, payload, failed, paging) {
    if (window.SongqiVisits) window.SongqiVisits.search(Boolean(query));
    currentSearch = query ? { query: query, payload: payload, paging: paging } : null;
    var host = document.body;
    if (!host) return;
    var feedback = document.querySelector(".revival-search-feedback");
    if (!feedback) {
      feedback = document.createElement("div");
      feedback.className = "revival-search-feedback";
      feedback.setAttribute("role", "status");
      feedback.setAttribute("aria-live", "polite");
      host.appendChild(feedback);
    }
    var focusedPage = document.activeElement && feedback.contains(document.activeElement) && document.activeElement.getAttribute("data-page-step");
    feedback.replaceChildren();
    feedback.hidden = !query;
    if (!query) return;
    var lang = siteLanguage();
    if (failed) { feedback.textContent = lang === "fr" ? "Recherche indisponible. Réessayez." : lang === "zh" ? "搜索暂不可用，请重试。" : "Search unavailable. Please try again."; return; }
    if (!payload) { feedback.textContent = lang === "fr" ? "Recherche…" : lang === "zh" ? "搜索中…" : "Searching…"; return; }
    var count = payload.total == null ? (payload.posts || []).length : payload.total;
    var status = document.createElement("span");
    status.textContent = lang === "fr" ? count + " souvenir(s)" : lang === "zh" ? count + " 条回忆" : count + (count === 1 ? " memory found" : " memories found");
    if (paging && paging.pages) status.textContent += " · " + paging.page + "/" + paging.pages;
    feedback.appendChild(status);
    if (payload.posts && payload.posts[0]) {
      var first = payload.posts[0], link = document.createElement("a");
      link.href = window.__REVIVAL_PUBLIC_MEMORY_PATH__(first);
      link.textContent = (lang === "fr" ? "Ouvrir : " : lang === "zh" ? "打开：" : "Open: ") + String(first.title_text || first.name || query).slice(0, 55);
      feedback.appendChild(link);
    }
    if (paging) {
      var labels = lang === "fr" ? ["Précédent", "Suivant"] : lang === "zh" ? ["上一批", "下一批"] : ["Previous", "Next"];
      var nav = document.createElement("div");
      nav.className = "revival-search-pages";
      function pageButton(label, step, disabled) {
        var button = document.createElement("button");
        button.type = "button";
        button.textContent = label;
        button.disabled = disabled;
        button.setAttribute("data-page-step", String(step));
        button.__skipPreventDefault = true;
        button.addEventListener("click", function () { paging.move(step); });
        nav.appendChild(button);
      }
      pageButton(labels[0], -1, !paging.previous);
      pageButton(labels[1], 1, !paging.next);
      feedback.appendChild(nav);
      if (focusedPage) {
        var focusTarget = nav.querySelector('[data-page-step="' + focusedPage + '"]:enabled') || nav.querySelector("button:enabled");
        if (focusTarget) focusTarget.focus({ preventScroll: true });
      }
    }
  }

  function localApiAjax(settings) {
    var method = String(settings.type || settings.method || "GET").toUpperCase();
    var url = localApiUrl(settings.url);
    var path;
    var requestUrl;
    var requestOptions;
    var isUploadImageRequest;
    var releaseUploadImageInflight;
    var jqxhr;
    var aborted = false;
    var controller;

    if (!url) return null;
    path = new URL(url).pathname;
    if (
      !(
        (method === "GET" && /^\/api\/(?:search-posts|auto-complete-tags|related-post-count)(?:\/|$)/.test(path)) ||
        (method === "POST" && (path === "/api/upload-image" || path === "/api/post"))
      )
    ) {
      return null;
    }

    requestUrl = method === "GET" ? appendQueryData(url, settings.data) : url;
    var parsedRequest = new URL(requestUrl), searchQuery = parsedRequest.searchParams.get("tagName") || decodeURIComponent(path.replace(/^\/api\/search-posts\/?/, ""));
    var reportSearch = method === "GET" && path.indexOf("/api/search-posts") === 0 && !parsedRequest.searchParams.has("lastId");
    var feedbackSequence = reportSearch ? ++searchFeedbackSequence : 0;
    if (reportSearch) showSearchFeedback(searchQuery, null, false);

    requestOptions = {
      credentials: "same-origin",
      method: method
    };
    controller = new AbortController();
    requestOptions.signal = controller.signal;
    if (method !== "GET") requestOptions.body = settings.data || null;
    isUploadImageRequest = method === "POST" && path === "/api/upload-image";
    if (isUploadImageRequest) {
      uploadImageInFlight += 1;
      window.__REVIVAL_UPLOAD_REQUESTS__ = uploadImageInFlight;
      releaseUploadImageInflight = function () {
        if (uploadImageInFlight > 0) uploadImageInFlight -= 1;
        window.__REVIVAL_UPLOAD_REQUESTS__ = uploadImageInFlight;
      };
    }
    jqxhr = {
      abort: function () {
        if (aborted || jqxhr.readyState === 4) return;
        aborted = true;
        jqxhr.readyState = 0;
        controller.abort();
      },
      readyState: 1,
      input: { tagName: searchQuery || "" },
      status: 0
    };

    fetch(requestUrl, requestOptions)
      .then(function (response) {
        return response.text().then(function (text) {
          return {
            response: response,
            text: text,
            payload: parseAjaxPayload(text)
          };
        });
      })
      .then(function (result) {
        if (aborted || (reportSearch && feedbackSequence !== searchFeedbackSequence)) return;
        jqxhr.readyState = 4;
        jqxhr.status = result.response.status;
        jqxhr.responseText = result.text;
        jqxhr.responseJSON = result.payload;
        if (!result.response.ok) throw result;
        if (reportSearch && feedbackSequence === searchFeedbackSequence) showSearchFeedback(searchQuery, result.payload.data, false);
        if (settings.success) settings.success(result.payload, "success", jqxhr);
        if (settings.complete) settings.complete(jqxhr, "success");
      })
      .catch(function (error) {
        if (aborted || (reportSearch && feedbackSequence !== searchFeedbackSequence)) return;
        if (reportSearch && feedbackSequence === searchFeedbackSequence) showSearchFeedback(searchQuery, null, true);
        jqxhr.readyState = 4;
        jqxhr.status = error.response ? error.response.status : 0;
        jqxhr.responseJSON = error.payload || null;
        jqxhr.errorMsg = error.payload && error.payload.errorMsg || "unexpected";
        jqxhr.responseText = error.text || "";
        if (settings.error) settings.error(jqxhr, "error", error);
        if (settings.complete) settings.complete(jqxhr, "error");
      })
      .then(function () {
        if (releaseUploadImageInflight) releaseUploadImageInflight();
      });

    return jqxhr;
  }

  function completeScriptNode(node) {
    node.readyState = "complete";
    if (typeof node.onload === "function") node.onload();
    if (typeof node.onreadystatechange === "function") node.onreadystatechange();
  }

  function patchJqueryAjax() {
    var jq = legacyModule("jquery") || window.jQuery || window.$;
    if (!jq || !jq.ajax) return false;
    if (jq.ajax.__iRememberRevivalPatched) return true;

    var originalAjax = jq.ajax;
    jq.ajax = function (options) {
      var settings =
        typeof options === "string"
          ? { url: options }
          : options || {};
      var dataType = String(settings.dataType || "").toLowerCase();
      var payload = settings.url ? localSocialPayload(settings.url) : null;
      var localApiRequest = settings.url ? localApiAjax(settings) : null;

      if (localApiRequest) return localApiRequest;

      if (!payload) {
        if (
          isExternalUrl(settings.url) &&
          (dataType === "jsonp" ||
            dataType === "script" ||
            /(?:\?|&)callback=\?/.test(String(settings.url || "")))
        ) {
          window.setTimeout(function () {
            if (settings.error) settings.error({ status: 400 }, "error", "blocked_script_request");
            if (settings.complete) settings.complete({ status: 400 }, "error");
          }, 0);
          return {
            abort: function () {},
            readyState: 4,
            status: 400
          };
        }
        return originalAjax.apply(this, arguments);
      }

      window.setTimeout(function () {
        if (settings.success) settings.success(payload);
        if (settings.complete) settings.complete({ status: 200 }, "success");
      }, 120);

      return {
        abort: function () {},
        readyState: 4,
        status: 200
      };
    };
    jq.ajax.__iRememberRevivalPatched = true;
    return true;
  }

  function safeMergeValue(value, seen) {
    var key;
    var output;

    if (!value || typeof value !== "object") return value;
    if (value.nodeType || value === window || value === document) return value;

    seen = seen || [];
    if (seen.indexOf(value) !== -1) return value;
    seen.push(value);

    if (Object.prototype.toString.call(value) === "[object Array]") {
      output = [];
      for (var i = 0; i < value.length; i += 1) {
        output[i] = safeMergeValue(value[i], seen);
      }
      return output;
    }

    output = {};
    for (key in value) {
      if (!Object.prototype.hasOwnProperty.call(value, key)) continue;
      if (key === "__proto__" || key === "prototype" || key === "constructor") continue;
      output[key] = safeMergeValue(value[key], seen);
    }
    return output;
  }

  function patchLegacyJquerySecurity() {
    var jq = window.jQuery || window.$;
    if (!jq || jq.__iRememberSecurityPatched) return false;

    if (jq.extend && !jq.extend.__iRememberSecurityPatched) {
      var originalExtend = jq.extend;
      jq.extend = jq.fn.extend = function () {
        var args = Array.prototype.slice.call(arguments);
        if (args[0] === true) {
          for (var i = 1; i < args.length; i += 1) {
            args[i] = safeMergeValue(args[i], []);
          }
        }
        return originalExtend.apply(this, args);
      };
      jq.extend.__iRememberSecurityPatched = true;
    }

    if (jq.parseHTML && !jq.parseHTML.__iRememberSecurityPatched) {
      var originalParseHTML = jq.parseHTML;
      jq.parseHTML = function (html, context) {
        return originalParseHTML.call(this, html, context, false);
      };
      jq.parseHTML.__iRememberSecurityPatched = true;
    }

    jq.__iRememberSecurityPatched = true;
    return true;
  }

  function installJquerySecurityHook() {
    if (window.__REVIVAL_JQUERY_SECURITY_HOOKED__) return;
    window.__REVIVAL_JQUERY_SECURITY_HOOKED__ = true;

    ["jQuery", "$"].forEach(function (name) {
      var current = window[name];
      try {
        Object.defineProperty(window, name, {
          configurable: true,
          get: function () {
            return current;
          },
          set: function (value) {
            current = value;
            patchLegacyJquerySecurity();
          }
        });
      } catch (error) {
        current = window[name];
      }
    });
  }

  function jsonpCallbackName(url) {
    var match = String(url).match(/[?&](?:callback|jsonp)=([^&#]+)/);
    if (!match) return null;
    return decodeURIComponent(match[1]);
  }

  function isExternalScript(url) {
    if (!url) return false;
    try {
      return new URL(String(url), localOrigin()).origin !== localOrigin();
    } catch (error) {
      return true;
    }
  }

  function patchJsonpScriptInsertion() {
    if (window.__REVIVAL_SOCIAL_JSONP_PATCHED__) return true;
    var originalAppendChild = Node.prototype.appendChild;
    var originalInsertBefore = Node.prototype.insertBefore;

    function intercept(node, parent, referenceNode) {
      if (!node || !node.tagName || node.tagName.toLowerCase() !== "script") {
        return false;
      }

      if (
        isLegacyMainScript(node.src) &&
        !node.getAttribute("data-revival-main-fallback")
      ) {
        return installPatchedLegacyMain(
          node,
          parent,
          referenceNode,
          originalInsertBefore,
          originalAppendChild
        );
      }

      var blockedType = blockedExternalScriptType(node.src);
      if (blockedType) {
        window.setTimeout(function () {
          if (blockedType === "facebook") {
            ensureFacebookMock();
            if (typeof window.fbAsyncInit === "function") window.fbAsyncInit();
          }
          completeScriptNode(node);
        }, 0);
        return true;
      }

      var payload = node.src ? localSocialPayload(node.src) : null;
      if (!payload) {
        if (jsonpCallbackName(node.src) || isExternalScript(node.src)) {
          window.setTimeout(function () {
            completeScriptNode(node);
          }, 0);
          return true;
        }
        return false;
      }

      window.setTimeout(function () {
        var callbackName = jsonpCallbackName(node.src);
        if (callbackName && typeof window[callbackName] === "function") {
          window[callbackName](payload);
        }

        completeScriptNode(node);
      }, 120);

      return true;
    }

    Node.prototype.appendChild = function (node) {
      if (intercept(node, this, null)) return node;
      return originalAppendChild.apply(this, arguments);
    };

    Node.prototype.insertBefore = function (node) {
      if (intercept(node, this, arguments[1] || null)) return node;
      return originalInsertBefore.apply(this, arguments);
    };

    window.__REVIVAL_SOCIAL_JSONP_PATCHED__ = true;
    return true;
  }

  try {
    var assignedFacebookInit;
    Object.defineProperty(window, "fbAsyncInit", {
      configurable: true,
      get: function () {
        return assignedFacebookInit;
      },
      set: function (callback) {
        assignedFacebookInit = callback;
        window.setTimeout(function () {
          ensureFacebookMock();
          if (typeof callback === "function") callback();
        }, 0);
      }
    });
  } catch (error) {
    ensureFacebookMock();
  }

  var socialPatchAttempts = 0;
  ensureFacebookMock();
  patchJsonpScriptInsertion();

  var socialPatchTimer = window.setInterval(function () {
    socialPatchAttempts += 1;
    ensureFacebookMock();
    patchJsonpScriptInsertion();
    if (document.querySelector(".app.show")) {
      patchLegacyJquerySecurity();
      installJquerySecurityHook();
    }
    var patched = patchJqueryAjax();
    if (document.querySelector(".app.show") && patched) {
      window.clearInterval(socialPatchTimer);
      return;
    }

    if (socialPatchAttempts > 120) {
      window.clearInterval(socialPatchTimer);
    }
  }, 100);

  function siteLanguage() {
    // The server-rendered language and URL are authoritative, including a bare
    // route's configured default. A stale session preference must not override it.
    if (window.LANG === "fr" || window.LANG === "zh" || window.LANG === "en") return window.LANG;
    return languageFromLocation();
  }

  function normalizedLanguage(language) {
    language = String(language || "").toLowerCase();
    return language === "fr" || language === "zh" || language === "en" ? language : "en";
  }

  function defaultRouteLanguage(pathname) {
    var prefix = String(pathname || "/").split("/")[1];
    if (prefix === "fr" || prefix === "zh" || prefix === "en") return prefix;
    return normalizedLanguage(window.SONGQI_SITE_SETTINGS && window.SONGQI_SITE_SETTINGS.defaultLanguage);
  }

  function languageFromLocation() {
    var url = new URL(window.location.href);
    return normalizedLanguage(url.searchParams.get("ln") || defaultRouteLanguage(url.pathname));
  }

  function languageUrl(path, language) {
    var next = new URL(String(path), window.location.href);
    if (next.origin !== window.location.origin) return path;
    var normalized = normalizedLanguage(language);
    if (normalized === defaultRouteLanguage(next.pathname)) next.searchParams.delete("ln");
    else next.searchParams.set("ln", normalized);
    return next.pathname + next.search + next.hash;
  }

  function setPreferredLanguage(language) {
    var normalized = normalizedLanguage(language);
    window.LANG = normalized;
    window.history.replaceState(window.history.state, "", languageUrl(window.location.href, normalized));
    return normalized;
  }

  function isTouchDevice() {
    return (
      "ontouchstart" in window ||
      (window.matchMedia && window.matchMedia("(pointer: coarse)").matches)
    );
  }

  function setText(selector, text) {
    var element = document.querySelector(selector);
    if (element) element.textContent = text;
  }

  function setHtml(selector, html) {
    var element = document.querySelector(selector);
    if (element) element.innerHTML = html;
  }

  var tutorialInputMode = null;
  function applyInputModeText() {
    var copy = uiCopy[siteLanguage()] || uiCopy.en;
    var pages = document.querySelectorAll(".tutorial-page-text");
    var touch = tutorialInputMode ? tutorialInputMode !== "mouse" : isTouchDevice();
    document.documentElement.classList.toggle("touch-tutorial", touch);
    var mouseText = [copy.tutorialMoveMouse,
      siteLanguage() === "fr" ? "Faites défiler ou double-cliquez<br/>pour zoomer" : siteLanguage() === "zh" ? "滚动或双击<br/>放大" : '<span class="font-italic">Scroll or double click</span><br/>to zoom in',
      siteLanguage() === "fr" ? "Cliquez pour voir<br/>un souvenir" : siteLanguage() === "zh" ? "点击查看<br/>一段回忆" : '<span class="font-italic">Click to watch</span><br/>a memory'];
    var touchText = [copy.tutorialMoveTouch, copy.tutorialZoomTouch, copy.tutorialWatchTouch];
    pages.forEach(function (page, index) { page.innerHTML = (touch ? touchText : mouseText)[index]; });
    var hand = '<path d="M43 66V35a5 5 0 0 1 10 0v19-7a5 5 0 0 1 10 0v8-4a5 5 0 0 1 10 0v8-3a5 5 0 0 1 10 0v20c0 14-7 23-19 23-10 0-15-6-21-15L32 68c-4-6 3-11 7-6l4 4Z"/>';
    var marks = ['<path d="M27 40H9m0 0 6-6m-6 6 6 6M89 40h18m0 0-6-6m6 6-6 6"/>', '<path d="M35 23 18 6m0 0v10m0-10h10M86 88l17 17m0 0V95m0 10H93"/><circle cx="48" cy="29" r="12"/>', '<circle cx="48" cy="29" r="12"/><circle class="touch-tap-ring" cx="48" cy="29" r="21"/>'];
    document.querySelectorAll(".tutorial-page-icon").forEach(function (icon, index) {
      if (icon.querySelector(".touch-tutorial-icon")) return;
      icon.insertAdjacentHTML("beforeend", '<svg class="touch-tutorial-icon" viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + hand + marks[index] + '</svg>');
    });
  }
  document.addEventListener("pointerdown", function (event) {
    var mode = event.pointerType || "mouse";
    if (mode !== tutorialInputMode) { tutorialInputMode = mode; applyInputModeText(); }
  }, { passive: true });

  function applyLanguagePreference() {
    var language = siteLanguage();
    var copy = uiCopy[language] || uiCopy.en;
    var config = legacyModule("config");

    window.LANG = language;
    if (config) config.LANG = language;
    document.documentElement.lang = copy.htmlLang;
    document.documentElement.setAttribute("data-revival-language", language);

    setHtml(".header-description", copy.header);
    setText(".nav-search-text", copy.navSearch);
    setText(".nav-add-text", copy.navAdd);
    setText(".search-input-placeholder", copy.searchPlaceholder);
    setHtml(".add-steps-add-options-share-text", copy.shareMemory);
    setHtml(".add-steps-add-options-look-text", copy.lookMemory);
    setText(".add-steps-message-terms-i-accept-text", copy.acceptTerms);
    setText(".add-steps-message-terms-link", copy.termsLink);

    var notFound = document.querySelector(".search-not-found");
    if (notFound) {
      var searchOverlay = document.querySelector(".search");
      notFound.setAttribute("data-template", copy.searchNotFound);
      if (!searchOverlay || !searchOverlay.classList.contains("not-found")) {
        notFound.innerHTML = copy.searchNotFound.replace(/\{\{interpolation\}\}/g, "");
      }
    }

    var label = document.querySelector(".footer-link-lang-text");
    if (label && !closest(label, ".footer-content[data-managed-menu='true']")) {
      label.textContent = copy.footerLanguage;
    }
    Array.prototype.forEach.call(document.querySelectorAll(".footer-link-lang-item[data-id]"), function (item) {
      item.classList.toggle("selected", item.getAttribute("data-id") === language);
    });
    applyInputModeText();
  }

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fetchJson(url, signal) {
    if (!window.fetch) return Promise.reject(new Error("fetch_unavailable"));
    return window.fetch(url, { credentials: "same-origin", signal: signal }).then(function (response) {
      return response.json().then(function (payload) {
        if (!response.ok || !payload || payload.success === false) {
          throw new Error(payload && (payload.message || payload.errorMsg) || "request_failed");
        }
        return payload.data;
      });
    });
  }

  function setLegacyModalOpen(open, focusSelector) {
    var root = document.documentElement;
    if (open) {
      if (!window.I_REMEMBER_REVIVAL.preModalFocus) {
        window.I_REMEMBER_REVIVAL.preModalFocus = document.activeElement;
      }
      root.classList.add("revival-modal-open");
      window.setTimeout(function () {
        var target = focusSelector ? document.querySelector(focusSelector) : null;
        if (target && target.focus) target.focus();
      }, 0);
      return;
    }

    root.classList.remove("revival-modal-open");
    if (
      window.I_REMEMBER_REVIVAL.preModalFocus &&
      window.I_REMEMBER_REVIVAL.preModalFocus.focus
    ) {
      window.I_REMEMBER_REVIVAL.preModalFocus.focus();
    }
    window.I_REMEMBER_REVIVAL.preModalFocus = null;
  }

  function desktopCardLayout(width, height, headerHeight, footerHeight, aspectRatio) {
    var availableHeight = height - headerHeight - footerHeight - 32;
    var ratio = Number(aspectRatio) > 0 && isFinite(aspectRatio) ? Number(aspectRatio) : 1;
    var imageHeight = Math.min(600, availableHeight, Math.min(900, width - 348 - 48) / ratio);
    if (imageHeight <= 0) return null;
    return {
      imageWidth: imageHeight * ratio,
      imageHeight: imageHeight,
      top: headerHeight + 16 + (availableHeight - imageHeight) / 2
    };
  }

  function installDesktopCardFit() {
    var app = document.querySelector(".app");
    var header = document.querySelector(".header");
    var footer = document.querySelector(".footer");
    if (!app || !header || !footer || app.__revivalCardFitReady) return;
    app.__revivalCardFitReady = true;
    var frame = 0;
    var lastSize = "";
    var photo = document.querySelector(".post-2d-img");
    var photoSource = "";
    function update() {
      frame = 0;
      var layout = desktopCardLayout(app.clientWidth, app.clientHeight, header.offsetHeight, footer.offsetHeight, 1);
      if (!layout) return;
      var sizeKey = layout.imageWidth + ":" + layout.imageHeight + ":" + layout.top;
      if (sizeKey === lastSize) return;
      lastSize = sizeKey;
      app.style.setProperty("--revival-card-image-width", layout.imageWidth + "px");
      app.style.setProperty("--revival-card-image-height", layout.imageHeight + "px");
      app.style.setProperty("--revival-card-top", layout.top + "px");
      app.classList.add("revival-card-fit");
      var content = document.querySelector(".post-2d-content-wrapper");
      if (content && content.offsetParent && content.scrollpane) content.scrollpane.onResize();
    }
    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(update);
    }
    if (window.ResizeObserver) {
      var observer = new ResizeObserver(schedule);
      [app, header, footer].forEach(function (element) { observer.observe(element); });
    }
    function readPhotoSize() {
      var background = photo.style.backgroundImage;
      if (background === photoSource) return;
      photoSource = background;
      var match = background.match(/^url\(["']?(.*?)["']?\)$/);
      if (!match) return;
      var requestedSource = background;
      var image = new Image();
      image.onload = function () {
        // A previous memory can finish loading after a new one was opened.
        if (photoSource !== requestedSource || !image.naturalWidth || !image.naturalHeight) return;
        app.style.setProperty("--revival-photo-ratio", "1");
        schedule();
      };
      image.src = match[1];
    }
    if (photo) {
      new MutationObserver(readPhotoSize).observe(photo, { attributes: true, attributeFilter: ["style"] });
      readPhotoSize();
    }
    window.addEventListener("resize", schedule, { passive: true });
    update();
  }

  function installMobileViewportSupport() {
    var viewport = window.visualViewport;
    var root = document.documentElement;
    if (window.I_REMEMBER_REVIVAL.mobileViewportReady) return;
    window.I_REMEMBER_REVIVAL.mobileViewportReady = true;
    var frame = 0;

    function update() {
      frame = 0;
      // Pinch zoom reduces the visual viewport too; it must not be mistaken
      // for a software keyboard or resize the scene under the user's fingers.
      var unzoomed = !viewport || Math.abs((viewport.scale || 1) - 1) < 0.05;
      var height = viewport && unzoomed ? viewport.height : window.innerHeight;
      var offset = viewport && unzoomed ? viewport.offsetTop : 0;
      var focused = document.activeElement;
      var editing = focused && (focused.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(focused.tagName));
      root.style.setProperty("--revival-visual-viewport-height", height + "px");
      root.style.setProperty("--revival-visual-viewport-offset", offset + "px");
      root.classList.toggle(
        "revival-keyboard-open",
        Boolean(viewport && unzoomed && editing && window.innerHeight - height > 120)
      );
    }
    function scheduleUpdate() {
      if (!frame) frame = window.requestAnimationFrame(update);
    }

    update();
    if (viewport) {
      viewport.addEventListener("resize", scheduleUpdate, { passive: true });
      viewport.addEventListener("scroll", scheduleUpdate, { passive: true });
    }
    window.addEventListener("resize", scheduleUpdate, { passive: true });
    window.addEventListener("orientationchange", scheduleUpdate, { passive: true });
    document.addEventListener("focusin", scheduleUpdate, true);
    document.addEventListener("focusout", scheduleUpdate, true);
  }

  function installImeCompositionSupport() {
    Array.prototype.forEach.call(
      document.querySelectorAll("[contenteditable]:not([contenteditable='false'])"),
      function (element) {
        var composing = false;
        var pendingCommit = false;
        if (element.getAttribute("data-revival-ime-ready") === "true") return;
        element.setAttribute("data-revival-ime-ready", "true");

        element.addEventListener("compositionstart", function () {
          composing = true;
          pendingCommit = false;
          element.setAttribute("data-revival-composing", "true");
        }, true);

        element.addEventListener("compositionend", function () {
          composing = false;
          pendingCommit = true;
          element.removeAttribute("data-revival-composing");
          window.setTimeout(function () {
            var inputEvent;
            if (!pendingCommit) return;
            pendingCommit = false;
            inputEvent = new Event("input", { bubbles: true });
            inputEvent.revivalCompositionCommit = true;
            element.dispatchEvent(inputEvent);
          }, 0);
        }, true);

        element.addEventListener("input", function (event) {
          if (composing || event.isComposing) {
            event.stopImmediatePropagation();
            return;
          }
          if (pendingCommit) pendingCommit = false;
        }, true);

        ["keydown", "keypress", "keyup"].forEach(function (type) {
          element.addEventListener(type, function (event) {
            if (!composing && !event.isComposing && event.keyCode !== 229) return;
            event.stopImmediatePropagation();
          }, true);
        });
      }
    );
  }

  function exitLegacySearch() {
    ++searchFeedbackSequence;
    showSearchFeedback("", null, false);
    var ui = legacyModule("uiController"), scene = legacyModule("scene3dController");
    var field = document.querySelector(".search-input");
    if (field) field.blur();
    if (ui) ui.hideSearch();
    if (scene) scene.enableControl();
  }

  function installLegacySearchState() {
    var search = document.querySelector(".search");
    var notFound = document.querySelector(".search-not-found");
    var observer;
    if (!search || window.I_REMEMBER_REVIVAL.searchStateReady) return;
    window.I_REMEMBER_REVIVAL.searchStateReady = true;

    function update() {
      var style = window.getComputedStyle(search);
      var visible = style.display !== "none" && parseFloat(style.opacity || "1") > 0.02;
      document.documentElement.classList.toggle("revival-search-open", visible);
      if (notFound) {
        var hasNoResults = search.classList.contains("not-found");
        notFound.hidden = !hasNoResults;
        notFound.setAttribute("aria-hidden", hasNoResults ? "false" : "true");
      }
    }

    observer = new MutationObserver(update);
    observer.observe(search, { attributes: true, attributeFilter: ["class", "style"] });
    update();
  }

  function showMobileMapHint() {
    var copy;
    var hint;
    if (!isTouchDevice() || window.innerWidth > 760) return;
    copy = uiCopy[siteLanguage()] || uiCopy.en;
    hint = document.querySelector(".revival-mobile-map-hint");
    if (!hint) {
      hint = document.createElement("div");
      hint.className = "revival-mobile-map-hint";
      hint.setAttribute("role", "status");
      hint.setAttribute("aria-live", "polite");
      document.body.appendChild(hint);
    }
    hint.textContent = copy.mobileMapHint;
    hint.classList.remove("is-visible");
    window.requestAnimationFrame(function () {
      hint.classList.add("is-visible");
    });
    window.clearTimeout(window.I_REMEMBER_REVIVAL.mobileMapHintTimer);
    window.I_REMEMBER_REVIVAL.mobileMapHintTimer = window.setTimeout(function () {
      hint.classList.remove("is-visible");
    }, 5200);
  }

  function installMobileMapHint() {
    if (window.I_REMEMBER_REVIVAL.mobileMapHintReady) return;
    window.I_REMEMBER_REVIVAL.mobileMapHintReady = true;
    document.addEventListener("click", function (event) {
      if (!closest(event.target, ".add-steps-add-options-look")) return;
      window.setTimeout(showMobileMapHint, 350);
    }, true);
  }

  function setTermsVisible(visible) {
    var terms = document.querySelector(".terms");
    var wrapper = document.querySelector(".terms-wrapper");
    if (!terms || !wrapper) return;

    var transform = transformProperty();
    installPanelResizers();
    if (visible) {
      terms.style.display = "block";
      wrapper.style[transform] = "translate3d(0,0,0)";
      setLegacyModalOpen(true, ".terms-close-btn");
      return;
    }

    wrapper.style[transform] = hiddenPanelTransform(wrapper);
    window.setTimeout(function () {
      terms.style.display = "none";
      setLegacyModalOpen(false);
    }, 350);
  }

  function ensureManagedMenuStyles() {
    if (document.getElementById("revival-managed-menu-styles")) return;
    var style = document.createElement("style");
    style.id = "revival-managed-menu-styles";
    style.textContent = [
      ".footer-content[data-managed-menu='true']>.footer-link-donate:not(.footer-managed-item),.footer-content[data-managed-menu='true']>.footer-link-terms:not(.footer-managed-item),.footer-content[data-managed-menu='true']>.footer-link-credits:not(.footer-managed-item){display:none!important}",
      ".footer-content[data-managed-menu='true']>.footer-managed-item{display:block!important;float:right!important;white-space:nowrap}",
      ".footer-content[data-managed-menu='true']>.footer-sound-btn:not(.footer-managed-item),.footer-content[data-managed-menu='true']>.footer-share:not(.footer-managed-item),.footer-content[data-managed-menu='true']>.footer-logo-wrapper:not(.footer-managed-item),.footer-content[data-managed-menu='true']>.footer-link-lang:not(.footer-managed-item){display:none!important}",
      ".footer-menu-group{position:relative;cursor:pointer}.footer-menu-group-list{display:none;position:absolute;bottom:18px;right:0;min-width:150px;padding:8px 0;text-align:right}.footer-menu-group.is-open .footer-menu-group-list{display:grid;gap:6px}@media(hover:hover){.footer-menu-group:hover .footer-menu-group-list{display:grid;gap:6px}}.footer-menu-group-list .footer-managed-item{display:block!important}",
      ".footer[data-managed-menu='true']>.footer-link-donate:not(.footer-managed-item),.footer[data-managed-menu='true']>.footer-link-terms:not(.footer-managed-item),.footer[data-managed-menu='true']>.footer-link-credits:not(.footer-managed-item){display:none!important}",
      ".footer[data-managed-menu='true']>.footer-managed-item{display:block!important}",
      ".revival-menu-memory{position:fixed;inset:0;z-index:40;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.36);pointer-events:auto}",
      ".revival-menu-memory.is-visible{display:flex}",
      ".revival-menu-card{width:min(620px,calc(100vw - 44px));max-height:calc(100vh - 120px);display:grid;grid-template-columns:220px minmax(0,1fr);border:1px solid rgba(255,255,255,.2);background:rgba(0,0,0,.92);color:white;box-shadow:0 22px 70px rgba(0,0,0,.72);transform:translate3d(0,16px,0) scale(.98);opacity:0;transition:opacity .42s linear,transform .42s ease}",
      ".revival-menu-memory.is-visible .revival-menu-card{opacity:1;transform:scale(1)}",
      ".revival-menu-image{min-height:286px;background:#151515 center/cover;border-right:1px solid rgba(255,255,255,.14)}",
      ".revival-menu-body{padding:28px;overflow:auto}",
      ".revival-menu-body h2{font-family:'ITC Century W01 Bold',Georgia,serif;font-size:28px;line-height:1.12;margin:0 0 14px}",
      ".revival-menu-body p{font-family:'ITC Century W01 Book',Georgia,serif;color:rgba(255,255,255,.68);line-height:1.68;margin:0 0 16px}",
      ".revival-menu-full{display:none;border-top:1px solid rgba(255,255,255,.16);margin-top:18px;padding-top:18px}",
      ".revival-menu-memory.is-expanded .revival-menu-full{display:block}",
      ".revival-menu-actions{display:flex;gap:12px;flex-wrap:wrap;margin-top:20px}",
      ".revival-menu-actions button,.revival-menu-actions a{border:1px solid rgba(255,255,255,.24);border-radius:999px;background:transparent;color:white;cursor:pointer;font:12px Helvetica,Arial,sans-serif;min-height:36px;padding:0 16px;text-decoration:none;text-transform:uppercase}",
      ".revival-menu-close{position:absolute;right:22px;top:18px;border:0;background:transparent;color:white;cursor:pointer;font-size:30px;line-height:1;opacity:.72}",
      "html{--revival-panel-width:332px}",
      ".terms-wrapper,.credit-wrapper{width:var(--revival-panel-width,332px)!important;max-width:calc(100vw - 24px)!important;background:#000!important}",
      ".credit-wrapper{overflow-y:auto!important}",
      ".terms-close-btn,.credit-close-btn{position:absolute!important;top:18px!important;margin:0!important;z-index:3}",
      ".terms-close-btn{left:-16px!important}",
      ".credit-close-btn{left:18px!important}",
      ".terms-wrapper .scroll-move-container{left:34px!important;width:calc(100% - 68px)!important;padding-top:58px!important}",
      ".terms-wrapper .scroll-indicator-wrapper{width:6px!important;background:#1e1e1e!important}",
      ".terms-wrapper .scroll-indicator{border-radius:4px;background:#5f5f5f!important}",
      ".credit-wrapper .bss-inner{padding:86px 34px 34px!important;text-align:left!important}",
      ".credit-title,.credit-item,.credit-item-text{max-width:100%!important}",
      ".revival-panel-resize{position:absolute;left:0;top:0;width:12px;height:100%;cursor:ew-resize;z-index:2}",
      "html.is-touch-device .base-3d-container{touch-action:none}",
      ".revival-mobile-map-hint{position:fixed;z-index:35;left:50%;bottom:calc(22px + env(safe-area-inset-bottom));max-width:calc(100% - 32px);border:1px solid rgba(255,255,255,.26);border-radius:999px;background:rgba(8,9,11,.9);color:#fff;font:16px/1.35 Helvetica,Arial,sans-serif;padding:12px 16px;text-align:center;transform:translate3d(-50%,12px,0);opacity:0;pointer-events:none;transition:opacity .22s linear,transform .22s ease;white-space:nowrap}",
      ".revival-mobile-map-hint.is-visible{opacity:1;transform:translate3d(-50%,0,0)}",
      "html.revival-empty-memory .add-steps-add-options-share:not([hidden]) + .add-steps-add-options-look,html.revival-empty-memory .nav-map-wrapper{display:none!important;pointer-events:none!important}",
      "@media(max-width:760px),(max-width:1024px) and (max-height:500px){.header-description{display:none!important}.header-logo{left:22px!important;top:28px!important;transform:scale(.72)!important;transform-origin:left top!important}.header-fade-container{right:16px!important;top:12px!important;transform:scale(.76)!important;transform-origin:right top!important}.nav{left:8px!important;width:72px!important;margin-top:-78px!important}.nav-map-wrapper{left:0!important;width:62px!important;height:62px!important;margin:8px 0 8px auto!important}.nav-map-btn{width:62px!important;height:62px!important}.nav-search-wrapper,.nav-add-wrapper{margin:8px 0 8px auto!important}.nav-text,.nav-search-item{left:52px!important}.search-center-wrapper{left:20px!important;right:20px!important;width:auto!important;margin-left:0!important;margin-top:-58px!important}.search-input-wrapper,.search-line{width:100%!important}.search-input,.search-input-placeholder{font-size:50px!important;line-height:58px!important;max-width:100%!important;white-space:nowrap!important}.search-not-found{left:0!important;width:100%!important;font-size:15px!important;line-height:22px!important}.search-btn{right:0!important}.footer{height:132px!important}.footer-content{height:132px!important;display:flex!important;align-items:flex-end!important;justify-content:flex-end!important;gap:8px 12px!important;flex-wrap:wrap!important;padding:0 16px 18px 16px!important}.footer-content>*{float:none!important;margin:0!important}.footer-logo-wrapper{order:20;width:46px!important;height:54px!important}.footer-share,.footer-sound-btn{width:24px!important;height:24px!important}.footer-link-item{font-size:9px!important;line-height:14px!important;white-space:nowrap!important}.footer-link-lang-list{bottom:18px!important}.terms-wrapper,.credit-wrapper{width:100vw!important;max-width:100vw!important}.revival-panel-resize{display:none!important}}",
      ".nav{left:0!important;width:100px!important;margin-top:-100px!important}",
      ".nav-map-wrapper{left:19px!important;width:92px!important;height:92px!important;margin:12px 0 12px auto!important}",
      ".nav-map-btn{width:92px!important;height:92px!important}",
      ".nav-search-wrapper,.nav-add-wrapper{clear:none!important;width:49px!important;height:46px!important;margin:12px 0 12px auto!important}",
      ".nav-text,.nav-search-item{left:55px!important}",
      "@media(max-width:720px){.revival-menu-card{grid-template-columns:1fr;max-height:calc(100vh - 80px)}.revival-menu-image{min-height:190px;border-right:0;border-bottom:1px solid rgba(255,255,255,.18)}.revival-menu-body{padding:22px}.revival-menu-body h2{font-size:25px}}",
      "html,body{width:100%;max-width:100%;overflow-x:clip;-webkit-text-size-adjust:100%;text-size-adjust:100%;overscroll-behavior-x:none}",
      "html.revival-modal-open,html.revival-modal-open body{overflow:hidden!important}",
      "body{min-width:320px;min-height:100svh}",
      ".app{top:var(--revival-visual-viewport-offset,0);height:var(--revival-visual-viewport-height,100dvh)!important;min-height:var(--revival-visual-viewport-height,100svh)!important}",
      "input,textarea,select,[contenteditable]:not([contenteditable='false']){font-size:max(16px,1em)}",
      "button,a,[role='button'],label[for]{touch-action:manipulation}",
      "[role='button']:focus-visible,a:focus-visible,button:focus-visible{outline:3px solid rgba(255,255,255,.92)!important;outline-offset:4px!important}",
      ".revival-menu-memory{top:var(--revival-visual-viewport-offset,0);height:var(--revival-visual-viewport-height,100dvh);padding:max(12px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left));box-sizing:border-box}",
      ".revival-menu-card{width:min(620px,100%);max-height:100%}",
      ".revival-menu-body,.credit-wrapper,.terms-wrapper{overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y pinch-zoom}",
      ".revival-menu-actions button,.revival-menu-actions a{min-height:44px;font-size:16px}",
      ".revival-menu-close{display:grid;width:44px;height:44px;place-items:center;right:max(8px,env(safe-area-inset-right));top:max(8px,env(safe-area-inset-top))}",
      ".terms-close-btn,.credit-close-btn{min-width:44px!important;min-height:44px!important}",
      "@media(max-width:760px),(max-width:1024px) and (max-height:500px){.tutorials{pointer-events:none!important}.base-3d-container,.base-3d-container canvas{touch-action:none!important}.header-logo{top:calc(20px + env(safe-area-inset-top))!important;left:max(18px,env(safe-area-inset-left))!important}.header-fade-container{top:calc(8px + env(safe-area-inset-top))!important;right:max(12px,env(safe-area-inset-right))!important}.nav{left:max(8px,env(safe-area-inset-left))!important}.nav-search-wrapper,.nav-add-wrapper,.search-btn,.circle-btn,[role='button']{min-width:44px;min-height:44px}.search-btn{width:44px!important;height:44px!important;top:57px!important}.search-hint{display:inline-flex;min-height:44px;align-items:center;padding:0 8px;font-size:16px}.footer{height:calc(132px + env(safe-area-inset-bottom))!important}.footer-content{height:calc(132px + env(safe-area-inset-bottom))!important;padding:0 max(16px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left))!important}.footer-content>.footer-managed-item,.footer-link-item{display:inline-flex!important;min-height:44px;align-items:center;padding:0 6px;font-size:16px!important;line-height:20px!important}.footer-share,.footer-sound-btn,.add-steps-congrats-share{display:inline-flex!important;width:44px!important;height:44px!important;align-items:center;justify-content:center}.footer-link-lang-list,.footer-menu-group-list{bottom:44px!important}.terms-wrapper,.credit-wrapper{width:100%!important;max-width:100%!important;padding-bottom:env(safe-area-inset-bottom);box-sizing:border-box}.add-steps-back-btn,.add-steps-validate-btn,.add-steps-message-terms{min-height:44px;font-size:16px!important}.add-steps-message-terms{display:flex;align-items:center;justify-content:center;white-space:normal}.revival-menu-body p{font-size:16px}.revival-menu-image{min-height:150px}.revival-menu-body{padding:20px}.revival-menu-body h2{font-size:24px}.revival-mobile-map-hint{white-space:normal}}",
      "html.revival-keyboard-open .header,html.revival-keyboard-open .footer{opacity:0!important;pointer-events:none!important}",
      "html.revival-keyboard-open .search-center-wrapper{margin-top:-42px!important}",
      "@media(prefers-reduced-motion:reduce){*,*::before,*::after{scroll-behavior:auto!important;animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}.revival-menu-card{transform:none!important}}"
    ].join("");
    document.head.appendChild(style);
  }

  function footerItemElement(item) {
    var element;
    if (item.type === "EXTERNAL") {
      element = document.createElement("a");
      element.href = item.url || "#";
      if (item.opensNewTab) {
        element.target = "_blank";
        element.rel = "noopener noreferrer";
      }
    } else {
      element = document.createElement("div");
      element.tabIndex = 0;
      element.setAttribute("role", "button");
    }

    element.className = "footer-link-item footer-fade-item footer-managed-item";
    element.textContent = item.label;
    element.setAttribute("data-menu-id", item.id);
    element.setAttribute("data-menu-type", item.type);
    element.setAttribute("data-menu-label", item.label);
    if (item.type === "SEARCH") element.setAttribute("data-menu-target", item.targetValue || item.label);
    element.setAttribute("data-managed-generated", "true");
    return element;
  }

  function footerGroupElement(item, children) {
    var group = footerItemElement(item);
    var list = document.createElement("div");
    group.className += " footer-menu-group";
    group.setAttribute("aria-haspopup", "true");
    group.setAttribute("aria-expanded", "false");
    list.className = "footer-menu-group-list";
    children.forEach(function (child) { list.appendChild(footerItemElement(child)); });
    group.appendChild(list);
    return group;
  }

  function renderManagedFooter(items) {
    ensureManagedMenuStyles();
    var footer = document.querySelector(".footer-content");
    var footerShell = document.querySelector(".footer");
    var language = document.querySelector(".footer-link-lang");
    if (!footer || !language || !items) return;
    footer.setAttribute("data-managed-menu", "true");
    if (footerShell) footerShell.setAttribute("data-managed-menu", "true");

    Array.prototype.forEach.call(
      footer.querySelectorAll("[data-managed-generated='true']"),
      function (node) {
        node.parentNode.removeChild(node);
      }
    );

    Array.prototype.forEach.call(
      footer.querySelectorAll(".footer-sound-btn,.footer-share,.footer-logo-wrapper,.footer-link-lang"),
      function (node) {
        node.classList.remove("footer-managed-item");
        node.style.display = "none";
      }
    );

    Array.prototype.forEach.call(
      footer.querySelectorAll(".footer-link-donate,.footer-link-terms,.footer-link-credits"),
      function (node) {
        node.style.display = "none";
      }
    );

    // Keep the legacy DOM anchor for footer ordering, without exposing a
    // language control in the public interface. Language routes remain supported.
    language.hidden = true;
    language.setAttribute("aria-hidden", "true");
    language.style.display = "none";

    var fixedTypes = { SOUND: ".footer-sound-btn", SHARE: ".footer-share", LOGO: ".footer-logo-wrapper" };
    Object.keys(fixedTypes).forEach(function (type) {
      if (!items.some(function (item) { return item.type === type && !item.parentId; })) return;
      Array.prototype.forEach.call(footer.querySelectorAll(fixedTypes[type]), function (node) {
        node.style.display = "";
        node.classList.add("footer-managed-item");
      });
    });

    var managed = items.filter(function (item) {
      return ["LANGUAGE", "SOUND", "SHARE", "LOGO"].indexOf(item.type) === -1 && !item.parentId;
    });
    var anchor = language;
    for (var i = managed.length - 1; i >= 0; i -= 1) {
      var children = items.filter(function (item) { return item.parentId === managed[i].id || item.parentId === managed[i].uid; });
      var element = managed[i].type === "GROUP" ? footerGroupElement(managed[i], children) : footerItemElement(managed[i]);
      footer.insertBefore(element, anchor.nextSibling);
      anchor = element;
    }
  }

  function showFooterSearchToken(label) {
    var wrapper = document.querySelector(".nav-search-wrapper");
    var item = document.querySelector(".nav-search-item");
    var text = document.querySelector(".nav-search-item-text");
    var line = document.querySelector(".nav-search-item-line");
    if (!wrapper || !item || !text || !line) return;
    wrapper.classList.add("has-item");
    item.style.display = "block";
    item.style.opacity = "1";
    text.textContent = label;
    line.style.width = item.offsetWidth + "px";
  }

  function legacyModule(name) {
    var runtimeRequire = window.__REVIVAL_REQUIREJS__ || window.requirejs;
    return runtimeRequire && runtimeRequire._defined
      ? runtimeRequire._defined[name]
      : null;
  }

  function ensureIntroFastForwardStyles() {
    if (document.getElementById("revival-intro-fast-forward-styles")) return;
    var style = document.createElement("style");
    style.id = "revival-intro-fast-forward-styles";
    style.textContent = [
      "html.is-intro-fast-forward .preloader{cursor:pointer}",
      "html.is-intro-fast-forward .preloader .preloader-text-line{display:none!important;opacity:0!important}",
      "html.is-intro-fast-forward .preloader[data-fast-forward-phase='first'] .preloader-text-line-1,html.is-intro-fast-forward .preloader[data-fast-forward-phase='first'] .preloader-text-line-2{display:block!important;opacity:.5!important}",
      "html.is-intro-fast-forward .preloader[data-fast-forward-phase='second'] .preloader-text-line-3,html.is-intro-fast-forward .preloader[data-fast-forward-phase='second'] .preloader-text-line-4{display:block!important;opacity:.5!important}",
      "html.is-intro-fast-forward-complete .preloader{display:none!important}"
    ].join("");
    document.head.appendChild(style);
  }

  function elementIsVisible(element) {
    var rect;
    var style;
    if (!element) return false;
    style = window.getComputedStyle ? window.getComputedStyle(element) : element.style;
    if (style.display === "none" || style.visibility === "hidden") return false;
    rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function preloaderIsActive() {
    var preloader = document.querySelector(".preloader");
    return elementIsVisible(preloader) && !window.I_REMEMBER_REVIVAL.introFastForwardComplete;
  }

  function setIntroFastForwardPhase(phase) {
    var preloader = document.querySelector(".preloader");
    if (!preloader) return;
    preloader.setAttribute("data-fast-forward-phase", phase);
  }

  function legacyAssetsReadyForIntroExit() {
    var config = legacyModule("config");
    var preloader = legacyModule("preloaderController");
    if (!config || !preloader || !preloader.getLoadedItemByURL) return false;
    return !!preloader.getLoadedItemByURL(config.uiAssetPath);
  }

  function runLegacyIntroAppInit() {
    var ui = legacyModule("uiController");
    if (!ui || typeof ui._appInitFunc !== "function") return false;
    if (!legacyAssetsReadyForIntroExit()) return false;
    ui._appInitFunc();
    return true;
  }

  function introReadyForExit() {
    if (!document.querySelector(".app.show")) return false;
    if (window.I_REMEMBER_REVIVAL.introAppInitialized) return true;
    return (
      elementIsVisible(document.querySelector(".add-steps-add-options")) ||
      elementIsVisible(document.querySelector(".post-2d"))
    );
  }

  function completeIntroFastForward() {
    var preloader = document.querySelector(".preloader");
    if (window.I_REMEMBER_REVIVAL.introFastForwardComplete) return;
    window.I_REMEMBER_REVIVAL.introFastForwardComplete = true;
    document.documentElement.classList.remove("is-intro-fast-forward");
    document.documentElement.classList.add("is-intro-fast-forward-complete");
    document.documentElement.setAttribute("data-intro-fast-forward", "complete");
    if (preloader) {
      preloader.removeAttribute("data-fast-forward-phase");
      preloader.style.display = "none";
    }
  }

  function pollIntroFastForward(startTime) {
    if (!window.I_REMEMBER_REVIVAL.introFastForward) return;

    if (runLegacyIntroAppInit() && introReadyForExit()) {
      completeIntroFastForward();
      return;
    }

    if (+(new Date()) - startTime > 12000) return;
    window.setTimeout(function () {
      pollIntroFastForward(startTime);
    }, 80);
  }

  function startIntroFastForward() {
    if (window.I_REMEMBER_REVIVAL.introFastForward || !preloaderIsActive()) return false;
    window.I_REMEMBER_REVIVAL.introFastForward = true;
    ensureIntroFastForwardStyles();
    document.documentElement.classList.add("is-intro-fast-forward");
    document.documentElement.setAttribute("data-intro-fast-forward", "requested");
    setIntroFastForwardPhase("first");
    window.setTimeout(function () {
      setIntroFastForwardPhase("second");
    }, 220);
    window.setTimeout(function () {
      pollIntroFastForward(+(new Date()));
    }, 560);
    return true;
  }

  function installIntroFastForward() {
    function handlePointer(event) {
      if (event.type !== "keydown" && !closest(event.target, ".preloader")) return;
      if (!startIntroFastForward()) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.stopImmediatePropagation) event.stopImmediatePropagation();
    }

    document.addEventListener("click", handlePointer, true);
    document.addEventListener("touchstart", handlePointer, true);
    document.addEventListener(
      "keydown",
      function (event) {
        if (event.key !== "Enter" && event.key !== " ") return;
        handlePointer(event);
      },
      true
    );
  }

  function showLegacySearchResults(payload) {
    var scene = legacyModule("scene3dController");
    var ui = legacyModule("uiController");
    var posts = [];
    if (payload && payload.post) posts.push(payload.post);
    if (!posts.length && payload && payload.data && payload.data.posts) {
      posts = payload.data.posts;
    }
    if (!posts.length && payload && payload.results) posts = payload.results;
    if (!scene || !scene.showSearchedPosts || !posts.length) return false;
    if (ui && ui.hidePost2d) ui.hidePost2d();
    var Post = legacyModule("posts/Post");
    if (!Post) return false;
    posts = posts.map(function (post) { var item = post.preloadThumb ? post : new Post(post); if (!item.isThumbStartLoading) item.preloadThumb(); return item; });
    scene.showSearchedPosts(posts);
    return true;
  }

  function hideFooterSearchToken() {
    var wrapper = document.querySelector(".nav-search-wrapper");
    var item = document.querySelector(".nav-search-item");
    if (wrapper) wrapper.classList.remove("has-item");
    if (item) item.style.opacity = "0";
  }

  function ensureMenuMemoryOverlay() {
    ensureManagedMenuStyles();
    var overlay = document.querySelector(".revival-menu-memory");
    if (overlay) return overlay;

    overlay = document.createElement("div");
    overlay.className = "revival-menu-memory";
    if (document.querySelector(".app[data-nosnippet]")) overlay.setAttribute("data-nosnippet", "");
    // Let native taps and scrolling through the legacy input controller.
    overlay.__skipPreventDefault = true;
    overlay.setAttribute("role", "dialog");
    overlay.tabIndex = -1;
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-labelledby", "revival-menu-memory-title");
    overlay.innerHTML = [
      '<button class="revival-menu-close" type="button" aria-label="Close">×</button>',
      '<article class="revival-menu-card">',
      '<div class="revival-menu-image"></div>',
      '<div class="revival-menu-body">',
      '<h2 id="revival-menu-memory-title"></h2>',
      '<p class="revival-menu-excerpt"></p>',
      '<div class="revival-menu-full"></div>',
      '<div class="revival-reader-author"></div>',
      '<div class="revival-menu-actions">',
      '<button class="revival-menu-read" type="button">Read more</button>',
      '<a class="revival-menu-permalink" target="_blank" rel="noopener noreferrer">Open memory</a>',
      '</div>',
      '</div>',
      '</article>'
    ].join("");
    document.body.appendChild(overlay);
    return overlay;
  }

  var openPageId = "";
  window.__REVIVAL_OPEN_DIRECT_PAGE__ = function (post) {
    window.SONGQI_DIRECT_MEMORY = false;
    renderMenuMemory({ page: { title: post.title_text, bodyHtml: post.body_html, linkedMemoryPublicId: post.public_id } });
  };

  function renderMenuMemory(payload, fromFooter) {
    var page = payload && payload.page;
    var memory = page || (payload && payload.memory);
    if (page && page.linkedMemoryPublicId) {
      var id = page.linkedMemoryPublicId;
      var path = "/memory/" + encodeURIComponent(id);
      if (fromFooter) {
        window.history.pushState({ footerPage: true }, "", path);
      }
      if (id !== openPageId) window.SongqiMemoryNavigation.recordView(id, fromFooter ? "menu" : undefined);
      openPageId = id;
    }
    if (!memory) return;

    var overlay = ensureMenuMemoryOverlay();
    var copy = uiCopy[siteLanguage()] || uiCopy.en;
    overlay.querySelector(".revival-menu-close").setAttribute("aria-label", copy.close);
    overlay.querySelector(".revival-menu-read").textContent = copy.readMore;
    overlay.querySelector(".revival-menu-permalink").textContent = copy.openMemory;
    overlay.classList.add("is-expanded");
    overlay.querySelector(".revival-menu-image").style.backgroundImage =
      "url('" + String(memory.imageUrl || "/uploads/posts/revival-upload/thumb.jpg").replace(/'/g, "%27") + "')";
    var readerTitle = !page && window.songqiMarkdown
      ? window.songqiMarkdown.readerTitle({ title: memory.title, bodyMarkdown: memory.bodyMarkdown || memory.content || memory.text || "" })
      : memory.title;
    overlay.querySelector("h2").textContent = readerTitle || "I remember,";
    overlay.querySelector(".revival-menu-excerpt").textContent = memory.excerpt || memory.text || "";
    var body = overlay.querySelector(".revival-menu-full");
    body.innerHTML = memory.bodyHtml || "<p>" + escapeHtml(memory.bodyMarkdown || memory.text || "") + "</p>";
    var firstHeading = body.firstElementChild;
    if (firstHeading && /^H[12]$/.test(firstHeading.tagName) && firstHeading.textContent.trim().toLowerCase() === String(memory.title || "").trim().toLowerCase()) firstHeading.remove();
    overlay.querySelector(".revival-reader-author").textContent = memory.authorName || memory.author || "";
    overlay.querySelector(".revival-menu-body").scrollTop = 0;
    var permalink = overlay.querySelector(".revival-menu-permalink");
    permalink.href = page ? window.location.href : memory.publicUrl || "#";
    permalink.style.display = memory.publicUrl ? "" : "none";
    overlay.classList.add("is-visible");
    document.documentElement.classList.add("memory-reader-open");
    var app = document.querySelector(".app"); if (app) app.inert = true;
    setLegacyModalOpen(true, ".revival-menu-memory");
  }

  function renderMenuMemoryAfterSearch(payload, sequence) {
    if (sequence !== menuNavigationSequence) return;
    var navigated = showLegacySearchResults(payload);
    window.setTimeout(function () {
      if (sequence === menuNavigationSequence) renderMenuMemory(payload, true);
    }, navigated ? 850 : 120);
  }

  function closeMenuMemory(fromHistory) {
    var pageId = openPageId;
    if (pageId && window.SongqiVisits) window.SongqiVisits.home(fromHistory ? "history" : "close");
    openPageId = "";
    ++menuNavigationSequence;
    var overlay = document.querySelector(".revival-menu-memory");
    if (overlay) {
      overlay.classList.remove("is-visible", "is-expanded");
      document.documentElement.classList.remove("memory-reader-open");
      var app = document.querySelector(".app"); if (app) app.inert = false;
      setLegacyModalOpen(false);
    }
    hideFooterSearchToken();
    if (pageId && !fromHistory) {
      if (window.history.state && window.history.state.footerPage) window.history.back();
      else window.history.replaceState(null, "", "/");
    }
  }

  function normalizeSearchTag(value) {
    return String(value || "")
      .toLowerCase()
      .replace(/\u200b/g, "")
      .replace(/[-!$%^&*()_+|~=`{}\[\]:";'<>?,.\/\s]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");
  }

  function searchInputText() {
    var input = document.querySelector(".search-input");
    var value = input ? input.textContent || "" : "";
    return value.replace(/\u200b/g, "").trim();
  }

  function setSearchFallbackNav(tagName) {
    var search = document.querySelector(".search");
    var applyVisibleState = function () {
      var nav = document.querySelector(".nav");
      var wrapper = document.querySelector(".nav-search-wrapper");
      var item = document.querySelector(".nav-search-item");
      var itemText = document.querySelector(".nav-search-item-text");
      var line = document.querySelector(".nav-search-item-line");

      if (nav) nav.style.display = "block";
      if (wrapper) wrapper.classList.add("has-item");
      if (itemText) itemText.textContent = tagName;
      if (item) {
        item.style.display = "block";
        item.style.opacity = "1";
      }
      if (line) {
        line.style.width = item ? Math.max(item.offsetWidth, itemText ? itemText.offsetWidth : 0, 44) + "px" : "100%";
      }
    };

    applyVisibleState();
    window.setTimeout(applyVisibleState, 80);
    window.setTimeout(applyVisibleState, 650);
    if (search) {
      search.classList.remove("not-found");
      search.style.opacity = "0";
      search.style.display = "none";
    }
  }

  function showSearchFallbackNoResult(tagName) {
    var search = document.querySelector(".search");
    var message = document.querySelector(".search-not-found");
    if (!search) return;
    if (message) {
      if (!message.getAttribute("data-template")) message.setAttribute("data-template", message.innerHTML);
      message.innerHTML = message.getAttribute("data-template").replace(/\{\{interpolation\}\}/g, escapeHtml(tagName));
      message.style.opacity = "1";
    }
    search.classList.add("not-found");
    search.style.display = "block";
    search.style.opacity = "1";
  }

  function submitSearchFallback(query) {
    ++menuNavigationSequence;
    var raw = query || searchInputText();
    var tag = normalizeSearchTag(raw);
    var url;

    if (!tag) return false;
    url =
      "/api/search-posts/" +
      encodeURIComponent(tag) +
      "?tagName=" +
      encodeURIComponent(raw);

    localApiAjax({
      url: url,
      type: "GET",
      success: function (payload) {
        var posts =
          payload && payload.success && payload.data && payload.data.posts
            ? payload.data.posts
            : [];
        if (posts.length > 0) {
          var sequence = searchFeedbackSequence;
          var cursors = [null], pageIndex = 0, loading = false;
          function renderPage(data) {
            var cursor = data.nextCursor;
            var next = !!cursor && cursors.indexOf(cursor) === -1;
            var paging = pageIndex || next ? {
              page: pageIndex + 1, pages: Math.ceil(data.total / posts.length),
              previous: pageIndex > 0, next: next, move: move
            } : null;
            showSearchFeedback(raw, data, false, paging);
            showLegacySearchResults({ data: data });

            function move(step) {
              if (loading || sequence !== searchFeedbackSequence || (step > 0 ? !next : !pageIndex)) return;
              loading = true;
              var navigation = menuNavigationSequence;
              var target = pageIndex + step;
              var after = step > 0 ? cursor : cursors[target];
              localApiAjax({ url: url + "&lastId=" + encodeURIComponent(after || "-1"), type: "GET",
                success: function (response) {
                  loading = false;
                  if (sequence !== searchFeedbackSequence || navigation !== menuNavigationSequence) return;
                  cursors = cursors.slice(0, target);
                  cursors.push(after);
                  pageIndex = target;
                  renderPage(response.data);
                }, error: function () {
                  loading = false;
                  if (sequence === searchFeedbackSequence && navigation === menuNavigationSequence) {
                    showSearchFeedback(raw, data, false, paging);
                    var feedback = document.querySelector(".revival-search-feedback");
                    var lang = siteLanguage();
                    feedback.appendChild(document.createTextNode(lang === "fr" ? "Échec du chargement. Réessayez." : lang === "zh" ? "加载失败，请重试。" : "Could not load this page. Try again."));
                  }
                } });
            }
          }
          setSearchFallbackNav(raw || tag);
          renderPage(payload.data);
        } else {
          showSearchFallbackNoResult(raw || tag);
        }
      },
      error: function () {
        // The shared request adapter reports failures distinctly from an empty
        // result and ignores replies after a newer search or map navigation.
        setSearchFallbackNav(raw || tag);
      }
    });

    return true;
  }

  function installSearchFallback() {
    document.addEventListener(
      "click",
      function (event) {
        if (!closest(event.target, ".search-btn")) return;
        event.preventDefault();
        event.stopPropagation();
        if (event.stopImmediatePropagation) event.stopImmediatePropagation();
        submitSearchFallback();
      },
      true
    );

    document.addEventListener(
      "keydown",
      function (event) {
        if (event.key !== "Enter" || !closest(event.target, ".search-input")) return;
        event.preventDefault();
        event.stopPropagation();
        if (event.stopImmediatePropagation) event.stopImmediatePropagation();
        submitSearchFallback();
      },
      true
    );
  }

  function uploadFileError(file) {
    var limits = window.SONGQI_UPLOAD_LIMITS || { maxBytes: 8388608, maxVideoBytes: 524288000 };
    var video = /^video\//.test(file.type) || /\.(mp4|mov|webm|m4v)$/i.test(file.name);
    var audio = /^audio\//.test(file.type) || /\.(mp3|m4a|wav|ogg|flac)$/i.test(file.name);
    var live = file.type === "application/x-songqi-live-photo" || /\.(livp|zip)$/i.test(file.name);
    var maxBytes = live ? 104857600 : audio ? (limits.maxAudioBytes || 104857600) : video ? (limits.maxVideoBytes || 524288000) : limits.maxBytes;
    if (file.size <= maxBytes) return "";
    var mb = Math.round(maxBytes / 1048576);
    var language = siteLanguage();
    if (language === "zh") return "请选择小于 " + mb + " MB 的文件。";
    if (language === "fr") return "Choisissez un fichier de moins de " + mb + " Mo.";
    return "Please choose a file under " + mb + " MB.";
  }

  function installFullPhotoViewer() {
    window.SongqiPhotos.sound = legacyModule("soundController");
    window.SongqiPhotos.installViewer();
  }

  function installTouchInteraction() {
    if (!isTouchDevice() || window.I_REMEMBER_REVIVAL.touchInteractionReady) return;
    window.I_REMEMBER_REVIVAL.touchInteractionReady = true;
    document.documentElement.classList.add("is-touch-device");
  }

  function enhanceLegacyAccessibility() {
    var a11y = {
      zh: {"Skip introduction":"跳过介绍","Explore the memory map":"探索回忆星系","Search memories":"搜索回忆","Add a memory":"添加回忆","Submit memory search":"搜索","Explore all memories":"查看所有回忆","Go back":"返回","Continue":"继续","Choose a photo from Facebook":"从 Facebook 选择照片","Choose a photo from Instagram":"从 Instagram 选择照片","Accept the terms of service":"同意服务条款","Open the terms of service":"打开服务条款","Close terms":"关闭条款","Close credits":"关闭介绍","Toggle sound":"切换声音","Your name":"你的名字","Your email":"你的邮箱","Your memory":"你的回忆","Choose a photo from this device":"从设备选择照片","Close memory":"关闭回忆"},
      fr: {"Skip introduction":"Passer l’introduction","Explore the memory map":"Explorer les souvenirs","Search memories":"Rechercher un souvenir","Add a memory":"Ajouter un souvenir","Submit memory search":"Rechercher","Explore all memories":"Voir tous les souvenirs","Go back":"Retour","Continue":"Continuer","Choose a photo from Facebook":"Choisir une photo sur Facebook","Choose a photo from Instagram":"Choisir une photo sur Instagram","Accept the terms of service":"Accepter les conditions","Open the terms of service":"Ouvrir les conditions","Close terms":"Fermer les conditions","Close credits":"Fermer les crédits","Toggle sound":"Activer ou couper le son","Your name":"Votre nom","Your email":"Votre e-mail","Your memory":"Votre souvenir","Choose a photo from this device":"Choisir une photo sur cet appareil","Close memory":"Fermer le souvenir"}
    };
    function label(value) { return (a11y[siteLanguage()] || {})[value] || value; }

    var buttons = [
      [".preloader", "Skip introduction"],
      [".nav-map-btn", "Explore the memory map"],
      [".nav-search-btn", "Search memories"],
      [".nav-add-btn", "Add a memory"],
      [".search-btn", "Submit memory search"],
      [".add-steps-add-options-share", "Add a memory"],
      [".add-steps-add-options-look", "Explore all memories"],
      [".add-steps-back-btn", "Go back"],
      [".add-steps-validate-btn", "Continue"],
      [".circle-btn-symbol-facebook", "Choose a photo from Facebook"],
      [".circle-btn-symbol-instagram", "Choose a photo from Instagram"],
      [".add-steps-message-terms-i-accept", "Accept the terms of service", "checkbox"],
      [".add-steps-message-terms-link", "Open the terms of service"],
      [".terms-close-btn", "Close terms"],
      [".credit-close-btn", "Close credits"],
      [".footer-sound-btn", "Toggle sound"],
      [".post-2d-close-btn", "Close memory"]
    ];
    var contentEditables = [
      [".search-input", "Search memories", "searchbox"],
      [".add-steps-message-name-wrapper .add-steps-message-input", "Your name", "textbox"],
      [".add-steps-message-email-wrapper .add-steps-message-input", "Your email", "textbox"],
      [".add-steps-message-message .add-steps-message-input", "Your memory", "textbox"]
    ];

    buttons.forEach(function (entry) {
      Array.prototype.forEach.call(document.querySelectorAll(entry[0]), function (element) {
        if (!/^(A|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(element.tagName)) {
          element.setAttribute("role", entry[2] || "button");
          if (entry[2] === "checkbox") element.setAttribute("aria-checked", String(element.classList.contains("selected")));
          if (!element.hasAttribute("tabindex")) element.tabIndex = 0;
        }
        element.setAttribute("aria-label", label(entry[1]));
      });
    });

    contentEditables.forEach(function (entry) {
      Array.prototype.forEach.call(document.querySelectorAll(entry[0]), function (element) {
        element.setAttribute("role", entry[2]);
        element.setAttribute("aria-label", label(entry[1]));
        element.setAttribute("aria-multiline", entry[1] === "Your memory" ? "true" : "false");
        element.setAttribute("spellcheck", entry[1] === "Your email" ? "false" : "true");
        if (entry[1] === "Your email") {
          element.setAttribute("inputmode", "email");
          element.setAttribute("autocapitalize", "none");
          element.setAttribute("enterkeyhint", "next");
        } else if (entry[1] === "Search memories") {
          element.setAttribute("enterkeyhint", "search");
        }
      });
    });

    var uploadInput = document.querySelector("#local-upload");
    if (uploadInput) { uploadInput.setAttribute("aria-label", siteLanguage() === "fr" ? "Choisir des photos, vidéos ou fichiers audio" : siteLanguage() === "zh" ? "选择照片、视频或音频" : "Choose photos, videos or audio from this device"); uploadInput.accept = window.songqiMedia.accept; }

    var intro = document.querySelector(".preloader");
    if (intro) intro.setAttribute("aria-live", "polite");

    var searchDummy = document.querySelector(".search-input-dummy");
    if (searchDummy) searchDummy.setAttribute("aria-hidden", "true");
  }

  function installLegacyKeyboardActivation() {
    if (window.I_REMEMBER_REVIVAL.keyboardActivationReady) return;
    window.I_REMEMBER_REVIVAL.keyboardActivationReady = true;
    document.addEventListener("keydown", function (event) {
      var modal = Array.prototype.find.call(document.querySelectorAll(
        ".revival-menu-memory.is-visible,.terms,.credit"
      ), elementIsVisible);
      var focusable;
      var first;
      var last;
      if (modal && !elementIsVisible(modal)) modal = null;

      if (event.key === "Escape" && modal) {
        event.preventDefault();
        if (modal.classList.contains("revival-menu-memory")) closeMenuMemory();
        if (modal.classList.contains("terms")) setTermsVisible(false);
        if (modal.classList.contains("credit")) setCreditVisible(false);
        return;
      }

      if (event.key === "Tab" && modal) {
        focusable = Array.prototype.filter.call(
          modal.querySelectorAll(
            "a[href],button,input,textarea,select,[contenteditable]:not([contenteditable='false']),[tabindex]:not([tabindex='-1'])"
          ),
          elementIsVisible
        );
        if (focusable.length) {
          first = focusable[0];
          last = focusable[focusable.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }
      }

      var target = closest(event.target, '[role="button"],[role="checkbox"]');
      if (!target || /^(A|BUTTON|INPUT)$/.test(target.tagName)) return;
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      target.click();
    }, true);
  }

  function applyEmptyMemoryState() {
    var posts = window.DEFAULT_POSTS && window.DEFAULT_POSTS.data && window.DEFAULT_POSTS.data.posts;
    if (!posts || posts.length > 0) return;
    ensureManagedMenuStyles();
    document.documentElement.classList.add("revival-empty-memory");
  }

  var activeLongMemory = null;
  var initialMemoryMatch = String(window.location.pathname).match(/^\/memory\/([^/?#]+)/);
  var lastViewedMemory = initialMemoryMatch ? initialMemoryMatch[1] : "";

  function memoryIdFromPath(path) {
    var parsed;
    var match;
    try { parsed = new URL(String(path || ""), window.location.href); } catch (error) { return ""; }
    match = parsed.pathname.match(/^\/memory\/([^/?#]+)/);
    return match ? match[1] : "";
  }

  function setMemoryExplore(memory) {
    var wrapper = document.querySelector(".post-2d-message-wrapper");
    var existing = document.querySelector(".revival-memory-explore");
    var button;
    if (existing) existing.parentNode.removeChild(existing);
    activeLongMemory = null;
    var preview = memory && window.songqiMarkdown && window.songqiMarkdown.preview(memory);
    if (!wrapper || !preview || !preview.longForm) return;
    button = document.createElement("button");
    button.type = "button";
    button.className = "revival-memory-explore";
    button.__skipPreventDefault = true;
    button.textContent = (uiCopy[siteLanguage()] || uiCopy.en).readMore;
    button.setAttribute("aria-haspopup", "dialog");
    wrapper.appendChild(button);
    activeLongMemory = {
      title: memory.title,
      content: memory.content,
      authorName: memory.authorName,
      excerpt: preview.text,
      bodyHtml: window.songqiMarkdown ? window.songqiMarkdown.render(window.songqiMarkdown.body(memory)) : "<p>" + escapeHtml(memory.content || "") + "</p>",
      imageUrl: memory.attachments && memory.attachments.some(function(item){return /^image\//.test(item.type);})
        ? memory.attachments.filter(function(item){return /^image\//.test(item.type);})[0].url
        : "/uploads/posts/revival-upload/resized.jpg",
      publicUrl: "/memory/" + encodeURIComponent(memory.id)
    };
  }

  var memoryRequestSequence = 0;
  var memoryRequestController;
  function refreshMemoryRoute(path, restorePage) {
    var requestSequence = ++memoryRequestSequence;
    if (memoryRequestController) memoryRequestController.abort();
    memoryRequestController = new AbortController();
    var id = memoryIdFromPath(path);
    if (!id) {
      if (window.SONGQI_SITE_SETTINGS) document.title = window.SONGQI_SITE_SETTINGS.siteTitle;
      lastViewedMemory = "";
      setMemoryExplore(null);
      return;
    }
    if (id !== lastViewedMemory) setMemoryExplore(null);
    lastViewedMemory = id;
    fetchJson("/api/v1/memories/" + encodeURIComponent(id), memoryRequestController.signal)
      .then(function (memory) {
        if (requestSequence !== memoryRequestSequence || !memory) return;
        if (restorePage && memory.metadata && memory.metadata.source === "page") {
          renderMenuMemory({ page: { title: memory.title, bodyHtml: window.songqiMarkdown.render(memory.content), linkedMemoryPublicId: memory.id } });
        } else {
          setMemoryExplore(memory);
        }
        if (window.SONGQI_SITE_SETTINGS) document.title = memory.title + " · " + window.SONGQI_SITE_SETTINGS.siteTitle;
      })
      .catch(function () {
        if (restorePage && requestSequence === memoryRequestSequence) window.location.reload();
      });
  }

  function installMemoryRouteObserver() {
    window.addEventListener("songqi-markdown-ready", function(){refreshMemoryRoute(window.location.pathname, false);});
    var currentPath = window.location.pathname + window.location.search + window.location.hash;
    var cleanPath = languageUrl(window.location.href, siteLanguage());
    if (currentPath !== cleanPath) window.history.replaceState(window.history.state, "", cleanPath);
    ["pushState", "replaceState"].forEach(function (name) {
      var original = window.history[name];
      window.history[name] = function () {
        if (arguments[2] != null) {
          try { arguments[2] = languageUrl(arguments[2], siteLanguage()); } catch (error) {}
        }
        var result = original.apply(this, arguments);
        refreshMemoryRoute(arguments[2] || window.location.pathname, false);
        return result;
      };
    });
    window.addEventListener("popstate", function (event) {
      ++menuNavigationSequence;
      if (openPageId) closeMenuMemory(true);
      window.LANG = languageFromLocation();
      applyLanguagePreference();
      refreshMemoryRoute(window.location.pathname, Boolean(event.state && event.state.footerPage));
    });
    refreshMemoryRoute(window.location.pathname, false);
  }

  function loadManagedFooter() {
    fetchJson("/api/public/menu")
      .then(function (data) {
        renderManagedFooter(data.items || []);
        applyLanguagePreference();
      })
      .catch(function () {});
  }

  ensureManagedMenuStyles();
  installMobileViewportSupport();
  installDesktopCardFit();
  installImeCompositionSupport();
  installLegacySearchState();
  installMobileMapHint();
  enhanceLegacyAccessibility();
  installLegacyKeyboardActivation();
  applyLanguagePreference();
  loadManagedFooter();
  installPanelResizers();
  installTouchInteraction();
  installMemoryRouteObserver();
  applyEmptyMemoryState();
  document.addEventListener("DOMContentLoaded", function () {
    ensureManagedMenuStyles();
    installMobileViewportSupport();
    installDesktopCardFit();
    installFullPhotoViewer();
    installImeCompositionSupport();
    installLegacySearchState();
    installMobileMapHint();
    enhanceLegacyAccessibility();
    applyLanguagePreference();
    installPanelResizers();
    installTouchInteraction();
    applyEmptyMemoryState();
  });
  window.setTimeout(enhanceLegacyAccessibility, 800);
  window.setTimeout(installImeCompositionSupport, 800);
  window.setTimeout(installLegacySearchState, 800);
  window.setTimeout(applyLanguagePreference, 800);
  window.setTimeout(applyLanguagePreference, 1800);
  installIntroFastForward();
  installSearchFallback();
  window.__REVIVAL_PAUSE_SEARCH__ = pauseSearchForDraft;
  window.__REVIVAL_EXIT_SEARCH__ = exitLegacySearch;
  window.__REVIVAL_BIND_INPUT__ = bindLegacyInput;
  window.__REVIVAL_PICK_TOUCH_MEMORY__ = pickTouchMemory;
  window.__REVIVAL_UPLOAD_ERROR__ = uploadFileError;

  document.addEventListener(
    "click",
    function (event) {
      var languageItem = closest(event.target, ".footer-link-lang-item[data-id]");
      if (languageItem) {
        event.preventDefault();
        event.stopPropagation();
        if (event.stopImmediatePropagation) event.stopImmediatePropagation();
        setPreferredLanguage(languageItem.getAttribute("data-id"));
        applyLanguagePreference();
        return;
      }

      var managedItem = closest(event.target, ".footer-managed-item[data-menu-id]");
      if (managedItem) {
        var type = managedItem.getAttribute("data-menu-type");
        if (type === "EXTERNAL") return;
        event.preventDefault();
        event.stopPropagation();

        if (type === "LANGUAGE") return;
        if (type === "GROUP") {
          managedItem.classList.toggle("is-open");
          managedItem.setAttribute(
            "aria-expanded",
            managedItem.classList.contains("is-open") ? "true" : "false"
          );
          return;
        }
        if (type === "TERMS") {
          setTermsVisible(true);
          return;
        }
        if (type === "CREDITS") {
          setCreditVisible(true);
          return;
        }

        if (type === "SEARCH") {
          submitSearchFallback(managedItem.getAttribute("data-menu-target") || managedItem.getAttribute("data-menu-label"));
          return;
        }
        var menuSequence = ++menuNavigationSequence;
        ++searchFeedbackSequence;
        showSearchFeedback("", null, false);
        showFooterSearchToken(managedItem.getAttribute("data-menu-label") || managedItem.textContent);
        fetchJson(
          "/api/public/menu-target/" +
            encodeURIComponent(managedItem.getAttribute("data-menu-id"))
        )
          .then(function (payload) { renderMenuMemoryAfterSearch(payload, menuSequence); })
          .catch(function () {
            if (menuSequence === menuNavigationSequence) hideFooterSearchToken();
          });
        return;
      }

      if (
        closest(event.target, ".revival-menu-close") ||
        event.target === document.querySelector(".revival-menu-memory")
      ) {
        event.preventDefault();
        event.stopPropagation();
        closeMenuMemory();
        return;
      }

      if (closest(event.target, ".revival-menu-read")) {
        event.preventDefault();
        event.stopPropagation();
        var overlay = document.querySelector(".revival-menu-memory");
        if (overlay) overlay.classList.toggle("is-expanded");
        return;
      }

      if (closest(event.target, ".revival-memory-explore") && activeLongMemory) {
        event.preventDefault();
        event.stopPropagation();
        renderMenuMemory({ memory: activeLongMemory });
        var longOverlay = document.querySelector(".revival-menu-memory");
        if (longOverlay) longOverlay.classList.add("is-expanded");
        return;
      }

      if (closest(event.target, ".footer-link-credits")) {
        event.preventDefault();
        event.stopPropagation();
        setCreditVisible(true);
        return;
      }

      if (
        closest(event.target, ".credit-close-btn") ||
        event.target === document.querySelector(".credit")
      ) {
        event.preventDefault();
        event.stopPropagation();
        setCreditVisible(false);
        return;
      }

      if (
        closest(event.target, ".terms-close-btn") ||
        event.target === document.querySelector(".terms")
      ) {
        event.preventDefault();
        event.stopPropagation();
        setTermsVisible(false);
      }
    },
    true
  );
}());

;(function () {
  document.addEventListener("pointerdown", function () {
    var runtime = window.__REVIVAL_REQUIREJS__ || window.requirejs;
    var sound = runtime && runtime._defined && runtime._defined.soundController;
    var audio = window.__REVIVAL_AUDIO__;
    if (sound && !sound.isMute && audio && audio.loop.paused) audio.loop.play().catch(function () {});
  }, { passive: true });
  document.addEventListener("visibilitychange", function () {
    var runtime = window.__REVIVAL_REQUIREJS__ || window.requirejs;
    var stage = runtime && runtime._defined && runtime._defined.stageReference;
    if (!stage) return;
    if (document.hidden && stage.isRendering) stage.stopRender();
    else if (!document.hidden && !stage.isRendering) stage.startRender();
  });
  document.addEventListener("touchmove", function (event) {
    if (matchMedia("(max-width:760px), (max-width:1024px) and (max-height:500px)").matches && event.target.closest(".post-2d-center-wrapper,.revival-menu-card,.add-steps-message")) event.stopPropagation();
  }, { capture: true, passive: true });
})();
