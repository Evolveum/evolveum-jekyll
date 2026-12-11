require "minitest/autorun"
require "evolveum/asciidoc-toc"

class AsciidocTocTest < Minitest::Test
  def convert(header, body = "")
    registry = Asciidoctor::Extensions.create { treeprocessor Evolveum::AsciidocTocTreeprocessor }
    source = "= Title\n#{header}\n\nIntro.\n\n#{body}== One\n\nText.\n\n== Two\n\nText.\n"
    Asciidoctor.convert(source, safe: :safe, extension_registry: registry)
  end

  def test_toc_is_dropped
    refute_includes convert(":toc:"), 'id="toc"'
  end

  def test_toc_top_is_dropped
    refute_includes convert(":toc: top"), 'id="toc"'
  end

  def test_toc_macro_is_dropped
    refute_includes convert(":toc: macro", "toc::[]\n\n"), 'class="toc"'
  end

  def test_headings_stay
    html = convert(":toc:")
    assert_includes html, 'id="_one"'
    assert_includes html, 'id="_two"'
  end
end
