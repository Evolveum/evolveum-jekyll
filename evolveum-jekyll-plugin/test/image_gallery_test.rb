require "minitest/autorun"
require "evolveum/image-gallery"

class ImageGalleryTest < Minitest::Test
  def convert(source)
    registry = Asciidoctor::Extensions.create { treeprocessor Evolveum::ImageGalleryTreeprocessor }
    Asciidoctor.convert(source, safe: :safe, extension_registry: registry)
  end

  def test_image_table_becomes_gallery
    html = convert(<<~ADOC)
      [%autowidth, cols="a,a,a", frame=none, grid=none, role=center]
      |====
      | image::one.webp[title=First]
      | image::two.webp[title=Second]
      | image::three.webp[title=Third]
      |====
    ADOC

    refute_includes html, "<table"
    assert_includes html, '<div class="openblock ev-gallery">'
    assert_equal 3, html.scan('<div class="imageblock">').length
    assert_operator html.index("one.webp"), :<, html.index("two.webp")
    assert_operator html.index("two.webp"), :<, html.index("three.webp")
    assert_match(/<div class="title">.*First<\/div>/, html)
  end

  def test_empty_cells_are_skipped
    html = convert(<<~ADOC)
      [cols="a,a,a", frame=none]
      |====
      | image::one.webp[]
      | image::two.webp[]
      |
      |====
    ADOC

    assert_includes html, "ev-gallery"
    assert_equal 2, html.scan('<div class="imageblock">').length
  end

  def test_table_with_text_stays
    html = convert(<<~ADOC)
      [cols="a,a", frame=none]
      |====
      | image::one.webp[]
      | Some text
      |====
    ADOC

    assert_includes html, "<table"
    refute_includes html, "ev-gallery"
  end

  def test_table_with_frame_stays
    html = convert(<<~ADOC)
      [cols="a,a"]
      |====
      | image::one.webp[]
      | image::two.webp[]
      |====
    ADOC

    assert_includes html, "<table"
    refute_includes html, "ev-gallery"
  end

  def test_gallery_output_keeps_image_size_pattern
    require "evolveum/jekyll-image-size-plugin"
    html = convert(<<~ADOC)
      [cols="a,a", frame=none]
      |====
      | image::one.webp[]
      | image::two.webp[]
      |====
    ADOC

    assert_equal 2, html.scan(Evolveum::ImageSize::BLOCK_IMAGE).length
  end
end
