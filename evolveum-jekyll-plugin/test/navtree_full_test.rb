require_relative "test_helper"
require_relative "fixtures"

class NavtreeFullTest < Minitest::Test
  FULL_PAGES = SECTION_PAGES.merge(
    "/midpoint/reference/master/schema/" => { "title" => "Schema" },
    "/midpoint/reference/support-4.8/" => { "title" => "4.8" },
    "/midpoint/reference/support-4.8/schema/" => { "title" => "Schema" }
  ).freeze

  def setup
    @files = Evolveum::FullNavtree.new(build_tree(FULL_PAGES), ["/midpoint/reference/"]).files
    @root = @files[Evolveum::FullNavtree::ROOT_URL]
  end

  def test_enabled_only_for_full
    assert Evolveum::FullNavtree.enabled?({ "navigation" => { "sidebar" => "full" } })
    refute Evolveum::FullNavtree.enabled?(SECTION_CONFIG)
    refute Evolveum::FullNavtree.enabled?({})
  end

  def test_root_lists_whole_tree_with_toggles
    assert_includes @root, 'href="/iam/ldap/"'
    assert_includes @root, 'href="/midpoint/guides/a/"'
    refute_includes @root, 'href="/legal/"'
    assert_includes @root, 'data-nav-toggle aria-expanded="false" aria-controls="nt-midpoint-guides"'
    assert_includes @root, '<ul id="nt-midpoint-guides" hidden="until-found">'
  end

  def test_leaf_has_no_toggle
    assert_includes @root, '<li data-nav-key="midpoint/guides/a"><a href="/midpoint/guides/a/">A</a></li>'
  end

  def test_versions_split_into_own_files
    refute_includes @root, 'href="/midpoint/reference/master/schema/"'
    assert_includes @root, 'data-nav-src="/navtree/midpoint/reference/master.html"'
    assert_includes @files["/navtree/midpoint/reference/master.html"], 'href="/midpoint/reference/master/schema/"'
    assert_includes @files["/navtree/midpoint/reference/support-4.8.html"], 'data-nav-key="midpoint/reference/support-4.8/schema"'
  end

  def test_default_split_urls
    assert_equal ["/midpoint/reference/"], Evolveum::FullNavtree.split_urls({})
    assert_equal ["/x/"], Evolveum::FullNavtree.split_urls({ "navigation" => { "full-tree-split" => ["/x"] } })
  end
end
