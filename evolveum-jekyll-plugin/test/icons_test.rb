require "minitest/autorun"
require "liquid"
require "evolveum/jekyll-icons-plugin"

class IconsTest < Minitest::Test
  def process(html)
    Evolveum::SvgIcons.process("<body>#{html}</body>")
  end

  def test_solid_icon_becomes_svg_use
    out = process('<i class="fas fa-magnifying-glass" aria-hidden="true"></i>')
    assert_includes out, '<use href="#ev-icon-search"></use>'
    assert_includes out, 'class="ev-icon ev-icon--search"'
    refute_includes out, '<i '
  end

  def test_asciidoctor_macro_old_name
    out = process('<span class="icon"><i class="fa fa-male"></i></span>')
    assert_includes out, '<span class="icon"><svg class="ev-icon ev-icon--man"'
  end

  def test_v6_style_prefix
    out = process('<i class="fa-solid fa-house" aria-hidden="true"></i>')
    assert_includes out, '#ev-icon-home'
  end

  def test_admonition_icon_keeps_title
    out = process('<i class="fa icon-warning" title="Warning" aria-hidden="true"></i>')
    assert_includes out, 'ev-icon--alert-triangle'
    assert_includes out, '<title>Warning</title>'
  end

  def test_extra_classes_id_and_size_kept
    out = process('<i id="checkGuide" class="fas fa-check fa-fw conditionTriangle"></i>')
    assert_includes out, 'id="checkGuide"'
    assert_includes out, 'conditionTriangle'
    assert_includes out, 'ev-icon--fw'
  end

  def test_solid_star_filled_regular_star_not
    out = process('<i class="fas fa-star"></i><i class="far fa-star"></i>')
    assert_equal 1, out.scan('ev-icon--filled').size
  end

  def test_checklist_names
    out = process('<i class="fa fa-square-o"></i><i class="fa fa-check-square-o"></i>')
    assert_includes out, '#ev-icon-square"'
    assert_includes out, '#ev-icon-square-check"'
  end

  def test_unknown_name_left_alone
    html = '<i class="fa fa-role"></i>'
    assert_includes process(html), html
  end

  def test_non_icon_elements_left_alone
    html = '<i>emphasis</i><i class="" id="checkDeveloper"></i><span class="icon"><b>x</b></span>'
    assert_includes process(html), html
  end

  def test_escaped_code_left_alone
    html = '<pre>&lt;i class="fa fa-map-o"&gt;&lt;/i&gt;</pre>'
    assert_includes process(html), html
  end

  def test_sprite_has_used_and_always_icons_once
    out = process('<i class="fa fa-cog"></i><i class="fa fa-gear"></i>')
    sprite = out[/<svg[^>]*id="ev-icons".*?<\/svg>(?=<svg class)/m]
    assert sprite
    assert_equal 1, sprite.scan('id="ev-icon-settings"').size
    assert_includes sprite, 'id="ev-icon-alert-triangle"'
  end

  def test_star_half_is_composite
    out = process('<i class="fas fa-star-half-stroke"></i>')
    symbol = out[/<symbol id="ev-icon-star-half".*?<\/symbol>/]
    assert_equal 2, symbol.scan('<path').size
    assert_includes symbol, 'fill="currentColor"'
  end

  def test_no_body_no_sprite
    out = Evolveum::SvgIcons.process('<i class="fa fa-check"></i>')
    refute_includes out, 'id="ev-icons"'
  end

  def test_every_mapped_icon_exists
    names = Evolveum::SvgIcons::MAP.values + Evolveum::SvgIcons::ALWAYS + Evolveum::SvgIcons::ADMONITIONS.values
    names.uniq.each { |name| assert Evolveum::SvgIcons.icons.key?(name), name }
  end

  def test_tabler_name_in_fa_markup
    out = process('<span class="icon"><i class="fa fa-brand-docker"></i></span>')
    assert_includes out, '#ev-icon-brand-docker'
  end

  def test_tabler_class_markup
    out = process('<i class="ti ti-rocket"></i>')
    assert_includes out, '#ev-icon-rocket'
  end

  def test_sprite_added_for_references_without_conversion
    out = Evolveum::SvgIcons.process('<body><svg class="ev-icon"><use href="#ev-icon-home"></use></svg><i class="fa fa-check"></i></body>', convert_markup: false)
    assert_includes out, 'id="ev-icon-home"'
    assert_includes out, '<i class="fa fa-check"></i>'
  end

  def test_sprite_added_once
    once = process('<i class="fa fa-check"></i>')
    assert_equal 1, Evolveum::SvgIcons.process(once).scan('id="ev-icons"').size
  end

  def test_icon_tag
    out = Liquid::Template.parse('{% icon "search" class="x y" id="z" %}').render!
    assert_includes out, 'class="ev-icon ev-icon--search x y"'
    assert_includes out, 'id="z"'
    assert_includes out, '#ev-icon-search'
  end

  def test_icon_tag_accepts_fa_name_and_filled
    out = Liquid::Template.parse('{% icon "magnifying-glass" %}{% icon star filled="true" %}').render!
    assert_includes out, '#ev-icon-search'
    assert_includes out, 'ev-icon--star ev-icon--filled'
  end

  def test_icon_tag_unknown_renders_nothing
    assert_equal '', Liquid::Template.parse('{% icon "nope-nope" %}').render!
  end
end
