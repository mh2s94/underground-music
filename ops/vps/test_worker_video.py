"""Uji logika video worker (jalankan: python3 test_worker_video.py).

Menjaga perbaikan 2026-12-04: artikel memutar video yang BENAR dari halaman
sumber, dan tidak lagi menyisakan thumbnail YouTube tanpa pemutar.
"""
import guard
import worker
import underground_editorial as ed


def parsed(title="Test Headline", content="Body text here.", genre="Metalcore",
           band="Testband", source="https://example.com/x"):
    return {
        "TITLE": title, "title": title,
        "CONTENT": content, "content": content,
        "GENRE": genre, "genre": genre,
        "band": band, "SOURCE_URL": source,
    }


def test_video_id_from_html():
    cases = [
        # iframe pemutar artikel
        ('<iframe src="https://www.youtube.com/embed/abcdefghijk"></iframe>', "abcdefghijk"),
        ('<iframe src="https://www.youtube-nocookie.com/embed/abcdefghijk"></iframe>', "abcdefghijk"),
        # data terstruktur VideoObject
        ('<script type="application/ld+json">'
         '{"@type":"VideoObject","embedUrl":"https://www.youtube.com/embed/abcdefghijk"}'
         "</script>", "abcdefghijk"),
        # meta
        ('<meta property="og:video:url" content="https://www.youtube.com/embed/abcdefghijk">', "abcdefghijk"),
        # pola youtu.be / watch polos = widget situs, HARUS diabaikan
        ('<a href="https://youtu.be/abcdefghijk">x</a>', ""),
        ('"videoUrl":"https://youtu.be/abcdefghijk"', ""),
        ("<p>no video here</p>", ""),
    ]
    for html, want in cases:
        got = guard.video_id_from_html(html)
        assert got == want, f"video_id_from_html({html!r}) = {got!r}, mau {want!r}"


def test_video_id_prefers_article_video_over_site_widget():
    # Tiruan halaman gaya Loudwire: VideoObject (video artikel) di awal,
    # lalu widget "featured" youtu.be di bagian bawah. Yang diambil harus yang artikel.
    html = (
        '<script type="application/ld+json">'
        '{"@graph":[{"@type":"NewsMediaOrganization","name":"X"},'
        '{"@type":"VideoObject","embedUrl":"https://www.youtube.com/embed/ARTICLEvid1"}]}'
        "</script>"
        '<div>lots of page</div>'
        ',"videoUrl":"https://youtu.be/WIDGETvid99?si=x"'
    )
    assert guard.video_id_from_html(html) == "ARTICLEvid1"


def test_page_video_skips_non_http():
    assert guard.page_video("") == ""
    assert guard.page_video("not a url") == ""


def test_prep_art_uses_source_video():
    # cover_image_url yang dikirim ke API diambil dari p["image"].
    p = worker.prep_art(parsed(), {"youtubeVideoId": "abcdefghijk"})
    assert p["youtubeVideoId"] == "abcdefghijk", p["youtubeVideoId"]
    assert p["image"] == "https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg", p["image"]
    assert p["cover_image"] == p["image"] == p["cover_url"], (p["cover_image"], p["image"], p["cover_url"])
    assert "Watch on YouTube: https://www.youtube.com/watch?v=abcdefghijk" in p["content"], p["content"]


def test_prep_art_no_video_keeps_source_image():
    p = worker.prep_art(parsed(), {"image": "https://cdn.example/cover.jpg"})
    assert p["youtubeVideoId"] == "", p["youtubeVideoId"]
    assert p["image"] == "https://cdn.example/cover.jpg", p["image"]
    assert "ytimg" not in p["image"]
    assert "Watch on YouTube:" not in p["content"], p["content"]


def test_prep_art_no_video_no_thumbnail_leak():
    # Inti perbaikan: tanpa video dari sumber, cover TIDAK boleh berupa thumbnail YouTube.
    p = worker.prep_art(parsed(), {})
    assert p["youtubeVideoId"] == "", p["youtubeVideoId"]
    assert "ytimg" not in p["image"], p["image"]
    assert "Watch on YouTube:" not in p["content"], p["content"]


def test_fact_problems_keeps_video_when_item_has_it():
    # Video dari halaman sumber disimpan di item["youtubeVideoId"], jadi lolos penyaring.
    item = {"TITLE": "Test", "summary": "word " * 70, "link": "https://example.com/x",
            "youtubeVideoId": "abcdefghijk"}
    p = worker.prep_art(parsed(), item)
    guard.fact_problems(p, item)
    assert p["youtubeVideoId"] == "abcdefghijk", p["youtubeVideoId"]
    assert p["videoUrl"], p["videoUrl"]


def test_fact_problems_drops_video_without_item_source():
    # Regresi: kalau id hanya ada di parsed (bukan item), penyaring membuangnya.
    # Ini alasan kita wajib mengisi item["youtubeVideoId"], bukan parsed saja.
    item = {"TITLE": "Test", "summary": "word " * 70, "link": "https://example.com/x"}
    p = parsed()
    p["youtubeVideoId"] = "abcdefghijk"
    p["videoUrl"] = "https://www.youtube.com/watch?v=abcdefghijk"
    guard.fact_problems(p, item)
    assert p["youtubeVideoId"] == "", p["youtubeVideoId"]
    assert p["videoUrl"] == "", p["videoUrl"]


def test_clean_body_drops_dangling_watch_line():
    body = "Some real text.\n\nWatch on YouTube:\n\nMore real text."
    out = ed.clean_body(body)
    assert "Watch on YouTube:" not in out, out
    assert "Some real text." in out and "More real text." in out, out
    keep = "Text.\n\nWatch on YouTube: https://www.youtube.com/watch?v=abcdefghijk"
    assert "Watch on YouTube: https://" in ed.clean_body(keep)


if __name__ == "__main__":
    tests = [v for k, v in sorted(globals().items()) if k.startswith("test_") and callable(v)]
    failed = 0
    for t in tests:
        try:
            t()
            print("  ok   " + t.__name__)
        except AssertionError as e:
            failed += 1
            print("  FAIL " + t.__name__ + ": " + str(e))
    print(f"\n{len(tests) - failed}/{len(tests)} lulus")
    raise SystemExit(1 if failed else 0)
