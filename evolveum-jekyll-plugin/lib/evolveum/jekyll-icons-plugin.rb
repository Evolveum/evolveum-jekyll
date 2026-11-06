require 'json'
require 'yaml'

module Evolveum

    module SvgIcons

        DIR = File.join(__dir__, 'icons')
        CONFIG = YAML.safe_load(File.read(File.join(DIR, 'map.yml')))
        MAP = CONFIG['map']
        FILLED = CONFIG['filled']
        ALWAYS = CONFIG['always']
        MODIFIERS = CONFIG['modifiers'].map { |m| "fa-#{m}" }

        STYLES = %w[fa fas far fab fa-solid fa-regular fa-brands ti].freeze
        REGULAR = %w[far fa-regular].freeze
        ADMONITIONS = {
            'icon-note' => 'info-circle',
            'icon-tip' => 'bulb',
            'icon-warning' => 'alert-triangle',
            'icon-caution' => 'flame',
            'icon-important' => 'alert-circle'
        }.freeze
        SIZES = {
            'fa-fw' => 'ev-icon--fw',
            'fa-xs' => 'ev-icon--xs',
            'fa-sm' => 'ev-icon--sm',
            'fa-lg' => 'ev-icon--lg',
            'fa-2x' => 'ev-icon--2x',
            'fa-3x' => 'ev-icon--3x'
        }.freeze

        ELEMENT = /<(i|span)(\s[^<>]*)?>\s*<\/\1>/
        ATTRIBUTE = /([\w:-]+)="([^"]*)"/
        BODY = /<body\b[^>]*>/
        REFERENCE = /href="#ev-icon-([a-z0-9-]+)"/

        def self.icons
            @icons ||= JSON.parse(File.read(File.join(DIR, 'tabler-outline.json')))
        end

        def self.resolve(name)
            return nil if name.nil? || name.empty?
            return MAP[name] if MAP.key?(name)
            icons.key?(name) ? name : nil
        end

        def self.svg_body(name)
            return "#{icons['star']}#{icons['star-half'].sub('<path ', '<path fill="currentColor" ')}" if name == 'star-half'
            icons[name]
        end

        def self.escape(text)
            text.to_s.gsub('&', '&amp;').gsub('"', '&quot;').gsub('<', '&lt;').gsub('>', '&gt;')
        end

        def self.svg(icon, classes: [], filled: false, id: nil, style: nil, title: nil, data: {})
            css = ['ev-icon', "ev-icon--#{icon}"]
            css << 'ev-icon--filled' if filled
            css += classes
            out = +"<svg class=\"#{css.join(' ')}\""
            out << " id=\"#{id}\"" if id
            out << " style=\"#{style}\"" if style
            data.each { |k, v| out << " #{k}=\"#{v}\"" }
            out << ' aria-hidden="true" focusable="false">'
            out << "<title>#{title}</title>" if title && !title.empty?
            out << "<use href=\"#ev-icon-#{icon}\"></use></svg>"
        end

        def self.convert(attributes)
            attrs = attributes.to_s.scan(ATTRIBUTE).to_h
            classes = attrs.fetch('class', '').split
            admonition = classes.find { |c| ADMONITIONS.key?(c) }
            return nil unless admonition || (classes & STYLES).any?

            names = classes.select { |c| (c.start_with?('fa-') || c.start_with?('ti-')) && !STYLES.include?(c) && !MODIFIERS.include?(c) }
            icon = admonition ? ADMONITIONS[admonition] : names.map { |n| resolve(n.sub(/\A(fa|ti)-/, '')) }.compact.first
            return nil unless icon

            extra = classes.reject { |c| STYLES.include?(c) || c.start_with?('fa-') || c.start_with?('ti-') || ADMONITIONS.key?(c) }
            extra += classes.map { |c| SIZES[c] }.compact
            filled = FILLED.include?(icon) && (classes & REGULAR).empty?
            data = attrs.select { |k, _| k.start_with?('data-') }
            svg(icon, classes: extra, filled: filled, id: attrs['id'], style: attrs['style'], title: attrs['title'], data: data)
        end

        def self.sprite(names)
            symbols = names.uniq.sort.select { |n| svg_body(n) }.map { |n| "<symbol id=\"ev-icon-#{n}\" viewBox=\"0 0 24 24\">#{svg_body(n)}</symbol>" }
            "<svg xmlns=\"http://www.w3.org/2000/svg\" id=\"ev-icons\" aria-hidden=\"true\" focusable=\"false\" style=\"position:absolute;width:0;height:0;overflow:hidden\">#{symbols.join}</svg>"
        end

        def self.process(html, convert_markup: true)
            result = convert_markup ? html.gsub(ELEMENT) { |match| convert(Regexp.last_match(2)) || match } : html
            used = result.scan(REFERENCE).flatten
            return result if used.empty? || !result.match?(BODY) || result.include?('id="ev-icons"')
            result.sub(BODY) { |body| "#{body}#{sprite(used + ALWAYS)}" }
        end

        def self.html?(doc)
            doc.output_ext == '.html' && doc.output
        end

        def self.enabled?(doc)
            doc.site.config['icons'] == 'svg'
        end

    end

    if defined?(Liquid::Tag)

        class IconTag < Liquid::Tag

            OPTION = /(\w+)="([^"]*)"/

            def initialize(tag_name, markup, tokens)
                super
                @name = markup.strip[/\A"?([a-z0-9-]+)"?/, 1]
                @options = markup.scan(OPTION).to_h
            end

            def render(context)
                icon = Evolveum::SvgIcons.resolve(@name)
                unless icon
                    Jekyll.logger.warn('Icons:', "Unknown icon \"#{@name}\" in #{context.registers[:page] && context.registers[:page]['path']}") if defined?(Jekyll)
                    return ''
                end
                classes = @options.fetch('class', '').split
                Evolveum::SvgIcons.svg(icon, classes: classes, filled: @options['filled'] == 'true', id: @options['id'], style: @options['style'], title: @options['title'])
            end

        end

    end

end

if defined?(Liquid::Template)
    Liquid::Template.register_tag('icon', Evolveum::IconTag)
end

if defined?(Jekyll::Hooks)
    Jekyll::Hooks.register [:pages, :documents], :post_render, priority: :low do |doc|
        if Evolveum::SvgIcons.html?(doc)
            doc.output = Evolveum::SvgIcons.process(doc.output, convert_markup: Evolveum::SvgIcons.enabled?(doc))
        end
    end
end
