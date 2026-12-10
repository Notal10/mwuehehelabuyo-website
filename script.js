/*
 * For Dima — book flip + page turns.
 *
 * Commands (usable from the console, other scripts, or buttons):
 *   nextPage()      -> flip to the next page
 *   prevPage()      -> flip back to the previous page
 *   goToPage(n)     -> flip to page n (1-based)
 *   currentPage()   -> page you are on (1-based)
 *   pageCount()     -> total number of pages (elements with class "page")
 *   setPagePicture(urlOrFile, slot) -> put a picture in a slot
 *     (slot = 0-based index over all .page-photo slots; default 0, page 2)
 *
 * The flip: a leaf element (#flipLeaf in index.html, styled in style.css)
 * gets a clone of the page you are leaving on its front and the page you
 * are arriving on its back, then rotates 180° from the spine. Halfway
 * through, the real pages underneath swap over, so the book you land on
 * is the live page (editable text, tappable picture), not the clone.
 *
 * Controls: the ‹ › buttons, taps on the page edges, swipe left/right,
 * and the ← / → arrow keys. First/last pages stop the turn, and turns
 * are ignored while a flip is already running or while typing.
 * To add a page: add another <article class="page"> in index.html.
 */
(function () {
  "use strict";

  var pages = Array.prototype.slice.call(document.querySelectorAll(".page"));
  var book = document.getElementById("book");
  var titleEl = book ? book.querySelector("h1.title") : null;
  var countEl = document.getElementById("pageCount");
  var prevBtn = document.getElementById("prevBtn");
  var nextBtn = document.getElementById("nextBtn");
  var prevZone = document.getElementById("prevZone");
  var nextZone = document.getElementById("nextZone");
  var leaf = document.getElementById("flipLeaf");
  var leafFront = document.getElementById("leafFront");
  var leafBack = document.getElementById("leafBack");

  if (!pages.length || !book) return;

  var FLIP_MS = 800;
  var FLIP_EASING = "cubic-bezier(.45,.02,.2,1)"; // slow lift-off, soft landing
  var flipAnim = null;
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var index = 0;      // 0-based internally; commands report 1-based
  var flipping = false;

  function render() {
    pages.forEach(function (page, i) {
      page.classList.toggle("active", i === index);
    });
    if (countEl) countEl.textContent = (index + 1) + " / " + pages.length;
    if (prevBtn) prevBtn.disabled = index === 0;
    if (nextBtn) nextBtn.disabled = index === pages.length - 1;
    // cover (page 1) is brown; from page 2 on the whole book face is white
    book.classList.toggle("open", index > 0);
  }

  /* a still, non-interactive copy of a page for the flipping leaf */
  function clonePage(i) {
    var clone = pages[i].cloneNode(true);
    clone.classList.add("active");
    clone.classList.remove("turn-next", "turn-prev");
    clone.querySelectorAll("[id]").forEach(function (el) { el.removeAttribute("id"); });
    clone.querySelectorAll("[contenteditable]").forEach(function (el) {
      el.removeAttribute("contenteditable");
    });
    return clone;
  }

  function buildFace(faceEl, kind, pageIndex) {
    faceEl.className = "leaf-face leaf-" + kind + (pageIndex === 0 ? " cover-face" : " inside-face");
    faceEl.innerHTML = "";
    if (pageIndex === 0 && titleEl) {
      faceEl.appendChild(titleEl.cloneNode(true)); // cover keeps "For Dima"
      var bylineEl = book.querySelector(".byline");
      if (bylineEl) faceEl.appendChild(bylineEl.cloneNode(true)); // ...and "by nat"
    }
    var wrap = document.createElement("div");
    wrap.className = "face-page-wrap";
    wrap.appendChild(clonePage(pageIndex));
    faceEl.appendChild(wrap);
  }

  function goToPage(n) {
    var target = Math.max(0, Math.min(pages.length - 1, n - 1));
    if (target === index || flipping) return index + 1;

    var goingNext = target > index;
    var fromIndex = index;

    if (!leaf || !leafFront || !leafBack || reduceMotion) {
      index = target;
      render();
      return index + 1;
    }

    flipping = true;
    if (goingNext) {
      buildFace(leafFront, "front", fromIndex);
      buildFace(leafBack, "back", target);
      leaf.style.transition = "none";
      leaf.style.transform = "rotateY(0deg)";
    } else {
      buildFace(leafFront, "front", target);
      buildFace(leafBack, "back", fromIndex);
      leaf.style.transition = "none";
      leaf.style.transform = "rotateY(-180deg)";
    }
    leaf.classList.add("flipping");
    void leaf.offsetWidth; // commit the start position before animating

    var startDeg = goingNext ? 0 : -180;
    var endDeg = goingNext ? -180 : 0;
    var midDeg = goingNext ? -90 : -90;
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        if (leaf.animate) {
          // a slight lift at the halfway point gives the leaf a paper-like arc
          flipAnim = leaf.animate([
            { transform: "rotateY(" + startDeg + "deg) translateY(0px)" },
            { transform: "rotateY(" + midDeg + "deg) translateY(-5px)", offset: 0.5 },
            { transform: "rotateY(" + endDeg + "deg) translateY(0px)" }
          ], { duration: FLIP_MS, easing: FLIP_EASING, fill: "both" });
        } else {
          leaf.style.transition = "transform " + FLIP_MS + "ms " + FLIP_EASING;
          leaf.style.transform = "rotateY(" + endDeg + "deg)";
        }
      });
    });

    // halfway round, the real page underneath swaps to the destination
    setTimeout(function () {
      index = target;
      render();
    }, FLIP_MS / 2);

    setTimeout(function () {
      if (flipAnim) { flipAnim.cancel(); flipAnim = null; }
      leaf.classList.remove("flipping");
      leaf.style.transition = "none";
      leaf.style.transform = "";
      flipping = false;
    }, FLIP_MS + 30);

    return target + 1;
  }

  function nextPage() {
    return goToPage(index + 2); // +2: goToPage is 1-based, index is 0-based
  }

  function prevPage() {
    return goToPage(index); // current 1-based page minus one
  }

  function currentPage() { return index + 1; }
  function totalPages() { return pages.length; }

  // expose as page-turn commands
  window.nextPage = nextPage;
  window.prevPage = prevPage;
  window.goToPage = goToPage;
  window.currentPage = currentPage;
  window.pageCount = totalPages;

  if (prevBtn) prevBtn.addEventListener("click", prevPage);
  if (nextBtn) nextBtn.addEventListener("click", nextPage);
  if (prevZone) prevZone.addEventListener("click", prevPage);
  if (nextZone) nextZone.addEventListener("click", nextPage);

  // arrow keys turn pages — unless you are typing in the page text
  document.addEventListener("keydown", function (e) {
    var active = document.activeElement;
    if (active && active.isContentEditable) return;
    if (e.key === "ArrowRight") nextPage();
    if (e.key === "ArrowLeft") prevPage();
  });

  // swipe left = next, swipe right = previous (touch screens).
  // ignored when the touch starts on the picture/text, so editing never flips the page.
  var startX = null;
  book.addEventListener("touchstart", function (e) {
    var t = e.target;
    startX = (t.closest && t.closest(".page-text, .page-photo, .page-heading")) ? null : e.changedTouches[0].clientX;
  }, { passive: true });
  book.addEventListener("touchend", function (e) {
    if (startX === null) return;
    var dx = e.changedTouches[0].clientX - startX;
    if (dx <= -40) nextPage();
    else if (dx >= 40) prevPage();
    startX = null;
  }, { passive: true });

  // ---- picture slots (every .page-photo): tap a frame, pick a photo ----
  // Pages 2-5 all use the same slot markup; large photos are shrunk to fit
  // (max 1600px on the longest side) so any size/portrait photo stays light.
  var photoSlots = Array.prototype.slice.call(document.querySelectorAll(".page-photo"));

  function applyPicture(slotEl, src) {
    var img = slotEl.querySelector("img");
    if (!img || !src) return;
    img.src = src;
    slotEl.classList.add("has-photo");
  }

  function fitImage(file, done) {
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () {
      var maxSide = 1600;
      var w = img.naturalWidth, h = img.naturalHeight;
      var scale = Math.min(1, maxSide / Math.max(w, h));
      if (scale === 1) { done(url); return; } // already small enough
      var canvas = document.createElement("canvas");
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      var ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      if (canvas.toBlob) {
        canvas.toBlob(function (blob) {
          done(blob ? URL.createObjectURL(blob) : url);
        }, "image/jpeg", 0.85);
      } else {
        done(url);
      }
    };
    img.onerror = function () { done(url); };
    img.src = url;
  }

  function setPagePicture(picture, slotIndex) {
    var slotEl = photoSlots[slotIndex || 0];
    if (!slotEl) return;
    if (picture instanceof File || picture instanceof Blob) {
      fitImage(picture, function (src) { applyPicture(slotEl, src); });
    } else if (typeof picture === "string") {
      applyPicture(slotEl, picture); // e.g. "photo.jpg" next to index.html
    }
  }
  window.setPagePicture = setPagePicture;

  photoSlots.forEach(function (slotEl) {
    var input = slotEl.querySelector('input[type="file"]');
    if (!input) return;
    slotEl.addEventListener("click", function (e) {
      e.stopPropagation(); // never turn the page when tapping a picture
      input.click();
    });
    input.addEventListener("click", function (e) { e.stopPropagation(); });
    input.addEventListener("change", function () {
      if (input.files && input.files[0]) {
        fitImage(input.files[0], function (src) { applyPicture(slotEl, src); });
      }
    });
  });

  // ---- ambient sparkles drifting over the checker background ----
  if (!reduceMotion) {
    for (var s = 0; s < 14; s++) {
      var sparkle = document.createElement("span");
      sparkle.className = "ambient-sparkle";
      sparkle.textContent = "✦";
      sparkle.style.left = (2 + Math.random() * 94) + "vw";
      sparkle.style.top = (12 + Math.random() * 78) + "vh";
      sparkle.style.fontSize = (10 + Math.random() * 11) + "px";
      sparkle.style.animationDuration = (6 + Math.random() * 6) + "s";
      sparkle.style.animationDelay = (-Math.random() * 8) + "s";
      document.body.appendChild(sparkle);
    }
  }

  // ---- gentle 3D tilt toward the cursor (fine pointers only, e.g. mouse) ----
  var stack = book.parentElement;
  if (!reduceMotion && stack && window.matchMedia && window.matchMedia("(pointer: fine)").matches) {
    var targetX = 0, targetY = 0, curX = 0, curY = 0, tilting = false;
    function tiltLoop() {
      curX += (targetX - curX) * 0.08;
      curY += (targetY - curY) * 0.08;
      stack.style.transform = "rotateX(" + curY.toFixed(2) + "deg) rotateY(" + curX.toFixed(2) + "deg)";
      if (Math.abs(targetX - curX) > 0.01 || Math.abs(targetY - curY) > 0.01) {
        requestAnimationFrame(tiltLoop);
      } else {
        tilting = false;
      }
    }
    function kickTilt() {
      if (!tilting) { tilting = true; requestAnimationFrame(tiltLoop); }
    }
    document.addEventListener("pointermove", function (e) {
      var r = book.getBoundingClientRect();
      var dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      var dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      targetX = Math.max(-1, Math.min(1, dx)) * 3.5;
      targetY = Math.max(-1, Math.min(1, dy)) * -2.5;
      kickTilt();
    });
    document.addEventListener("pointerleave", function () {
      targetX = 0; targetY = 0; kickTilt();
    });
  }

  render();
})();
