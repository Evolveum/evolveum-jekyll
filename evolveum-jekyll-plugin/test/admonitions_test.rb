require "minitest/autorun"

module Jekyll
  module Hooks
    def self.register(*); end
  end
end

require "evolveum/jekyll-admonitions-plugin"

class AdmonitionsTest < Minitest::Test
  def wrap(icon)
    %(<div class="admonitionblock since">\n<table>\n<tbody><tr>\n<td class="icon">\n#{icon}\n</td>\n<td class="content">Since 4.10</td>\n</tr></tbody>\n</table>\n</div>)
  end

  def test_font_icon_gets_hidden_label
    out = Evolveum::AccessibleAdmonitions.process(wrap('<i class="fa icon-note" title="Note"></i>'))
    assert_includes out, '<table role="presentation">'
    assert_includes out, 'aria-hidden="true"'
    assert_includes out, '<span class="ev-visually-hidden">Note: </span>'
  end

  def test_svg_icon_gets_hidden_label
    icon = '<svg class="ev-icon ev-icon--git-branch" aria-hidden="true" focusable="false"><title>since version</title><use href="#ev-icon-git-branch"></use></svg>'
    out = Evolveum::AccessibleAdmonitions.process(wrap(icon))
    assert_includes out, '<table role="presentation">'
    assert_includes out, '<span class="ev-visually-hidden">Since: </span>'
    refute_includes out, '<title>'
    assert_includes out, '<use href="#ev-icon-git-branch"></use></svg>'
  end
end
