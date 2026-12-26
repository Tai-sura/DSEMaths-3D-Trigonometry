"""
Layer 2 Cross-Viewport Headless Playwright E2E Verification & Screenshot Capture
Serves repo locally, tests 1440x900, 1180x740, 768x1024, 390x844, 390x743, 844x390,
prefers-reduced-motion, all 6 stations, EN parity, tour scrub/Escape, modals & focus restore,
Mobile Theatre clear-canvas ratio >= 0.68, and zero Rule 31 leakage.
"""

import http.server
import json
import os
import socketserver
import threading
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = Path(
    os.environ.get(
        "QA_OUT_DIR",
        "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/feb9a46f-2b38-4f5c-8239-3c681b2f3ec3/scratch/dse_3d_trig_qa",
    )
)
OUT_DIR.mkdir(parents=True, exist_ok=True)


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def log_message(self, format, *args):
        pass


class ThreadingServer(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


def start_server():
    httpd = ThreadingServer(("127.0.0.1", 0), QuietHandler)
    port = httpd.server_address[1]
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd, port


def wait_ready(page):
    page.wait_for_function("() => window.__ready === true", timeout=20000)
    page.wait_for_timeout(450)


def check_non_blank_canvas(page, selector):
    return page.evaluate(
        """(sel) => {
            const c = document.querySelector(sel);
            if (!c || c.width < 50 || c.height < 50) return { ok: false, reason: 'tiny' };
            try {
                const gl = c.getContext('webgl2') || c.getContext('webgl');
                if (gl) {
                    const px = new Uint8Array(4);
                    gl.readPixels(Math.floor(c.width/2), Math.floor(c.height/2), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
                    const total = c.width * c.height;
                    // Sample 12x12 grid points across 3D scene
                    let nonBg = 0;
                    for (let i = 1; i <= 12; i++) {
                        for (let j = 1; j <= 12; j++) {
                            const x = Math.floor(c.width * i / 13);
                            const y = Math.floor(c.height * j / 13);
                            gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
                            if (px[0] > 24 || px[1] > 20 || px[2] > 18) nonBg++;
                        }
                    }
                    return { ok: nonBg >= 10, nonBg, w: c.width, h: c.height };
                }
                const ctx = c.getContext('2d');
                if (ctx) {
                    const data = ctx.getImageData(0, 0, c.width, c.height).data;
                    let nonBg = 0;
                    for (let i = 0; i < data.length; i += 400) {
                        if (data[i] > 28 || data[i+1] > 24 || data[i+2] > 20) nonBg++;
                    }
                    return { ok: nonBg >= 10, nonBg, w: c.width, h: c.height };
                }
            } catch (e) {
                return { ok: false, reason: String(e) };
            }
            return { ok: false, reason: 'noctx' };
        }""",
        selector,
    )


def main():
    httpd, port = start_server()
    base = f"http://127.0.0.1:{port}"
    report = {"viewports": {}, "stations": {}, "errors": [], "assertions": []}

    def assert_ok(cond, msg):
        report["assertions"].append({"ok": bool(cond), "msg": msg})
        if not cond:
            report["errors"].append(msg)

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(
                headless=True,
                args=[
                    "--use-gl=angle",
                    "--use-angle=swiftshader",
                    "--enable-unsafe-swiftshader",
                    "--ignore-gpu-blocklist",
                ],
            )
            context = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
            page = context.new_page()
            console_errors = []
            page_errors = []
            failed_requests = []
            page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: page_errors.append(str(e)))
            page.on("requestfailed", lambda r: failed_requests.append(r.url))

            page.goto(f"{base}/index.html", wait_until="domcontentloaded")
            wait_ready(page)

            # 1. Desktop Cold-Load Canvas & Equal-Aspect Checks
            c3 = check_non_blank_canvas(page, "#screen3d")
            c2 = check_non_blank_canvas(page, "#cutaway2d")
            metrics = page.evaluate("() => window.__sim.getSceneMetrics()")
            assert_ok(c3["ok"], f"3D canvas non-blank: {c3}")
            assert_ok(c2["ok"], f"2D cutaway non-blank: {c2}")
            assert_ok(
                abs(metrics["cutawayScale"]["sx"] - metrics["cutawayScale"]["sy"]) < 1e-9,
                f"2D cutaway sx === sy: {metrics['cutawayScale']}",
            )

            # Negative Rule 31 DOM checks
            leak_check = page.evaluate(
                """() => {
                    const html = document.documentElement.outerHTML;
                    return {
                        hasShareBtn: !!document.querySelector('#btn-share, #share-modal'),
                        hasIframe: /<iframe/i.test(html),
                        hasRepoUrl: /github\\.com|Tai-sura/i.test(html),
                        hasThirdParty: /MathVow|Facebook|豆包|SM16/i.test(html),
                    };
                }"""
            )
            assert_ok(not any(leak_check.values()), f"Zero DOM Rule 31 leaks: {leak_check}")

            # 2. Capture all 6 Stations + Obtuse + S6 Sub-modes
            page.screenshot(path=str(OUT_DIR / "desktop_s1_fold60.png"))
            for s in range(6):
                page.click(f'#station-pills button[data-station="{s}"]')
                page.wait_for_timeout(520)
                st_sum = page.evaluate("() => window.__sim.getSolvedSummary()")
                report["stations"][f"s{s}"] = st_sum
                assert_ok(st_sum["station"] == s, f"Station switched to {s}")
                if s == 0:
                    page.screenshot(path=str(OUT_DIR / "desktop_s0_flat.png"))
                elif s == 2:
                    page.screenshot(path=str(OUT_DIR / "desktop_s2_sunrays.png"))
                elif s == 3:
                    page.screenshot(path=str(OUT_DIR / "desktop_s3_dihedral_traps.png"))
                    # Test obtuse 125° inside S3
                    page.locator("#mode-pills button").nth(2).click()
                    page.wait_for_timeout(450)
                    obt = page.evaluate("() => window.__sim.getSolvedSummary()")
                    assert_ok(obt["region"] == "outside-neg", f"S3 obtuse region outside-neg: {obt['region']}")
                    page.screenshot(path=str(OUT_DIR / "desktop_s3_obtuse125.png"))
                elif s == 4:
                    # Snap to optimal P*
                    page.locator("#mode-pills button").nth(2).click()
                    page.wait_for_timeout(450)
                    page.screenshot(path=str(OUT_DIR / "desktop_s4_moving_opt.png"))
                elif s == 5:
                    page.screenshot(path=str(OUT_DIR / "desktop_s5_pyramid.png"))
                    page.locator("#mode-pills button").nth(1).click()
                    page.wait_for_timeout(450)
                    page.screenshot(path=str(OUT_DIR / "desktop_s5_cuboid.png"))
                    page.locator("#mode-pills button").nth(2).click()
                    page.wait_for_timeout(450)
                    page.screenshot(path=str(OUT_DIR / "desktop_s5_slope.png"))

            # 3. X-Ray Toggle & EN Language Parity (must preserve scientific params!)
            page.click('#station-pills button[data-station="3"]')
            page.wait_for_timeout(400)
            before_lang = page.evaluate("() => window.__sim.getState().scientific")
            page.click("#btn-xray")
            page.wait_for_timeout(200)
            assert_ok(page.evaluate("() => window.__sim.getState().presentation.xray") is True, "X-Ray turned on")
            page.click("#btn-xray")
            page.wait_for_timeout(200)
            assert_ok(page.evaluate("() => window.__sim.getState().presentation.xray") is False, "X-Ray restored off")

            page.click("#btn-lang")
            page.wait_for_timeout(350)
            after_lang = page.evaluate("() => window.__sim.getState()")
            html_lang = page.evaluate("() => document.documentElement.lang")
            assert_ok(html_lang == "en", f"html lang synced to en: {html_lang}")
            assert_ok(before_lang == after_lang["scientific"], "Language toggle preserved scientific params")
            en_steps_txt = page.evaluate("() => document.querySelector('#steps-list').innerText")
            import re
            cjk_leaks = re.findall(r"[\u4e00-\u9fff]+", en_steps_txt)
            assert_ok(len(cjk_leaks) == 0, f"EN #steps-list zero CJK leaks: {cjk_leaks}")
            page.screenshot(path=str(OUT_DIR / "desktop_s3_en.png"))
            page.click("#btn-lang")  # Back to zh-HK
            page.wait_for_timeout(250)

            # 4. Story Tour Start, Scrub, Escape Snapshot Restore
            pre_tour = page.evaluate("() => window.__sim.getState().scientific.station")
            page.click("#btn-tour")
            page.wait_for_timeout(700)
            assert_ok(page.evaluate("() => window.__sim.getState().learning.tourActive") is True, "Tour active")
            page.locator("#tour-scrub").fill("45")
            page.locator("#tour-scrub").dispatch_event("input")
            page.wait_for_timeout(400)
            page.screenshot(path=str(OUT_DIR / "desktop_tour_scrub.png"))
            page.keyboard.press("Escape")
            page.wait_for_timeout(400)
            post_tour = page.evaluate("() => window.__sim.getState()")
            assert_ok(post_tour["learning"]["tourActive"] is False, "Tour exited on Escape")
            assert_ok(post_tour["scientific"]["station"] == pre_tour, "Tour Escape restored station snapshot")

            # 5. Accessible Quiz & Handbook Modal Focus Restore (Chromium)
            page.click("#btn-quiz")
            page.wait_for_timeout(250)
            assert_ok(page.evaluate("() => document.querySelector('#app').hasAttribute('inert')"), "Quiz sets inert on #app")
            page.evaluate("() => document.activeElement.id")
            active_in_quiz = page.evaluate("() => document.activeElement.id")
            assert_ok(active_in_quiz == "btn-quiz-close", f"Initial quiz focus on close btn (not reset): {active_in_quiz}")
            page.screenshot(path=str(OUT_DIR / "desktop_quiz_modal.png"))
            page.keyboard.press("Escape")
            page.wait_for_timeout(200)
            after_quiz_focus = page.evaluate("() => document.activeElement.id")
            assert_ok(after_quiz_focus == "btn-quiz", f"Quiz Escape restored opener focus: {after_quiz_focus}")

            page.click("#btn-handbook")
            page.wait_for_timeout(250)
            page.keyboard.press("Escape")
            page.wait_for_timeout(200)
            after_hb_focus = page.evaluate("() => document.activeElement.id")
            assert_ok(after_hb_focus == "btn-handbook", f"Handbook Escape restored opener focus: {after_hb_focus}")

            # 6. Full Responsive Viewport Matrix + Theatre Mode Clear Canvas
            viewports = [
                (1440, 900, "desktop_1440"),
                (1180, 740, "embed_1180x740"),
                (768, 1024, "tablet_768x1024"),
                (390, 844, "mobile_390x844"),
                (390, 743, "squarespace_390x743"),
                (844, 390, "landscape_844x390"),
            ]
            for vw, vh, name in viewports:
                page.set_viewport_size({"width": vw, "height": vh})
                page.wait_for_timeout(780)
                vp_info = page.evaluate(
                    """() => {
                        const overflow = document.documentElement.scrollWidth - window.innerWidth;
                        const th = document.querySelector('#btn-theatre').getBoundingClientRect();
                        const thInView = th.width > 0 && th.right <= window.innerWidth + 1 && th.left >= -1;
                        return { overflow, innerW: window.innerWidth, scrollW: document.documentElement.scrollWidth, thInView, thRect: { x: th.x, y: th.y, w: th.width, h: th.height } };
                    }"""
                )
                report["viewports"][name] = vp_info
                assert_ok(vp_info["overflow"] <= 1, f"{name} zero horizontal overflow (diff={vp_info['overflow']})")
                assert_ok(vp_info["thInView"], f"{name} #btn-theatre directly visible in viewport: {vp_info['thRect']}")
                if name in ("embed_1180x740", "mobile_390x844", "landscape_844x390"):
                    page.screenshot(path=str(OUT_DIR / f"{name}.png"))

            # Mobile Theatre Mode clear canvas >= 68% + WA safe zone check on 390x844
            page.set_viewport_size({"width": 390, "height": 844})
            page.wait_for_timeout(350)
            page.click("#btn-theatre")
            page.wait_for_timeout(780)
            theatre_info = page.evaluate(
                """() => {
                    const st = document.querySelector('#stage').getBoundingClientRect();
                    const deck = document.querySelector('#console-deck').getBoundingClientRect();
                    const pr = parseFloat(getComputedStyle(document.querySelector('#console-deck')).paddingRight);
                    return { clearRatio: st.height / window.innerHeight, stageH: st.height, winH: window.innerHeight, deckPadRight: pr };
                }"""
            )
            report["theatre_390x844"] = theatre_info
            assert_ok(theatre_info["clearRatio"] >= 0.68, f"Mobile Theatre clear canvas >= 0.68: {theatre_info['clearRatio']:.3f}")
            assert_ok(theatre_info["deckPadRight"] >= 76, f"WhatsApp safe zone padding >= 76px: {theatre_info['deckPadRight']}")
            page.screenshot(path=str(OUT_DIR / "mobile_390x844_theatre.png"))
            page.click("#btn-theatre-exit")
            page.wait_for_timeout(250)

            # Mobile Drawer Check on 390x844
            page.click("#btn-drawer")
            page.wait_for_timeout(350)
            page.screenshot(path=str(OUT_DIR / "mobile_390x844_drawer.png"))
            page.click("#btn-drawer")

            # Reduced motion check
            rm_ctx = browser.new_context(viewport={"width": 1280, "height": 800}, reduced_motion="reduce")
            rm_page = rm_ctx.new_page()
            rm_page.goto(f"{base}/index.html?s=2&phi=125", wait_until="domcontentloaded")
            wait_ready(rm_page)
            rm_sum = rm_page.evaluate("() => window.__sim.getSolvedSummary()")
            assert_ok(rm_sum["region"] == "outside-neg", "Deep link ?s=2&phi=125 works with reduced-motion")
            rm_ctx.close()

            # Audio-Master manifest + voice toggle + tour Escape IDLE + voice-review.html
            page.set_viewport_size({"width": 1280, "height": 800})
            page.goto(f"{base}/index.html", wait_until="domcontentloaded")
            wait_ready(page)
            page.wait_for_function("() => window.__sim.getAudioState().manifestLoaded === true", timeout=10000)
            au_init = page.evaluate("() => window.__sim.getAudioState()")
            assert_ok(au_init["trackCount"] == 12, f"Audio manifest loaded 12 tracks: {au_init}")

            page.click("#btn-voice")
            page.wait_for_timeout(120)
            assert_ok(page.evaluate("() => window.__sim.getState().preferences.voiceEnabled") is False, "Voice toggled muted")
            page.click("#btn-voice")
            page.wait_for_timeout(120)
            assert_ok(page.evaluate("() => window.__sim.getState().preferences.voiceEnabled") is True, "Voice toggled on")

            page.click("#btn-tour")
            page.wait_for_timeout(550)
            page.click("#btn-lang")
            page.wait_for_timeout(350)
            page.locator("#tour-scrub").fill("55")
            page.locator("#tour-scrub").dispatch_event("input")
            page.wait_for_timeout(450)
            au_mid = page.evaluate("() => window.__sim.getAudioState()")
            assert_ok(au_mid["meta"]["lang"] == "en", f"Audio swapped to en mid-tour: {au_mid['meta']}")
            page.keyboard.press("Escape")
            page.wait_for_timeout(300)
            au_end = page.evaluate("() => window.__sim.getAudioState()")
            assert_ok(au_end["state"] == "IDLE", f"Audio stopped cleanly to IDLE on Escape: {au_end['state']}")
            page.click("#btn-lang") # Return zh-HK

            # Check standalone voice-review.html page
            vr_page = browser.new_page(viewport={"width": 1280, "height": 900})
            vr_console = []
            vr_errors = []
            vr_failed = []
            vr_page.on("console", lambda m: vr_console.append(m.text) if m.type == "error" else None)
            vr_page.on("pageerror", lambda e: vr_errors.append(str(e)))
            vr_page.on("requestfailed", lambda r: vr_failed.append(r.url))
            vr_page.goto(f"{base}/voice-review.html", wait_until="domcontentloaded")
            vr_page.wait_for_timeout(700)
            audio_count = vr_page.locator("audio").count()
            assert_ok(audio_count == 12, f"voice-review.html has 12 <audio> controls: {audio_count}")
            assert_ok(len(vr_console) == 0 and len(vr_errors) == 0 and len(vr_failed) == 0, f"voice-review.html zero errors: {vr_console} {vr_errors} {vr_failed}")
            vr_page.screenshot(path=str(OUT_DIR / "voice_review.png"))
            vr_page.close()

            assert_ok(len(console_errors) == 0, f"Console errors: {console_errors}")
            assert_ok(len(page_errors) == 0, f"Page errors: {page_errors}")
            assert_ok(len(failed_requests) == 0, f"Failed requests: {failed_requests}")
            report["consoleErrors"] = console_errors
            report["pageErrors"] = page_errors
            report["failedRequests"] = failed_requests
            browser.close()
    finally:
        httpd.shutdown()

    (OUT_DIR / "e2e_report.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    passed = sum(1 for a in report["assertions"] if a["ok"])
    total = len(report["assertions"])
    print(f"E2E ASSERTIONS: {passed}/{total} PASSED")
    if report["errors"]:
        for e in report["errors"]:
            print("FAIL:", e)
        raise SystemExit(1)


if __name__ == "__main__":
    main()
