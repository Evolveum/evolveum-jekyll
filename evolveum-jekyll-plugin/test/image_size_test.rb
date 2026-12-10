require "minitest/autorun"
require "tmpdir"
require "evolveum/jekyll-image-size-plugin"

class ImageSizeTest < Minitest::Test
  def setup
    @dir = Dir.mktmpdir
  end

  def teardown
    FileUtils.remove_entry(@dir)
  end

  def write(name, bytes)
    path = File.join(@dir, name)
    File.binwrite(path, bytes)
    path
  end

  def png(w, h)
    "\x89PNG\r\n\x1A\n".b + [13].pack("N") + "IHDR" + [w, h].pack("NN") + "\x08\x02\x00\x00\x00".b
  end

  def gif(w, h)
    "GIF89a".b + [w, h].pack("vv") + "\x00" * 10
  end

  def jpeg(w, h)
    "\xFF\xD8".b + "\xFF\xE0".b + [16].pack("n") + "JFIF\x00".b + "\x00" * 9 +
      "\xFF\xC0".b + [17].pack("n") + "\x08".b + [h, w].pack("nn") + "\x00" * 10
  end

  def webp_vp8(w, h)
    "RIFF".b + [0].pack("V") + "WEBPVP8 ".b + [0].pack("V") + "\x00" * 6 + [w, h].pack("vv")
  end

  def webp_vp8l(w, h)
    bits = (w - 1) | ((h - 1) << 14)
    "RIFF".b + [0].pack("V") + "WEBPVP8L".b + [0].pack("V") + "\x2F".b + [bits].pack("V")
  end

  def webp_vp8x(w, h)
    "RIFF".b + [0].pack("V") + "WEBPVP8X".b + [10].pack("V") + "\x00" * 4 +
      [w - 1].pack("V")[0, 3] + [h - 1].pack("V")[0, 3]
  end

  def test_reads_formats
    assert_equal [2126, 1258], Evolveum::ImageSize.read(write("a.png", png(2126, 1258)))
    assert_equal [40, 30], Evolveum::ImageSize.read(write("a.gif", gif(40, 30)))
    assert_equal [800, 600], Evolveum::ImageSize.read(write("a.jpg", jpeg(800, 600)))
    assert_equal [2126, 1258], Evolveum::ImageSize.read(write("a.webp", webp_vp8(2126, 1258)))
    assert_equal [1288, 566], Evolveum::ImageSize.read(write("b.webp", webp_vp8l(1288, 566)))
    assert_equal [3000, 1200], Evolveum::ImageSize.read(write("c.webp", webp_vp8x(3000, 1200)))
  end

  def test_unknown_or_missing_is_nil
    assert_nil Evolveum::ImageSize.read(write("a.svg", "<svg></svg>"))
    assert_nil Evolveum::ImageSize.read(File.join(@dir, "missing.png"))
  end

  def block(img)
    %(<div class="imageblock">\n<div class="content">\n#{img}\n</div>\n<div class="title">Figure 1. X</div>\n</div>)
  end

  def files
    { "/docs/page/shot.png" => write("shot.png", png(2126, 1258)), "/assets/x.png" => write("x.png", png(400, 2000)) }
  end

  def test_adds_size_and_style
    out = Evolveum::ImageSize.process(block('<img src="shot.png" alt="Shot">'), "/docs/page/", files)
    assert_includes out, '<img src="shot.png" alt="Shot" width="2126" height="1258" style="width:min(2126px, calc(32rem * 2126 / 1258));max-width:100%;height:auto">'
  end

  def test_absolute_src
    out = Evolveum::ImageSize.process(block('<img src="/assets/x.png" alt="">'), "/docs/page/", files)
    assert_includes out, 'width="400" height="2000"'
  end

  def test_author_width_kept_and_height_scaled
    out = Evolveum::ImageSize.process(block('<img src="shot.png" alt="Shot" width="500">'), "/docs/page/", files)
    assert_includes out, 'width="500" height="296"'
    assert_includes out, "width:min(500px, calc(32rem * 500 / 296))"
    assert_equal 1, out.scan('width="').size
  end

  def test_skips_existing_height_or_style
    html = block('<img src="shot.png" alt="" width="10" height="10">') + block('<img src="shot.png" alt="" style="x">')
    assert_equal html, Evolveum::ImageSize.process(html, "/docs/page/", files)
  end

  def test_skips_unknown_external_and_inline
    html = block('<img src="nope.png" alt="">') + block('<img src="https://example.com/a.png" alt="">') +
      '<span class="image"><img src="shot.png" alt=""></span>'
    assert_equal html, Evolveum::ImageSize.process(html, "/docs/page/", files)
  end

  def test_linked_image
    out = Evolveum::ImageSize.process(block('<a class="image" href="x"><img src="shot.png" alt=""></a>'), "/docs/page/", files)
    assert_includes out, 'width="2126" height="1258"'
  end

  def test_percent_encoded_src
    f = { "/docs/page/my shot.png" => write("my.png", png(10, 20)) }
    out = Evolveum::ImageSize.process(block('<img src="my%20shot.png" alt="">'), "/docs/page/", f)
    assert_includes out, 'width="10" height="20"'
  end
end
