require_relative "test_helper"
require "evolveum/jekyll-structured-data-plugin"

class StructuredDataTest < Minitest::Test
  SITE = { "url" => "https://docs.evolveum.com", "title" => "Evolveum Docs" }.freeze
  SD = Evolveum::StructuredData

  def test_reference_page
    page = {
      "url" => "/midpoint/reference/support-4.8/concepts/query/",
      "title" => "Query &amp; filters",
      "description" => "How to search.",
      "lastModificationDate" => Time.utc(2026, 10, 14, 8, 0, 0),
      "midpointBranchSlug" => "support-4.8",
      "midpointBranchDisplayName" => "4.8"
    }
    data = SD.article(page, SITE)
    assert_equal "TechArticle", data["@type"]
    assert_equal "Query & filters", data["headline"]
    assert_equal "https://docs.evolveum.com/midpoint/reference/support-4.8/concepts/query/", data["url"]
    assert_equal "2026-10-14T08:00:00Z", data["dateModified"]
    assert_equal "How to search.", data["description"]
    assert_equal({ "@type" => "SoftwareApplication", "name" => "midPoint", "softwareVersion" => "4.8" }, data["about"])
  end

  def test_master_has_no_version
    page = { "url" => "/midpoint/reference/master/a/", "title" => "A", "midpointBranchSlug" => "master" }
    assert_equal({ "@type" => "SoftwareApplication", "name" => "midPoint" }, SD.article(page, SITE)["about"])
  end

  def test_release_page_version
    page = { "url" => "/midpoint/release/4.11.1/", "title" => "4.11.1", "midpointVersion" => "4.11.1" }
    assert_equal "4.11.1", SD.article(page, SITE)["about"]["softwareVersion"]
  end

  def test_non_midpoint_page
    page = { "url" => "/connectors/sql-framework/", "title" => "SQL" }
    data = SD.article(page, SITE)
    refute data.key?("about")
    refute data.key?("dateModified")
    refute data.key?("description")
  end

  def test_breadcrumbs
    crumbs = [{ name: "midPoint", url: "/midpoint/" }, { name: "Stub", url: nil }, { name: "A &amp; B", url: "/midpoint/a/" }]
    list = SD.breadcrumbs(crumbs, SITE)
    items = list["itemListElement"]
    assert_equal ["Home", "midPoint", "A & B"], items.map { |i| i["name"] }
    assert_equal [1, 2, 3], items.map { |i| i["position"] }
    assert_equal "https://docs.evolveum.com/midpoint/a/", items.last["item"]
  end

  def test_breadcrumbs_home_only
    assert_nil SD.breadcrumbs([], SITE)
  end

  def test_script_escapes_closing_tag
    html = SD.script({ "headline" => "</script><b>" })
    refute_includes html.sub(%r{</script>\z}, ""), "</script>"
  end
end
