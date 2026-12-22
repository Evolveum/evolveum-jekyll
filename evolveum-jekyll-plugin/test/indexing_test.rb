require_relative "test_helper"
require "evolveum/jekyll-indexing-plugin"

class IndexingTest < Minitest::Test
  def pages
    @pages ||= build_site({
      "/midpoint/reference/before-4.8/concepts/query/" => {},
      "/midpoint/reference/before-4.8/old-only/" => {},
      "/midpoint/reference/support-4.11/concepts/query/" => {},
      "/midpoint/reference/support-4.8/concepts/query/" => {},
      "/midpoint/reference/master/concepts/query/" => {},
      "/midpoint/guides/a/" => {}
    }).pages
  end

  def page(url)
    pages.find { |p| p.url == url }
  end

  def setup
    Evolveum::Indexing.apply(pages, "support-4.11")
  end

  def test_unsupported_page_with_current_copy
    data = page("/midpoint/reference/before-4.8/concepts/query/").data
    assert_equal "noindex", data["robots"]
    assert_equal "/midpoint/reference/support-4.11/concepts/query/", data["canonical_url"]
  end

  def test_unsupported_page_without_current_copy
    data = page("/midpoint/reference/before-4.8/old-only/").data
    assert_equal "noindex", data["robots"]
    assert_nil data["canonical_url"]
  end

  def test_supported_pages_untouched
    ["/midpoint/reference/support-4.11/concepts/query/",
     "/midpoint/reference/support-4.8/concepts/query/",
     "/midpoint/reference/master/concepts/query/",
     "/midpoint/guides/a/"].each do |url|
      assert_empty page(url).data, url
    end
  end
end
