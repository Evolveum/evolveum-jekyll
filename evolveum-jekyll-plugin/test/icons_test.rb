require "minitest/autorun"
require "liquid"
require "evolveum/jekyll-icons-plugin"

class IconsTest < Minitest::Test
  def process(html)
    Evolveum::SvgIcons.process("<body>#{html}</body>")
  end

  def test_solid_icon_becomes_fa_svg
    out = process('<i class="fas fa-magnifying-glass" aria-hidden="true"></i>')
    assert_includes out, '<use href="#fa-solid-magnifying-glass"></use>'
    assert_includes out, 'class="ev-icon ev-fa ev-fa--magnifying-glass"'
    assert_includes out, 'viewBox="0 0 512 512"'
    refute_includes out, '<i '
  end

  def test_asciidoctor_macro_old_name_uses_alias
    out = process('<span class="icon"><i class="fa fa-male"></i></span>')
    assert_includes out, '<span class="icon"><svg class="ev-icon ev-fa ev-fa--person"'
    assert_includes out, '#fa-solid-person'
  end

  def test_v6_style_prefix
    out = process('<i class="fa-solid fa-house" aria-hidden="true"></i>')
    assert_includes out, '#fa-solid-house'
  end

  def test_regular_style
    out = process('<i class="far fa-star"></i>')
    assert_includes out, '#fa-regular-star'
  end

  def test_regular_missing_falls_back_to_solid
    out = process('<i class="far fa-gear"></i>')
    assert_includes out, '#fa-solid-gear'
  end

  def test_brands_style_and_fallback
    out = process('<i class="fab fa-github"></i><i class="fa fa-docker"></i>')
    assert_includes out, '#fa-brands-github'
    assert_includes out, '#fa-brands-docker'
  end

  def test_icon_keeps_own_width
    out = process('<i class="fa fa-user"></i>')
    assert_includes out, 'viewBox="0 0 448 512"'
  end

  def test_admonition_icon_stays_tabler
    out = process('<i class="fa icon-warning" title="Warning" aria-hidden="true"></i>')
    assert_includes out, 'ev-icon--alert-triangle'
    assert_includes out, '#ev-icon-alert-triangle'
    assert_includes out, '<title>Warning</title>'
    assert_includes out, 'aria-hidden="true"'
  end

  def test_titled_icon_is_named_image
    out = process('<a href="#v"><i class="fab fa-youtube" title="Watch on Youtube"></i></a>')
    assert_includes out, 'role="img" focusable="false"><title>Watch on Youtube</title>'
    refute_match(/<svg class="ev-icon[^>]*aria-hidden/, out)
  end

  def test_untitled_icon_is_hidden
    out = process('<i class="fas fa-house"></i>')
    assert_includes out, 'aria-hidden="true" focusable="false"><use'
    refute_includes out, 'role="img"'
  end

  def test_extra_classes_id_and_size_kept
    out = process('<i id="checkGuide" class="fas fa-check fa-fw conditionTriangle"></i>')
    assert_includes out, 'id="checkGuide"'
    assert_includes out, 'conditionTriangle'
    assert_includes out, 'ev-icon--fw'
    assert_includes out, '#fa-solid-check'
  end

  def test_checklist_names
    out = process('<i class="fa fa-square-o"></i><i class="fa fa-check-square-o"></i>')
    assert_includes out, '#fa-regular-square"'
    assert_includes out, '#fa-regular-square-check"'
  end

  def test_unknown_name_left_alone
    html = '<i class="fa fa-role"></i>'
    assert_includes process(html), html
  end

  def test_unknown_name_warns
    warnings = []
    Evolveum::SvgIcons.process('<body><i class="fa fa-nope-nope"></i></body>', source: 'x.adoc', warn: ->(m) { warnings << m })
    assert_equal 1, warnings.size
    assert_includes warnings.first, 'fa-nope-nope'
    assert_includes warnings.first, 'x.adoc'
  end

  def test_tabler_names_in_content_not_supported
    html = '<span class="icon"><i class="fa fa-brand-docker"></i></span><i class="ti ti-rocket"></i>'
    out = process(html)
    refute_includes out, '#ev-icon-brand-docker'
    refute_includes out, '#ev-icon-rocket'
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
    out = process('<i class="fa fa-cog"></i><i class="fa fa-gear"></i><i class="fa icon-note"></i>')
    sprite = out[/<svg[^>]*id="ev-icons".*?<\/svg>(?=<svg class)/m]
    assert sprite
    assert_equal 1, sprite.scan('id="fa-solid-gear"').size
    assert_includes sprite, '<symbol id="fa-solid-gear" viewBox="0 0 512 512"><path d="'
    assert_includes sprite, 'id="ev-icon-info-circle"'
    assert_includes sprite, 'id="ev-icon-alert-triangle"'
    %w[x zoom-in zoom-out zoom-reset chevron-left chevron-right].each { |name| assert_includes sprite, %(id="ev-icon-#{name}") }
  end

  def test_star_half_tabler_still_composite
    out = Liquid::Template.parse('{% icon "star-half" %}').render!
    body = Evolveum::SvgIcons.process("<body>#{out}</body>")
    symbol = body[/<symbol id="ev-icon-star-half".*?<\/symbol>/]
    assert_equal 2, symbol.scan('<path').size
  end

  def test_no_body_no_sprite
    out = Evolveum::SvgIcons.process('<i class="fa fa-check"></i>')
    refute_includes out, 'id="ev-icons"'
  end

  def test_every_mapped_icon_exists
    names = Evolveum::SvgIcons::MAP.values + Evolveum::SvgIcons::ALWAYS + Evolveum::SvgIcons::ADMONITIONS.values
    names.uniq.each { |name| assert Evolveum::SvgIcons.icons.key?(name), name }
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
